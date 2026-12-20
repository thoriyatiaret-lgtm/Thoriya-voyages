import React, { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import {
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  MessageCircle,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/firebase';
import { tr } from '../lib/i18n';
import type { PortalInvite } from '../types/models';
import { Button, FeedbackBanner, Field, inputClass, Modal } from './ui/Primitives';

interface PortalLoginModalProps {
  open: boolean;
  onClose: () => void;
  initialInviteToken?: string | null;
  whatsappUrl?: string;
  onRequestWithoutLogin?: () => void;
  onSuccess?: () => void;
}

function extractToken(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('portal=')) {
      const parsed = new URL(trimmed);
      const param = parsed.searchParams.get('portal');
      if (param) return param.trim();
    }
  } catch {
    // not a full URL, treat as raw token
  }
  return trimmed;
}

export function PortalLoginModal({
  open,
  onClose,
  initialInviteToken,
  whatsappUrl,
  onRequestWithoutLogin,
  onSuccess,
}: PortalLoginModalProps) {
  const {
    lang,
    firebaseUser,
    signingIn,
    signInWithGoogle,
    signInWithCustomerEmail,
    registerCustomerWithInvite,
    claimPortalInviteForCurrentUser,
    sendCustomerPasswordReset,
  } = useAuth();

  const [mode, setMode] = useState<'signin' | 'activate' | 'reset'>(
    initialInviteToken ? 'activate' : 'signin'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [inviteInput, setInviteInput] = useState(initialInviteToken || '');
  const [invitePreview, setInvitePreview] = useState<PortalInvite | null>(null);
  const [checkingInvite, setCheckingInvite] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localSuccess, setLocalSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setLocalError(null);
      setLocalSuccess(null);
      if (initialInviteToken) {
        setInviteInput(initialInviteToken);
        setMode('activate');
      }
    }
  }, [open, initialInviteToken]);

  const verifyInviteCode = async (raw: string) => {
    const token = extractToken(raw);
    if (!token) {
      setInvitePreview(null);
      setLocalError(
        tr(
          lang,
          'يرجى إدخال رابط أو رمز التفعيل الذي أرسلته لك الوكالة',
          'Saisissez le lien ou code d’activation envoyé par l’agence'
        )
      );
      return;
    }
    if (!/^[a-zA-Z0-9_-]{8,128}$/.test(token)) {
      setInvitePreview(null);
      setLocalError(
        tr(
          lang,
          'صيغة رمز التفعيل غير صحيحة',
          'Format de code d’activation invalide'
        )
      );
      return;
    }
    setCheckingInvite(true);
    setLocalError(null);
    try {
      const snap = await getDoc(doc(db, 'portalInvites', token));
      if (!snap.exists()) {
        setInvitePreview(null);
        setLocalError(
          tr(
            lang,
            'لم يُعثر على رمز التفعيل — يرجى التأكد من الرابط أو التواصل مع الوكالة',
            'Code introuvable. Vérifiez votre lien ou contactez l’agence'
          )
        );
        return;
      }
      const data = snap.data() as PortalInvite;
      if (data.used) {
        setInvitePreview(null);
        setLocalError(
          tr(
            lang,
            'تم تفعيل هذا الرابط مسبقاً — يرجى تسجيل الدخول ببريدك الشخصي وكلمة مرورك',
            'Ce lien a déjà été utilisé. Connectez-vous avec votre e-mail personnel'
          )
        );
        setMode('signin');
        if (data.customerEmail) setEmail(data.customerEmail);
        return;
      }
      setInvitePreview(data);
      setInviteInput(token);
      if (data.customerEmail && !email) {
        setEmail(data.customerEmail);
      }
    } catch {
      setLocalError(
        tr(
          lang,
          'تعذر التحقق من الرمز الآن — حاول مرة أخرى',
          'Impossible de vérifier le code pour le moment'
        )
      );
    } finally {
      setCheckingInvite(false);
    }
  };

  useEffect(() => {
    if (open && initialInviteToken) {
      void verifyInviteCode(initialInviteToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialInviteToken]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setLocalSuccess(null);
    setSubmitting(true);
    try {
      const pendingToken = invitePreview?.id || (initialInviteToken ? extractToken(initialInviteToken) : '');
      await signInWithCustomerEmail(email, password, pendingToken || undefined);
      onSuccess?.();
      onClose();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setLocalSuccess(null);
    const token = extractToken(invitePreview?.id || inviteInput);
    if (!token) {
      setLocalError(
        tr(
          lang,
          'يرجى إدخال رمز التفعيل الذي استلمته بعد تأكيد الحجز',
          'Veuillez saisir votre code d’activation reçu après confirmation'
        )
      );
      return;
    }

    setSubmitting(true);
    try {
      if (firebaseUser) {
        await claimPortalInviteForCurrentUser(token);
      } else {
        if (password.length < 8) {
          throw new Error(
            tr(
              lang,
              'اختر كلمة مرور من 8 أحرف على الأقل لحماية ملفك',
              'Choisissez un mot de passe d’au moins 8 caractères'
            )
          );
        }
        if (password !== confirmPassword) {
          throw new Error(
            tr(
              lang,
              'كلمتا المرور غير متطابقتين',
              'Les deux mots de passe ne correspondent pas'
            )
          );
        }
        await registerCustomerWithInvite(email, password, token);
      }
      onSuccess?.();
      onClose();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setLocalSuccess(null);
    setSubmitting(true);
    try {
      await sendCustomerPasswordReset(email);
      setLocalSuccess(
        tr(
          lang,
          'تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني الشخصي (تحقق أيضاً من الرسائل غير المرغوب فيها)',
          'Un lien de réinitialisation a été envoyé à votre e-mail personnel'
        )
      );
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleStaffGoogle = async () => {
    setLocalError(null);
    await signInWithGoogle();
    onSuccess?.();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={tr(lang, 'بوابة الزبون الخاصة', 'Portail client privé')}
      subtitle={tr(
        lang,
        'مخصصة حصرياً للزبائن الذين لديهم حجز مؤكد لدى وكالة ثريا',
        'Réservé exclusivement aux clients disposant d’une réservation confirmée'
      )}
      maxWidth="max-w-xl"
    >
      <div className="space-y-5">
        {/* Clarification note about personal email & SMS OTP status */}
        <div className="bg-[#FAF6F1] border border-[#E5DACD] rounded-2xl p-4 space-y-2 text-[13.5px] text-[#4E3538]">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4.5 h-4.5 text-[#630A13] shrink-0 mt-0.5" strokeWidth={1.75} />
            <p className="leading-relaxed">
              {tr(
                lang,
                'تصفح الموقع وإرسال طلبات الحجز متاحان للجميع دون حساب. الدخول هنا مخصص فقط لمتابعة الحجز المؤكد',
                'La navigation et les demandes restent libres sans compte. Cet espace est réservé au suivi des réservations confirmées'
              )}
            </p>
          </div>
          <div className="flex items-start gap-2.5 text-[12.5px] text-[#6C5356] pt-1.5 border-t border-[#EAE1D7]">
            <Smartphone className="w-4 h-4 text-[#A58145] shrink-0 mt-0.5" strokeWidth={1.75} />
            <p className="leading-relaxed">
              {tr(
                lang,
                'خدمة رمز التحقق عبر الهاتف (SMS) غير مفعلة حالياً — لذا يتم الدخول الآمن باستخدام بريدك الإلكتروني الشخصي (وليس بريد الوكالة) وكلمة مرور خاصة بك',
                'La vérification par SMS (OTP) n’est pas activée actuellement. L’accès sécurisé s’effectue avec votre e-mail personnel (et non celui de l’agence) et votre mot de passe'
              )}
            </p>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1.5 bg-[#F3ECE3] p-1.5 rounded-2xl">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setLocalError(null);
              setLocalSuccess(null);
            }}
            className={`px-4 py-2.5 rounded-xl text-[14px] font-bold transition-all cursor-pointer ${
              mode === 'signin'
                ? 'bg-white text-[#4A070D] shadow-sm'
                : 'text-[#6C5356] hover:text-[#1C080A]'
            }`}
          >
            {tr(lang, 'تسجيل الدخول', 'Connexion')}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('activate');
              setLocalError(null);
              setLocalSuccess(null);
            }}
            className={`px-4 py-2.5 rounded-xl text-[14px] font-bold transition-all cursor-pointer ${
              mode === 'activate'
                ? 'bg-white text-[#4A070D] shadow-sm'
                : 'text-[#6C5356] hover:text-[#1C080A]'
            }`}
          >
            {tr(lang, 'تفعيل حجز مؤكد', 'Activer une réservation')}
          </button>
        </div>

        {localError && (
          <FeedbackBanner type="error" message={localError} onClose={() => setLocalError(null)} />
        )}
        {localSuccess && (
          <FeedbackBanner type="success" message={localSuccess} onClose={() => setLocalSuccess(null)} />
        )}

        {/* Mode 1: Sign In */}
        {mode === 'signin' && (
          <form onSubmit={(e) => void handleSignIn(e)} className="space-y-4">
            <Field
              label={tr(
                lang,
                'بريدك الإلكتروني الشخصي (وليس بريد الوكالة)',
                'Votre e-mail personnel (pas celui de l’agence)'
              )}
              required
            >
              <div className="relative">
                <Mail className="w-4.5 h-4.5 text-[#8A7174] absolute start-4 top-1/2 -translate-y-1/2" strokeWidth={1.75} />
                <input
                  type="email"
                  dir="ltr"
                  className={`${inputClass} ps-11`}
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>
            </Field>

            <Field label={tr(lang, 'كلمة المرور', 'Mot de passe')} required>
              <div className="relative">
                <Lock className="w-4.5 h-4.5 text-[#8A7174] absolute start-4 top-1/2 -translate-y-1/2" strokeWidth={1.75} />
                <input
                  type="password"
                  dir="ltr"
                  className={`${inputClass} ps-11`}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
              </div>
            </Field>

            <div className="flex items-center justify-between text-[13px]">
              <button
                type="button"
                onClick={() => {
                  setMode('reset');
                  setLocalError(null);
                  setLocalSuccess(null);
                }}
                className="text-[#630A13] font-semibold hover:underline cursor-pointer"
              >
                {tr(lang, 'نسيت كلمة المرور؟', 'Mot de passe oublié ?')}
              </button>
              <button
                type="button"
                onClick={() => setMode('activate')}
                className="text-[#6C5356] hover:text-[#1C080A] cursor-pointer"
              >
                {tr(lang, 'لديك رابط تفعيل جديد؟', 'Vous avez un code ?')}
              </button>
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={submitting || signingIn}>
              {submitting || signingIn
                ? tr(lang, 'جارٍ التحقق والدخول', 'Connexion en cours')
                : tr(lang, 'دخول إلى ملف حجزي', 'Accéder à mon dossier')}
            </Button>
          </form>
        )}

        {/* Mode 2: Activate Confirmed Booking */}
        {mode === 'activate' && (
          <form onSubmit={(e) => void handleActivate(e)} className="space-y-4">
            <Field
              label={tr(lang, 'رابط أو رمز التفعيل من الوكالة', 'Lien ou code d’activation')}
              required
            >
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <KeyRound className="w-4.5 h-4.5 text-[#8A7174] absolute start-4 top-1/2 -translate-y-1/2" strokeWidth={1.75} />
                  <input
                    dir="ltr"
                    className={`${inputClass} ps-11 font-mono text-[13.5px]`}
                    placeholder="pinv_..."
                    value={inviteInput}
                    onChange={(e) => {
                      setInviteInput(e.target.value);
                      if (invitePreview) setInvitePreview(null);
                    }}
                    required
                  />
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void verifyInviteCode(inviteInput)}
                  disabled={checkingInvite}
                >
                  {checkingInvite
                    ? tr(lang, 'جارٍ الفحص', 'Vérif')
                    : tr(lang, 'تحقق', 'Vérifier')}
                </Button>
              </div>
            </Field>

            {invitePreview && (
              <div className="bg-[#ECF6F0] border border-[#BFDDC9] rounded-2xl p-4 space-y-1">
                <div className="flex items-center gap-2 text-[#175B3A] font-bold text-[14px]">
                  <CheckCircle2 className="w-4.5 h-4.5 shrink-0" strokeWidth={1.75} />
                  <span>{tr(lang, 'تم التحقق من الحجز المؤكد', 'Réservation confirmée détectée')}</span>
                </div>
                <p className="text-[14px] text-[#1C080A] font-semibold">
                  {invitePreview.customerName}
                </p>
                <p className="font-mono text-[12.5px] text-[#3B5947]" dir="ltr">
                  {invitePreview.bookingRef}
                  {invitePreview.destination ? ` · ${invitePreview.destination}` : ''}
                  {invitePreview.travelDate ? ` · ${invitePreview.travelDate}` : ''}
                </p>
              </div>
            )}

            {!firebaseUser && (
              <>
                <Field
                  label={tr(
                    lang,
                    'بريدك الإلكتروني الشخصي (وليس بريد الوكالة)',
                    'Votre e-mail personnel (pas celui de l’agence)'
                  )}
                  hint={tr(
                    lang,
                    'ستستخدم هذا البريد مع كلمة المرور لاحقاً لمتابعة ملفك',
                    'Utilisé avec votre mot de passe pour accéder à votre dossier'
                  )}
                  required
                >
                  <input
                    type="email"
                    dir="ltr"
                    className={inputClass}
                    placeholder="you@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                  />
                </Field>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <Field label={tr(lang, 'اختر كلمة مرور (8+ أحرف)', 'Mot de passe (8+ car.)')} required>
                    <input
                      type="password"
                      dir="ltr"
                      className={inputClass}
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                      minLength={8}
                      required
                    />
                  </Field>
                  <Field label={tr(lang, 'تأكيد كلمة المرور', 'Confirmer')} required>
                    <input
                      type="password"
                      dir="ltr"
                      className={inputClass}
                      placeholder="••••••••"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                      minLength={8}
                      required
                    />
                  </Field>
                </div>
              </>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={submitting || signingIn}>
              {submitting || signingIn
                ? tr(lang, 'جارٍ تفعيل بوابتك', 'Activation en cours')
                : firebaseUser
                  ? tr(lang, 'ربط الحجز المؤكد بحسابي', 'Lier cette réservation')
                  : tr(lang, 'تفعيل الدخول الخاص إلى ملفي', 'Activer mon portail privé')}
            </Button>
          </form>
        )}

        {/* Mode 3: Password Reset */}
        {mode === 'reset' && (
          <form onSubmit={(e) => void handleReset(e)} className="space-y-4">
            <Field
              label={tr(
                lang,
                'أدخل بريدك الإلكتروني الشخصي المسجل لدينا',
                'Votre e-mail personnel enregistré'
              )}
              required
            >
              <input
                type="email"
                dir="ltr"
                className={inputClass}
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </Field>
            <Button type="submit" size="lg" className="w-full" disabled={submitting}>
              {submitting
                ? tr(lang, 'جارٍ الإرسال', 'Envoi')
                : tr(lang, 'إرسال رابط استعادة كلمة المرور', 'Envoyer le lien')}
            </Button>
            <button
              type="button"
              onClick={() => setMode('signin')}
              className="w-full text-center text-[13.5px] font-semibold text-[#630A13] hover:underline cursor-pointer"
            >
              {tr(lang, 'العودة إلى تسجيل الدخول', 'Retour à la connexion')}
            </button>
          </form>
        )}

        {/* Help & Alternative Request Actions */}
        <div className="pt-4 border-t border-[#EAE1D7] space-y-3 text-center">
          <div className="flex flex-wrap items-center justify-center gap-3">
            {onRequestWithoutLogin && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestWithoutLogin();
                }}
                className="text-[13.5px] font-bold text-[#630A13] hover:underline cursor-pointer"
              >
                {tr(
                  lang,
                  'ليس لديك حجز مؤكد؟ أرسل طلب حجز دون حساب',
                  'Pas encore de réservation ? Envoyer une demande sans compte'
                )}
              </button>
            )}
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#175B3A] hover:underline"
              >
                <MessageCircle className="w-4 h-4" strokeWidth={1.75} />
                <span>{tr(lang, 'طلب رابط التفعيل عبر واتساب', 'Demander le lien sur WhatsApp')}</span>
              </a>
            )}
          </div>

          <div className="pt-2 border-t border-[#F0E8E0]">
            <button
              type="button"
              onClick={() => void handleStaffGoogle()}
              disabled={signingIn}
              className="text-[12.5px] text-[#8A7174] hover:text-[#4A070D] font-medium cursor-pointer transition-colors"
            >
              {tr(
                lang,
                'دخول الإدارة والموظفين (Google)',
                'Accès équipe et direction (Google)'
              )}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
