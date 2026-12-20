import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, db, generateSafeId, handleFirestoreError, OperationType, storage } from './firebase';
import type { UserProfile } from '../types/models';

export async function logActivity(
  actor: UserProfile,
  action: string,
  entityType: string,
  entityId: string,
  summaryAr: string,
  summaryFr: string
): Promise<void> {
  const id = generateSafeId('log');
  const path = `activityLogs/${id}`;
  try {
    await setDoc(doc(db, 'activityLogs', id), {
      id,
      actorUid: actor.uid,
      actorName: actor.displayName.slice(0, 120),
      actorRole: actor.role,
      action: action.slice(0, 80),
      entityType: entityType.slice(0, 60),
      entityId: entityId.slice(0, 128),
      summaryAr: summaryAr.slice(0, 300),
      summaryFr: summaryFr.slice(0, 300),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createNotification(params: {
  recipientRole: 'staff' | 'customer';
  recipientUid: string;
  type: 'booking' | 'payment' | 'document' | 'announcement' | 'system' | 'request' | 'review';
  titleAr: string;
  titleFr: string;
  bodyAr: string;
  bodyFr: string;
  linkTab?: string;
  createdBy: string;
}): Promise<void> {
  const id = generateSafeId('ntf');
  const path = `notifications/${id}`;
  try {
    await setDoc(doc(db, 'notifications', id), {
      id,
      recipientRole: params.recipientRole,
      recipientUid: params.recipientUid.slice(0, 128),
      type: params.type,
      titleAr: params.titleAr.slice(0, 160),
      titleFr: params.titleFr.slice(0, 160),
      bodyAr: params.bodyAr.slice(0, 500),
      bodyFr: params.bodyFr.slice(0, 500),
      ...(params.linkTab ? { linkTab: params.linkTab.slice(0, 60) } : {}),
      read: false,
      createdBy: params.createdBy,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

const ALLOWED_DOC_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const ALLOWED_OFFER_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const ALLOWED_MEDIA_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB for documents/images
const MAX_VIDEO_BYTES = 35 * 1024 * 1024; // 35 MB for short videos

export interface UploadResult {
  fileUrl: string;
  storagePath: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
}

// Private documents (passports, receipts) and legacy agency media remain in Firebase Storage
export async function uploadAgencyFile(
  folder: string,
  file: File,
  options?: { allowVideo?: boolean; imagesOnly?: boolean }
): Promise<UploadResult> {
  const isVideo = file.type.startsWith('video/');
  if (options?.imagesOnly) {
    if (!file.type.startsWith('image/') || !ALLOWED_MEDIA_MIME_TYPES.has(file.type)) {
      throw new Error('UNSUPPORTED_FILE_TYPE');
    }
  } else if (options?.allowVideo) {
    if (!ALLOWED_MEDIA_MIME_TYPES.has(file.type)) {
      throw new Error('UNSUPPORTED_FILE_TYPE');
    }
  } else if (!ALLOWED_DOC_MIME_TYPES.has(file.type)) {
    throw new Error('UNSUPPORTED_FILE_TYPE');
  }

  const maxBytes = isVideo && options?.allowVideo ? MAX_VIDEO_BYTES : MAX_UPLOAD_BYTES;
  if (file.size > maxBytes) {
    throw new Error('FILE_TOO_LARGE');
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  const storagePath = `${folder}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, storagePath);
  const snapshot = await uploadBytes(storageRef, file, {
    contentType: file.type,
  });
  const fileUrl = await getDownloadURL(snapshot.ref);
  return {
    fileUrl,
    storagePath,
    fileName: file.name.slice(0, 200),
    mimeType: file.type,
    fileSize: file.size,
  };
}

export class OfferUploadError extends Error {
  readonly code: string;
  readonly status?: number;
  readonly serverMessage?: string;
  readonly cloudinaryStatus?: number | null;
  readonly cloudinaryErrorName?: string;

  constructor(params: {
    code: string;
    status?: number;
    serverMessage?: string;
    cloudinaryStatus?: number | null;
    cloudinaryErrorName?: string;
  }) {
    super(params.code);
    this.name = 'OfferUploadError';
    this.code = params.code;
    this.status = params.status;
    this.serverMessage = params.serverMessage;
    this.cloudinaryStatus = params.cloudinaryStatus;
    this.cloudinaryErrorName = params.cloudinaryErrorName;
  }
}

// Public offer covers & gallery images upload securely through the Express backend to Cloudinary
export async function uploadPublicOfferImage(
  file: File,
  options?: { purpose?: 'cover' | 'gallery' }
): Promise<UploadResult> {
  if (!ALLOWED_OFFER_IMAGE_TYPES.has(file.type)) {
    throw new OfferUploadError({ code: 'UNSUPPORTED_FILE_TYPE' });
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new OfferUploadError({ code: 'FILE_TOO_LARGE' });
  }

  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new OfferUploadError({ code: 'AUTH_REQUIRED' });
  }
  const idToken = await currentUser.getIdToken();

  const formData = new FormData();
  formData.append('purpose', options?.purpose === 'cover' ? 'cover' : 'gallery');
  formData.append('file', file);

  let response: Response;
  try {
    response = await fetch('/api/media/offers/upload', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
      body: formData,
    });
  } catch (networkErr) {
    throw new OfferUploadError({
      code: 'NETWORK_ERROR',
      serverMessage:
        networkErr instanceof Error ? networkErr.message.slice(0, 160) : 'Network failure',
    });
  }

  interface OfferUploadApiResponse {
    fileUrl?: string;
    publicId?: string;
    fileName?: string;
    mimeType?: string;
    fileSize?: number;
    error?: string;
    message?: string;
    cloudinaryStatus?: number | null;
    cloudinaryErrorName?: string;
  }

  const rawText = await response.text().catch(() => '');
  let payload: OfferUploadApiResponse | null = null;

  try {
    const parsed = rawText ? (JSON.parse(rawText) as unknown) : null;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      payload = parsed as OfferUploadApiResponse;
    }
  } catch {
    payload = null;
  }

  if (!payload) {
    throw new OfferUploadError({
      code: 'NON_JSON_RESPONSE',
      status: response.status,
      serverMessage: response.statusText || undefined,
    });
  }

  if (!response.ok) {
    throw new OfferUploadError({
      code: typeof payload.error === 'string' && payload.error ? payload.error : 'UPLOAD_FAILED',
      status: response.status,
      serverMessage: typeof payload.message === 'string' ? payload.message.slice(0, 240) : undefined,
      cloudinaryStatus:
        typeof payload.cloudinaryStatus === 'number' ? payload.cloudinaryStatus : null,
      cloudinaryErrorName:
        typeof payload.cloudinaryErrorName === 'string'
          ? payload.cloudinaryErrorName.slice(0, 80)
          : undefined,
    });
  }

  if (!payload.fileUrl) {
    throw new OfferUploadError({
      code: 'INVALID_UPLOAD_RESPONSE',
      status: response.status,
      serverMessage: 'Missing fileUrl in server response',
    });
  }

  return {
    fileUrl: payload.fileUrl,
    storagePath: payload.publicId || '',
    fileName: payload.fileName || file.name.slice(0, 200),
    mimeType: payload.mimeType || file.type,
    fileSize: payload.fileSize ?? file.size,
  };
}

export function exportToCsv(
  filename: string,
  headers: string[],
  rows: (string | number)[][]
): void {
  const escape = (v: string | number) => {
    const s = String(v ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csvContent = [
    '\uFEFF' + headers.map(escape).join(','),
    ...rows.map((r) => r.map(escape).join(',')),
  ].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
