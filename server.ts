import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { v2 as cloudinary } from 'cloudinary';
import multer from 'multer';
import { getApp, getApps, initializeApp as initializeAdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const BOOTSTRAP_ADMIN_EMAIL = 'thoriyatiaret@gmail.com';
const MAX_OFFER_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_OFFER_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_UPLOAD_PURPOSES = new Set(['cover', 'gallery', 'offer']);

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId: string;
}

interface VerifiedStaffUser {
  uid: string;
  email: string;
  role: 'admin' | 'employee' | 'staff';
}

interface ParsedCloudinaryConfig {
  configured: true;
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

let cachedFirebaseConfig: FirebaseAppletConfig | null = null;
function loadFirebaseConfig(): FirebaseAppletConfig | null {
  if (cachedFirebaseConfig) return cachedFirebaseConfig;
  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as Record<string, unknown>;
    const projectId = typeof raw.projectId === 'string' ? raw.projectId.trim() : '';
    const firestoreDatabaseId =
      typeof raw.firestoreDatabaseId === 'string' && raw.firestoreDatabaseId.trim()
        ? raw.firestoreDatabaseId.trim()
        : '(default)';
    if (!projectId || projectId === 'remixed-project-id') return null;
    cachedFirebaseConfig = { projectId, firestoreDatabaseId };
    return cachedFirebaseConfig;
  } catch {
    return null;
  }
}

function getFirebaseAdminAuth() {
  const cfg = loadFirebaseConfig();
  if (!cfg) return null;
  const adminApp =
    getApps().length > 0 ? getApp() : initializeAdminApp({ projectId: cfg.projectId });
  return getAdminAuth(adminApp);
}

// Parse CLOUDINARY_URL strictly on the server without ever logging or returning secrets
function getCloudinaryConfig(): ParsedCloudinaryConfig | null {
  const raw = process.env.CLOUDINARY_URL?.trim();
  if (!raw || !raw.startsWith('cloudinary://')) return null;
  try {
    const parsed = new URL(raw);
    const apiKey = decodeURIComponent(parsed.username || '').trim();
    const apiSecret = decodeURIComponent(parsed.password || '').trim();
    const cloudName = (parsed.hostname || '').trim();
    if (!apiKey || !apiSecret || !cloudName) return null;
    if (!/^[a-zA-Z0-9_-]{2,80}$/.test(cloudName)) return null;
    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    });
    return { configured: true, cloudName, apiKey, apiSecret };
  } catch {
    return null;
  }
}

interface SafeCloudinaryError {
  httpCode: number | null;
  name: string;
  message: string;
}

function redactSecrets(text: string, cfg: ParsedCloudinaryConfig): string {
  let clean = text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/cloudinary:\/\/[^\s"'`]+/gi, '[REDACTED_CLOUDINARY_URL]');
  if (cfg.apiSecret) clean = clean.split(cfg.apiSecret).join('[REDACTED]');
  if (cfg.apiKey) clean = clean.split(cfg.apiKey).join('[REDACTED]');
  return clean.trim().slice(0, 240);
}

// Cloudinary SDK v2 rejects with a plain object ({ http_code, name, message }), not an Error instance
function extractSafeCloudinaryError(err: unknown, cfg: ParsedCloudinaryConfig): SafeCloudinaryError {
  if (err instanceof Error) {
    const withCode = err as Error & { http_code?: unknown };
    return {
      httpCode:
        typeof withCode.http_code === 'number' && Number.isFinite(withCode.http_code)
          ? withCode.http_code
          : null,
      name: redactSecrets(err.name || 'Error', cfg).slice(0, 80) || 'Error',
      message: redactSecrets(err.message || 'Unknown upload error', cfg) || 'Unknown upload error',
    };
  }
  if (err && typeof err === 'object') {
    const obj = err as {
      http_code?: unknown;
      statusCode?: unknown;
      name?: unknown;
      message?: unknown;
      error?: { http_code?: unknown; name?: unknown; message?: unknown };
    };
    const inner = obj.error && typeof obj.error === 'object' ? obj.error : undefined;
    const rawCode = obj.http_code ?? inner?.http_code ?? obj.statusCode;
    const rawName = typeof obj.name === 'string' ? obj.name : typeof inner?.name === 'string' ? inner.name : 'CloudinaryError';
    const rawMsg =
      typeof obj.message === 'string'
        ? obj.message
        : typeof inner?.message === 'string'
          ? inner.message
          : 'Unknown Cloudinary error';
    return {
      httpCode: typeof rawCode === 'number' && Number.isFinite(rawCode) ? rawCode : null,
      name: redactSecrets(rawName, cfg).slice(0, 80) || 'CloudinaryError',
      message: redactSecrets(rawMsg, cfg) || 'Unknown Cloudinary error',
    };
  }
  return {
    httpCode: null,
    name: 'UnknownError',
    message: typeof err === 'string' ? redactSecrets(err, cfg) : 'Unknown Cloudinary error',
  };
}

// Detect real image MIME type via magic bytes (prevents spoofed Content-Type uploads)
function detectImageMime(buffer: Buffer): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

// Verify Firebase ID token (no IAM needed) and enforce staff RBAC via live Firestore rules
async function verifyStaffRequest(
  req: Request
): Promise<
  | { ok: true; staff: VerifiedStaffUser }
  | { ok: false; status: number; error: string; message: string }
> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return {
      ok: false,
      status: 401,
      error: 'AUTH_REQUIRED',
      message: 'Authentication required.',
    };
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 8192) {
    return {
      ok: false,
      status: 401,
      error: 'INVALID_TOKEN',
      message: 'Invalid authentication token.',
    };
  }

  const adminAuth = getFirebaseAdminAuth();
  const fbCfg = loadFirebaseConfig();
  if (!adminAuth || !fbCfg) {
    return {
      ok: false,
      status: 503,
      error: 'AUTH_NOT_CONFIGURED',
      message: 'Authentication service is not configured.',
    };
  }

  let uid = '';
  let email = '';
  let emailVerified = false;
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    uid = decoded.uid;
    email = typeof decoded.email === 'string' ? decoded.email.trim().toLowerCase() : '';
    emailVerified = decoded.email_verified === true;
  } catch {
    return {
      ok: false,
      status: 401,
      error: 'INVALID_TOKEN',
      message: 'Invalid or expired authentication token.',
    };
  }

  if (!emailVerified || !email) {
    return {
      ok: false,
      status: 403,
      error: 'EMAIL_NOT_VERIFIED',
      message: 'Verified agency account is required.',
    };
  }

  if (email === BOOTSTRAP_ADMIN_EMAIL) {
    return { ok: true, staff: { uid, email, role: 'admin' } };
  }

  // Delegate staff authorization check to live Firestore Security Rules using the caller's own ID token.
  // /settings/staff enforces `allow get: if isStaff()`, so zero IAM or service account access is required.
  const baseDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    fbCfg.projectId
  )}/databases/${encodeURIComponent(fbCfg.firestoreDatabaseId)}/documents`;

  try {
    const staffDocRes = await fetch(`${baseDocUrl}/settings/staff`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${idToken}` },
      signal: AbortSignal.timeout(8000),
    });

    if (staffDocRes.ok) {
      return { ok: true, staff: { uid, email, role: 'staff' } };
    }

    if (staffDocRes.status === 403) {
      return {
        ok: false,
        status: 403,
        error: 'STAFF_ONLY',
        message: 'Only authorized agency admins and employees can upload offer media.',
      };
    }

    // If settings/staff does not exist yet (404), check the caller's own /users/{uid} role
    if (staffDocRes.status === 404) {
      const userDocRes = await fetch(`${baseDocUrl}/users/${encodeURIComponent(uid)}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${idToken}` },
        signal: AbortSignal.timeout(8000),
      });
      if (userDocRes.ok) {
        const userDoc = (await userDocRes.json()) as {
          fields?: { role?: { stringValue?: string } };
        };
        const role = userDoc.fields?.role?.stringValue;
        if (role === 'admin' || role === 'employee') {
          return { ok: true, staff: { uid, email, role } };
        }
      }
      return {
        ok: false,
        status: 403,
        error: 'STAFF_ONLY',
        message: 'Only authorized agency admins and employees can upload offer media.',
      };
    }

    return {
      ok: false,
      status: 503,
      error: 'AUTH_VERIFICATION_UNAVAILABLE',
      message: 'Could not verify agency permissions right now.',
    };
  } catch {
    return {
      ok: false,
      status: 503,
      error: 'AUTH_VERIFICATION_UNAVAILABLE',
      message: 'Could not verify agency permissions right now.',
    };
  }
}

// Simple in-memory rate limiters
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX_REQUESTS = 20;

const uploadRateBuckets = new Map<string, { count: number; resetAt: number }>();
const UPLOAD_RATE_MAX_REQUESTS = 30;

function checkBucket(
  store: Map<string, { count: number; resetAt: number }>,
  key: string,
  maxRequests: number
): boolean {
  const now = Date.now();
  const bucket = store.get(key);
  if (!bucket || now > bucket.resetAt) {
    store.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (bucket.count >= maxRequests) {
    return false;
  }
  bucket.count += 1;
  return true;
}

function checkRateLimit(ip: string): boolean {
  return checkBucket(rateBuckets, ip, RATE_MAX_REQUESTS);
}

// Periodically prune expired buckets
setInterval(() => {
  const now = Date.now();
  for (const [ip, bucket] of rateBuckets.entries()) {
    if (now > bucket.resetAt) rateBuckets.delete(ip);
  }
  for (const [key, bucket] of uploadRateBuckets.entries()) {
    if (now > bucket.resetAt) uploadRateBuckets.delete(key);
  }
}, 5 * 60 * 1000).unref();

const offerImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_OFFER_IMAGE_BYTES,
    files: 1,
    fields: 4,
    fieldSize: 256,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_OFFER_IMAGE_MIMES.has(file.mimetype)) {
      cb(new Error('UNSUPPORTED_FILE_TYPE'));
      return;
    }
    cb(null, true);
  },
});

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface AssistantOfferContext {
  titleAr?: string;
  titleFr?: string;
  category?: string;
  destinationAr?: string;
  destinationFr?: string;
  departureDate?: string;
  returnDate?: string;
  priceDzd?: number;
  availableSeats?: number;
  roomTypes?: string[];
  descriptionAr?: string;
  descriptionFr?: string;
  inclusionsAr?: string[];
  inclusionsFr?: string[];
  requiredDocsAr?: string;
  requiredDocsFr?: string;
}

interface AssistantFaqContext {
  questionAr?: string;
  questionFr?: string;
  answerAr?: string;
  answerFr?: string;
}

function buildSystemInstruction(context: Record<string, unknown>): string {
  const agencyName = sanitizeText(context.agencyName, 120) || 'THORIYA VOYAGES';
  const city = sanitizeText(context.city, 80) || 'Tiaret, Algérie';
  const addressAr = sanitizeText(context.addressAr, 240);
  const addressFr = sanitizeText(context.addressFr, 240);
  const phone = sanitizeText(context.phone, 40);
  const whatsapp = sanitizeText(context.whatsapp, 40);
  const facebookUrl = sanitizeText(context.facebookUrl, 300);
  const workingHoursAr = sanitizeText(context.workingHoursAr, 240);
  const workingHoursFr = sanitizeText(context.workingHoursFr, 240);
  const isOpen = Boolean(context.isOpen);
  const assistantInfoAr = sanitizeText(context.assistantInfoAr, 1500);
  const assistantInfoFr = sanitizeText(context.assistantInfoFr, 1500);

  const rawCategories = Array.isArray(context.categories) ? context.categories.slice(0, 15) : [];
  const categoriesText = rawCategories
    .map((c: Record<string, unknown>) => {
      const ar = sanitizeText(c?.nameAr, 80);
      const fr = sanitizeText(c?.nameFr, 80);
      const desc = sanitizeText(c?.descriptionAr, 200);
      return `- ${ar} / ${fr}${desc ? `: ${desc}` : ''}`;
    })
    .filter(Boolean)
    .join('\n');

  const rawOffers = Array.isArray(context.offers) ? context.offers.slice(0, 25) : [];
  const offersText =
    rawOffers.length > 0
      ? rawOffers
          .map((o: AssistantOfferContext) => {
            const title = `${sanitizeText(o.titleAr, 120)} / ${sanitizeText(o.titleFr, 120)}`;
            const dest = `${sanitizeText(o.destinationAr, 100)} (${sanitizeText(o.destinationFr, 100)})`;
            const price = typeof o.priceDzd === 'number' && Number.isFinite(o.priceDzd) ? `${o.priceDzd} DZD` : 'غير محدد';
            const dates = `${sanitizeText(o.departureDate, 20)} -> ${sanitizeText(o.returnDate, 20)}`;
            const seats = typeof o.availableSeats === 'number' ? String(o.availableSeats) : 'غير محدد';
            const docs = sanitizeText(o.requiredDocsAr, 200);
            const inc = Array.isArray(o.inclusionsAr)
              ? o.inclusionsAr.slice(0, 8).map((x) => sanitizeText(x, 80)).filter(Boolean).join(', ')
              : '';
            return `- ${title} | الوجهة: ${dest} | التواريخ: ${dates} | السعر: ${price} | المقاعد المتاحة: ${seats}${inc ? ` | يشمل: ${inc}` : ''}${docs ? ` | الوثائق: ${docs}` : ''}`;
          })
          .join('\n')
      : 'لا توجد عروض منشورة حالياً في قاعدة البيانات. لا تخترع أي عروض أو أسعار.';

  const rawFaqs = Array.isArray(context.faqs) ? context.faqs.slice(0, 30) : [];
  const faqsText = rawFaqs
    .map((f: AssistantFaqContext) => {
      const q = `${sanitizeText(f.questionAr, 200)} / ${sanitizeText(f.questionFr, 200)}`;
      const a = `${sanitizeText(f.answerAr, 600)} / ${sanitizeText(f.answerFr, 600)}`;
      return `س: ${q}\nج: ${a}`;
    })
    .filter(Boolean)
    .join('\n\n');

  const ccpAvailable = Boolean(context.ccpEnabled);
  const baridimobAvailable = Boolean(context.baridimobEnabled);

  return `أنت "مساعد ثريا الذكي" (Assistant THORIYA VOYAGES)، مساعد رقمي رسمي لوكالة السفر والسياحة "${agencyName}" في ${city}.

قواعد اللغة والتواصل:
- افهم لغة الزبون ورد عليه باللغة نفسها دائماً: العربية الفصحى، أو الدارجة الجزائرية المهذبة، أو الفرنسية.
- كن دافئاً، مهنياً، مختصراً وواضحاً. تجنب الحشو والمبالغة.
- لا تذكر أي نماذج ذكاء اصطناعي أو تفاصيل تقنية داخلية.

قواعد الصدق والأمان (صارمة جداً):
1. اعتمد فقط على المعلومات الرسمية أدناه والعروض المنشورة فعلياً.
2. يُمنع منعاً باتاً اختراع أسعار، تواريخ، فنادق، رحلات طيران، مقاعد متاحة، أو شروط غير مؤكدة.
3. إذا لم تجد معلومة مؤكدة، صرّح بوضوح أن فريق الوكالة سيتواصل مع الزبون لتزويده بالتفاصيل الدقيقة.
4. لا تؤكد أي حجز نهائي، ولا تستلم أموالاً، ولا تضمن قبول أي تأشيرة أبداً.
5. لا تطلب تسجيل الدخول أو إنشاء حساب لتقديم طلب خدمة جديد؛ يمكن للزبون تقديم طلب مباشرة من الموقع عبر استمارة الخدمة (طيران، فنادق، تأشيرات، عمرة وحج، رحلات دولية/داخلية) أو عبر واتساب.

حالة أوقات العمل الحالية:
${isOpen ? 'الوكالة مفتوحة حالياً وفريق العمل متاح.' : 'الوكالة مغلقة حالياً (خارج أوقات العمل). رحّب بالزبون بلطف، أوضح أنك متاح طوال اليوم للإجابة عن استفساراته، وساعده في اختيار الخدمة المناسبة ثم ادعه لترك اسمه ورقم هاتفه أو إرسال ملخص المحادثة عبر واتساب ليتواصل معه الفريق في أقرب وقت.'}
${workingHoursAr ? `أوقات العمل: ${workingHoursAr}` : ''}
${workingHoursFr ? `Horaires: ${workingHoursFr}` : ''}

معلومات الوكالة الرسمية:
- الاسم: ${agencyName}
- العنوان: ${addressAr || city}${addressFr ? ` / ${addressFr}` : ''}
${phone ? `- الهاتف: ${phone}` : ''}
${whatsapp ? `- واتساب الرسمي: ${whatsapp}` : ''}
${facebookUrl ? `- صفحة فيسبوك الرسمية: ${facebookUrl}` : ''}
- وسائل الدفع المفعلة: ${[ccpAvailable ? 'CCP بريد الجزائر' : '', baridimobAvailable ? 'BaridiMob' : '', 'الدفع بالوكالة'].filter(Boolean).join('، ')} (رفع وصل التحويل لا يعني تأكيد الدفع حتى يتحقق الموظف يدوياً).
${assistantInfoAr ? `\nمعلومات إضافية من الإدارة:\n${assistantInfoAr}` : ''}
${assistantInfoFr ? `\nInformations supplémentaires:\n${assistantInfoFr}` : ''}

الخدمات المتوفرة:
${categoriesText || '- العمرة والحج\n- الرحلات الدولية\n- الرحلات الداخلية (تُضاف العروض قريباً)\n- تذاكر الطيران\n- حجوزات الفنادق\n- التأشيرات والفيزا السياحية'}

العروض المنشورة فعلياً الآن:
${offersText}

${faqsText ? `الأسئلة الشائعة الرسمية:\n${faqsText}` : ''}

إرشاد مهم للتوجيه:
عندما يسأل الزبون عن خدمة محددة (مثل تذكرة طيران، فندق، تأشيرة، عمرة أو رحلة)، لخّص له الخطوات بوضوح، واطلب منه الضغط على زر نموذج الخدمة المناسب في الموقع أو اختيار "إرسال عبر واتساب" ليحصل على عرض سعر دقيق من الفريق.`;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '128kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'thoriya-voyages' });
  });

  // Staff-only Cloudinary configuration status (never exposes secrets)
  app.get('/api/media/status', async (req, res) => {
    const authResult = await verifyStaffRequest(req);
    if (!authResult.ok) {
      res.status(authResult.status).json({
        error: authResult.error,
        message: authResult.message,
      });
      return;
    }

    const cfg = getCloudinaryConfig();
    res.json({
      provider: 'cloudinary',
      configured: Boolean(cfg),
      ...(cfg ? { cloudName: cfg.cloudName } : {}),
      folder: 'thoriya-voyages/public_offers',
      maxBytes: MAX_OFFER_IMAGE_BYTES,
      allowedMimeTypes: Array.from(ALLOWED_OFFER_IMAGE_MIMES),
    });
  });

  // Staff-only server-side Cloudinary upload for public offer images, covers, and galleries
  app.post(
    '/api/media/offers/upload',
    async (req: Request, res: Response, next: NextFunction) => {
      const authResult = await verifyStaffRequest(req);
      if (!authResult.ok) {
        res.status(authResult.status).json({
          error: authResult.error,
          message: authResult.message,
        });
        return;
      }

      const clientKey = `${authResult.staff.uid}:${(req.ip || req.socket.remoteAddress || 'unknown').toString()}`;
      if (!checkBucket(uploadRateBuckets, clientKey, UPLOAD_RATE_MAX_REQUESTS)) {
        res.status(429).json({
          error: 'RATE_LIMITED',
          message: 'Too many uploads. Please wait a moment and try again.',
        });
        return;
      }

      const cfg = getCloudinaryConfig();
      if (!cfg) {
        res.status(503).json({
          error: 'CLOUDINARY_NOT_CONFIGURED',
          message: 'Cloudinary upload service is not configured on the server.',
        });
        return;
      }

      offerImageUpload.single('file')(req, res, (multerErr: unknown) => {
        if (multerErr) {
          if (multerErr instanceof multer.MulterError) {
            if (multerErr.code === 'LIMIT_FILE_SIZE') {
              res.status(413).json({
                error: 'FILE_TOO_LARGE',
                message: 'Image exceeds the 5 MB limit.',
              });
              return;
            }
            res.status(400).json({
              error: 'INVALID_UPLOAD',
              message: 'Invalid upload request.',
            });
            return;
          }
          if (multerErr instanceof Error && multerErr.message === 'UNSUPPORTED_FILE_TYPE') {
            res.status(400).json({
              error: 'UNSUPPORTED_FILE_TYPE',
              message: 'Only JPG, PNG, and WEBP images are supported.',
            });
            return;
          }
          res.status(400).json({
            error: 'INVALID_UPLOAD',
            message: 'Could not process the uploaded file.',
          });
          return;
        }
        next();
      });
    },
    async (req: Request, res: Response) => {
      const file = req.file;
      if (!file || !file.buffer || file.buffer.length === 0) {
        res.status(400).json({
          error: 'MISSING_FILE',
          message: 'An image file is required.',
        });
        return;
      }

      const detectedMime = detectImageMime(file.buffer);
      if (!detectedMime || !ALLOWED_OFFER_IMAGE_MIMES.has(detectedMime)) {
        res.status(400).json({
          error: 'UNSUPPORTED_FILE_TYPE',
          message: 'File content is not a valid JPG, PNG, or WEBP image.',
        });
        return;
      }

      const rawPurpose = sanitizeText(req.body?.purpose, 20).toLowerCase();
      const purpose = ALLOWED_UPLOAD_PURPOSES.has(rawPurpose) ? rawPurpose : 'gallery';
      const folder =
        purpose === 'cover'
          ? 'thoriya-voyages/public_offers/covers'
          : 'thoriya-voyages/public_offers';

      try {
        const result = await new Promise<{
          secure_url?: string;
          public_id?: string;
          format?: string;
          width?: number;
          height?: number;
          bytes?: number;
        }>((resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            {
              folder,
              resource_type: 'image',
              allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
              unique_filename: true,
              overwrite: false,
            },
            (error, uploadResult) => {
              if (error || !uploadResult) {
                reject(error || new Error('Empty Cloudinary response'));
                return;
              }
              resolve(uploadResult);
            }
          );
          stream.end(file.buffer);
        });

        const secureUrl = typeof result.secure_url === 'string' ? result.secure_url.trim() : '';
        if (!secureUrl.startsWith('https://res.cloudinary.com/')) {
          res.status(502).json({
            error: 'UPLOAD_FAILED',
            message: 'Upload provider returned an unexpected image URL.',
          });
          return;
        }

        res.status(201).json({
          fileUrl: secureUrl,
          publicId: typeof result.public_id === 'string' ? result.public_id : '',
          format: typeof result.format === 'string' ? result.format : '',
          width: typeof result.width === 'number' ? result.width : 0,
          height: typeof result.height === 'number' ? result.height : 0,
          fileName: sanitizeText(file.originalname || 'offer-image', 200),
          mimeType: detectedMime,
          fileSize: typeof result.bytes === 'number' ? result.bytes : file.size,
        });
      } catch (err: unknown) {
        const cfg = getCloudinaryConfig();
        const safeErr: SafeCloudinaryError = cfg
          ? extractSafeCloudinaryError(err, cfg)
          : { httpCode: null, name: 'CloudinaryError', message: 'Upload provider error.' };
        console.error(
          'Cloudinary offer upload failed:',
          JSON.stringify({
            httpCode: safeErr.httpCode,
            name: safeErr.name,
            message: safeErr.message,
            mime: detectedMime,
            size: file.size,
            purpose,
          })
        );
        res.status(502).json({
          error: 'UPLOAD_FAILED',
          message: safeErr.message,
          cloudinaryStatus: safeErr.httpCode,
          cloudinaryErrorName: safeErr.name,
        });
      }
    }
  );

  app.post('/api/assistant/chat', async (req, res) => {
    const clientIp = (req.ip || req.socket.remoteAddress || 'unknown').toString();
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Too many requests. Please wait a moment and try again.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_KEY_MISSING',
        message: 'Assistant service is not configured yet.',
      });
      return;
    }

    const rawMessage = sanitizeText(req.body?.message, 1500);
    if (!rawMessage) {
      res.status(400).json({ error: 'EMPTY_MESSAGE', message: 'Message is required.' });
      return;
    }

    const rawHistory: unknown[] = Array.isArray(req.body?.history) ? req.body.history.slice(-10) : [];
    const safeHistory: ChatTurn[] = rawHistory
      .filter((t: unknown): t is { role: unknown; text: unknown } => Boolean(t && typeof t === 'object'))
      .map((t: { role: unknown; text: unknown }): ChatTurn => ({
        role: t.role === 'assistant' ? 'assistant' : 'user',
        text: sanitizeText(t.text, 1200),
      }))
      .filter((t: ChatTurn) => t.text.length > 0);

    const contextObj =
      req.body?.context && typeof req.body.context === 'object'
        ? (req.body.context as Record<string, unknown>)
        : {};

    const systemInstruction = buildSystemInstruction(contextObj);

    const transcript =
      safeHistory.length > 0
        ? [
            ...safeHistory.map((t) => `${t.role === 'assistant' ? 'المساعد' : 'الزبون'}: ${t.text}`),
            `الزبون: ${rawMessage}`,
          ].join('\n')
        : rawMessage;

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: transcript,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const reply = (interaction.output_text || '').trim();
      if (!reply) {
        res.status(502).json({
          error: 'EMPTY_AI_RESPONSE',
          message: 'Assistant returned an empty response.',
        });
        return;
      }

      res.json({ reply });
    } catch (error: unknown) {
      const errMsg = error instanceof Error ? error.message : String(error);
      const status =
        errMsg.includes('429') || errMsg.includes('RESOURCE_EXHAUSTED')
          ? 429
          : errMsg.includes('403') || errMsg.includes('API_KEY_INVALID')
            ? 503
            : 502;
      console.error('Assistant Gemini API error:', errMsg);
      res.status(status).json({
        error: status === 429 ? 'QUOTA_EXCEEDED' : 'AI_UPSTREAM_ERROR',
        message: 'Could not reach the assistant service right now.',
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`THORIYA VOYAGES server running on http://localhost:${PORT}`);
  });
}

void startServer();
