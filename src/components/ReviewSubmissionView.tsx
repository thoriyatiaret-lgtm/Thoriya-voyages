import React, { useEffect, useState } from 'react';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { AlertCircle, CheckCircle2, Star, Upload } from 'lucide-react';
import { uploadAgencyFile } from '../lib/activity';
import { db, generateSafeId } from '../lib/firebase';
import { REQUEST_SERVICE_LABELS, tr } from '../lib/i18n';
import type { Language, ReviewToken, ServiceRequestType } from '../types/models';
import { BrandLogo, Button, Field, inputClass } from './ui/Primitives';

export function ReviewSubmissionView({
  tokenId,
  lang,
  onReturnHome,
}: {
  tokenId: string;
  lang: Language;
  onReturnHome: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [tokenData, setTokenData] = useState<ReviewToken | null>(null);
  const [invalidReason, setInvalidReason] = useState<string | null>(null);

  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const snap = await getDoc(doc(db, 'reviewTokens', tokenId));
        if (!active) return;
        if (!snap.exists()) {
          setInvalidReason(
            tr(
              lang,
              'رابط التقييم غير صالح أو منتهي الصلاحية.',
              'Ce lien d’évaluation est invalide ou expiré.'
            )
          );
        } else {
          const data = snap.data() as ReviewToken;
          if (data.used) {
            setInvalidReason(
              tr(
                lang,
                'تم استخدام رابط التقييم هذا مسبقاً. شكراً لمشاركتك!',
                'Ce lien d’évaluation a déjà été utilisé. Merci !'
              )
            );
          } else {
            setTokenData(data);
          }
        }
      } catch {
        if (!active) return;
        setInvalidReason(
          tr(
            lang,
            'تعذر التحقق من رابط التقييم حالياً.',
            'Impossible de vérifier ce lien d’évaluation pour le moment.'
          )
        );
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [tokenId, lang]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenData || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      let photoUrl: string | undefined;
      if (photoFile) {
        const uploaded = await uploadAgencyFile('reviews', photoFile, { imagesOnly: true });
        photoUrl = uploaded.fileUrl;
      }

      const reviewId = generateSafeId('rev');
      const batch = writeBatch(db);
      const reviewPayload: Record<string, unknown> = {
        id: reviewId,
        tokenId: tokenData.id,
        sourceType: tokenData.sourceType,
        sourceId: tokenData.sourceId,
        sourceRef: tokenData.sourceRef,
        serviceType: tokenData.serviceType,
        customerName: tokenData.customerName.slice(0, 140),
        rating,
        status: 'pending',
        featured: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (comment.trim()) reviewPayload.comment = comment.trim().slice(0, 1500);
      if (photoUrl) reviewPayload.photoUrl = photoUrl.slice(0, 1200);

      batch.set(doc(db, 'serviceReviews', reviewId), reviewPayload);
      batch.update(doc(db, 'reviewTokens', tokenData.id), {
        used: true,
        reviewId,
        usedAt: serverTimestamp(),
      });

      await batch.commit();
      setSubmitted(true);
    } catch (err) {
      console.error('Review submit error:', err);
      setErrorMsg(
        tr(
          lang,
          'تعذر إرسال التقييم. تأكد من أن الصورة أقل من 5 ميغابايت وحاول مرة أخرى.',
          'Impossible d’envoyer l’avis. Vérifiez que la photo fait moins de 5 Mo.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F9F5F0] flex flex-col items-center justify-center p-5">
      <div className="w-full max-w-xl bg-white border border-[#E5DACD] rounded-[2rem] shadow-2xl overflow-hidden">
        <div className="px-7 py-6 bg-gradient-to-l from-[#4A070D] to-[#240305] text-[#FAF5EE] flex items-center gap-4">
          <BrandLogo className="w-12 h-12" rounded="rounded-xl" />
          <div>
            <h1 className="font-display text-2xl font-bold">
              {tr(lang, 'تقييم تجربتك مع ثريا للأسفار', 'Évaluer votre expérience')}
            </h1>
            <p className="text-sm text-[#D8BE90] mt-0.5">THORIYA VOYAGES · Tiaret</p>
          </div>
        </div>

        <div className="p-7">
          {loading ? (
            <p className="text-center text-[#6C5356] py-10">
              {tr(lang, 'جارٍ التحقق من رابط التقييم...', 'Vérification du lien...')}
            </p>
          ) : invalidReason ? (
            <div className="text-center space-y-5 py-6">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FDF2F2] text-[#8C111C] flex items-center justify-center">
                <AlertCircle className="w-7 h-7" />
              </div>
              <p className="text-[16px] text-[#482E31] font-medium">{invalidReason}</p>
              <Button onClick={onReturnHome}>{tr(lang, 'العودة إلى الرئيسية', 'Retour à l’accueil')}</Button>
            </div>
          ) : submitted ? (
            <div className="text-center space-y-5 py-6">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-[#E7F4EC] text-[#175B3A] flex items-center justify-center">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <h2 className="font-display text-3xl font-bold text-[#1C080A]">
                {tr(lang, 'شكراً جزيلاً لمشاركتك!', 'Merci beaucoup pour votre avis !')}
              </h2>
              <p className="text-[15.5px] text-[#482E31] leading-relaxed">
                {tr(
                  lang,
                  'تم استلام تقييمك بنجاح، وسيُنشر على الموقع بعد مراجعة إدارة الوكالة.',
                  'Votre évaluation a bien été reçue et sera publiée après vérification par notre équipe.'
                )}
              </p>
              <Button size="lg" onClick={onReturnHome}>
                {tr(lang, 'زيارة موقع ثريا للأسفار', 'Visiter THORIYA VOYAGES')}
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="bg-[#F9F5F0] rounded-2xl p-4 flex items-center justify-between text-sm">
                <div>
                  <p className="text-[#6C5356] text-xs">{tr(lang, 'المسافر', 'Voyageur')}</p>
                  <p className="font-bold text-[#1C080A]">{tokenData?.customerName}</p>
                </div>
                <div className="text-end">
                  <p className="text-[#6C5356] text-xs">{tr(lang, 'الخدمة', 'Service')}</p>
                  <p className="font-semibold text-[#630A13]">
                    {REQUEST_SERVICE_LABELS[tokenData?.serviceType as ServiceRequestType]?.[lang] ||
                      tokenData?.serviceType}
                  </p>
                </div>
              </div>

              <div className="text-center space-y-3">
                <p className="text-[15px] font-semibold text-[#1C080A]">
                  {tr(lang, 'كيف تقيّم تجربتك معنا؟', 'Quelle note donnez-vous à votre expérience ?')}
                </p>
                <div className="inline-flex items-center gap-2" dir="ltr">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="p-1.5 transition-transform hover:scale-110 cursor-pointer"
                      aria-label={`${star} stars`}
                    >
                      <Star
                        className={`w-10 h-10 transition-colors ${
                          star <= rating
                            ? 'fill-[#C89B45] text-[#C89B45]'
                            : 'text-[#DDD1C2]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <Field label={tr(lang, 'تعليقك عن الرحلة أو الخدمة (اختياري)', 'Votre commentaire (optionnel)')}>
                <textarea
                  className={`${inputClass} min-h-[110px] resize-y`}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={tr(
                    lang,
                    'شاركنا رأيك في التنظيم، الاستقبال والمتابعة...',
                    'Partagez votre avis sur l’organisation, l’accueil et le suivi...'
                  )}
                />
              </Field>

              <Field label={tr(lang, 'إضافة صورة من رحلتك (اختياري)', 'Ajouter une photo (optionnel)')}>
                <label className="flex items-center justify-center gap-2.5 p-4 rounded-xl border-2 border-dashed border-[#D8CABB] bg-[#F9F5F0] hover:border-[#8C111C] transition-colors cursor-pointer text-sm text-[#482E31]">
                  <Upload className="w-4 h-4 text-[#630A13]" />
                  <span>
                    {photoFile
                      ? photoFile.name
                      : tr(lang, 'اختر صورة (JPG / PNG / WebP)', 'Choisir une image (JPG / PNG / WebP)')}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                  />
                </label>
              </Field>

              {errorMsg && (
                <p className="text-sm text-[#8C111C] bg-[#FDF2F2] p-3 rounded-xl">{errorMsg}</p>
              )}

              <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                {submitting
                  ? tr(lang, 'جارٍ الإرسال...', 'Envoi...')
                  : tr(lang, 'إرسال التقييم', 'Envoyer mon évaluation')}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
