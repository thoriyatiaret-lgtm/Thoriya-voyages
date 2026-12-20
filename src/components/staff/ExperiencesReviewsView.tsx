import React, { useMemo, useState } from 'react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  Check,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Plus,
  Star,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { logActivity, uploadAgencyFile } from '../../lib/activity';
import { db, generateSafeId, handleFirestoreError, OperationType } from '../../lib/firebase';
import { REQUEST_SERVICE_LABELS, tr } from '../../lib/i18n';
import { TRAVEL_MEDIA } from '../../lib/media';
import type {
  ServiceRequestType,
  ServiceReview,
  TravelerExperience,
} from '../../types/models';
import { LuxuryBanner } from '../ui/MotionPrimitives';
import {
  Button,
  EmptyState,
  FeedbackBanner,
  Field,
  inputClass,
  Modal,
  StatusText,
} from '../ui/Primitives';

export function ExperiencesReviewsView({
  experiences,
  reviews,
}: {
  experiences: TravelerExperience[];
  reviews: ServiceReview[];
}) {
  const { lang, profile, isAdmin } = useAuth();
  const [tab, setTab] = useState<'experiences' | 'reviews'>('experiences');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  // Experience modal state
  const [expModal, setExpModal] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [serviceType, setServiceType] = useState<ServiceRequestType>('umrah');
  const [destination, setDestination] = useState('');
  const [captionAr, setCaptionAr] = useState('');
  const [captionFr, setCaptionFr] = useState('');
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [featured, setFeatured] = useState(false);
  const [published, setPublished] = useState(true);
  const [sortOrder, setSortOrder] = useState('1');
  const [uploading, setUploading] = useState(false);

  // Review reply modal
  const [replyTarget, setReplyTarget] = useState<ServiceReview | null>(null);
  const [replyText, setReplyText] = useState('');

  const approvedReviews = useMemo(
    () => reviews.filter((r) => r.status === 'approved'),
    [reviews]
  );

  const avgOverall = useMemo(() => {
    if (approvedReviews.length === 0) return null;
    return (
      approvedReviews.reduce((acc, r) => acc + (r.rating || 0), 0) /
      approvedReviews.length
    ).toFixed(1);
  }, [approvedReviews]);

  const serviceAverages = useMemo(() => {
    const map = new Map<string, { sum: number; count: number }>();
    approvedReviews.forEach((r) => {
      const prev = map.get(r.serviceType) || { sum: 0, count: 0 };
      map.set(r.serviceType, { sum: prev.sum + r.rating, count: prev.count + 1 });
    });
    return Array.from(map.entries()).map(([svc, val]) => ({
      svc,
      avg: (val.sum / val.count).toFixed(1),
      count: val.count,
    }));
  }, [approvedReviews]);

  const pendingCount = reviews.filter((r) => r.status === 'pending').length;

  const handleUploadExperience = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !mediaFile) {
      setFeedback({
        type: 'error',
        msg: tr(lang, 'يرجى اختيار صورة أو فيديو للرفع.', 'Veuillez choisir une image ou vidéo.'),
      });
      return;
    }
    setUploading(true);
    setFeedback(null);
    try {
      const uploaded = await uploadAgencyFile('experiences', mediaFile, {
        allowVideo: mediaType === 'video',
        imagesOnly: mediaType === 'image',
      });
      let coverUrl: string | undefined;
      if (mediaType === 'video' && coverFile) {
        const cov = await uploadAgencyFile('experiences/covers', coverFile, {
          imagesOnly: true,
        });
        coverUrl = cov.fileUrl;
      }

      const id = generateSafeId('exp');
      const payload: Record<string, unknown> = {
        id,
        customerName: customerName.trim().slice(0, 120),
        serviceType,
        destination: destination.trim().slice(0, 140),
        captionAr: captionAr.trim().slice(0, 1000),
        mediaType,
        mediaUrl: uploaded.fileUrl,
        storagePath: uploaded.storagePath,
        featured,
        published,
        sortOrder: Number(sortOrder) || 1,
        createdBy: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (captionFr.trim()) payload.captionFr = captionFr.trim().slice(0, 1000);
      if (coverUrl) payload.coverUrl = coverUrl;

      await setDoc(doc(db, 'travelerExperiences', id), payload);
      await logActivity(
        profile,
        'create_experience',
        'travelerExperiences',
        id,
        `تمت إضافة تجربة مسافر (${destination})`,
        `Expérience ajoutée (${destination})`
      );

      setExpModal(false);
      setCustomerName('');
      setDestination('');
      setCaptionAr('');
      setCaptionFr('');
      setMediaFile(null);
      setCoverFile(null);
      setFeedback({
        type: 'success',
        msg: tr(lang, 'تم حفظ التجربة ورفع الوسائط بنجاح.', 'Expérience publiée avec succès.'),
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        msg:
          err instanceof Error && err.message === 'FILE_TOO_LARGE'
            ? tr(lang, 'حجم الملف كبير جداً (الحد الأقصى 5MB للصور / 35MB للفيديو).', 'Fichier trop volumineux.')
            : tr(lang, 'تعذر رفع الملف. تأكد من الصيغة وحاول مجدداً.', 'Échec de l’envoi du fichier.'),
      });
    } finally {
      setUploading(false);
    }
  };

  const toggleExpField = async (exp: TravelerExperience, field: 'published' | 'featured') => {
    try {
      await updateDoc(doc(db, 'travelerExperiences', exp.id), {
        [field]: !exp[field],
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `travelerExperiences/${exp.id}`);
    }
  };

  const handleDeleteExp = async (exp: TravelerExperience) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'travelerExperiences', exp.id));
      setFeedback({ type: 'success', msg: tr(lang, 'تم حذف التجربة.', 'Expérience supprimée.') });
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `travelerExperiences/${exp.id}`);
    }
  };

  const updateReview = async (
    rev: ServiceReview,
    changes: Partial<Pick<ServiceReview, 'status' | 'featured' | 'agencyReply'>>
  ) => {
    if (!profile) return;
    try {
      await updateDoc(doc(db, 'serviceReviews', rev.id), {
        ...changes,
        reviewedBy: profile.uid,
        updatedAt: serverTimestamp(),
      });
      setFeedback({
        type: 'success',
        msg: tr(lang, 'تم تحديث التقييم بنجاح.', 'Avis mis à jour.'),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `serviceReviews/${rev.id}`);
    }
  };

  const handleDeleteReview = async (rev: ServiceReview) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'serviceReviews', rev.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `serviceReviews/${rev.id}`);
    }
  };

  return (
    <div className="space-y-8">
      <LuxuryBanner
        image={TRAVEL_MEDIA.medina}
        kicker={tr(lang, 'الثقة والتوثيق الحقيقي', 'Preuves authentiques')}
        title={tr(lang, 'تجارب مسافرينا وآراء وتقييمات الزبائن', 'Expériences & Avis clients')}
        subtitle={tr(
          lang,
          'ارفع صور وفيديوهات الرحلات الحقيقية وراجع التقييمات قبل نشرها على الموقع العام.',
          'Publiez des photos/vidéos réelles et modérez les évaluations vérifiées.'
        )}
      />

      {feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.msg}
          onClose={() => setFeedback(null)}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('experiences')}
            className={`px-5 py-2.5 rounded-xl font-semibold text-sm transition-all cursor-pointer ${
              tab === 'experiences'
                ? 'bg-[#630A13] text-white'
                : 'bg-white border border-[#E2D6C8] text-[#482E31]'
            }`}
          >
            {tr(lang, `تجارب مسافرينا (${experiences.length})`, `Expériences (${experiences.length})`)}
          </button>
          <button
            type="button"
            onClick={() => setTab('reviews')}
            className={`px-5 py-2.5 rounded-xl font-semibold text-sm transition-all cursor-pointer ${
              tab === 'reviews'
                ? 'bg-[#630A13] text-white'
                : 'bg-white border border-[#E2D6C8] text-[#482E31]'
            }`}
          >
            {tr(
              lang,
              `آراء وتقييمات الزبائن (${pendingCount} جديد)`,
              `Avis clients (${pendingCount} en attente)`
            )}
          </button>
        </div>

        {tab === 'experiences' && (
          <Button onClick={() => setExpModal(true)}>
            <Plus className="w-4 h-4" />
            <span>{tr(lang, 'إضافة صورة أو فيديو', 'Ajouter média')}</span>
          </Button>
        )}
      </div>

      {tab === 'experiences' ? (
        experiences.length === 0 ? (
          <EmptyState
            icon={ImageIcon}
            title={tr(lang, 'معرض تجارب المسافرين فارغ حالياً', 'Galerie vide')}
            description={tr(
              lang,
              'ابدأ بإضافة صور وفيديوهات حقيقية من رحلات الزبائن لتظهر على الصفحة الرئيسية.',
              'Ajoutez des photos et courtes vidéos authentiques de vos voyages.'
            )}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {experiences.map((exp) => (
              <div key={exp.id} className="tv-card rounded-3xl overflow-hidden flex flex-col">
                <div className="aspect-[4/3] relative bg-[#1A0204]">
                  {exp.mediaType === 'video' ? (
                    <video
                      src={exp.mediaUrl}
                      poster={exp.coverUrl}
                      controls
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src={exp.mediaUrl}
                      alt={exp.destination}
                      className="w-full h-full object-cover"
                    />
                  )}
                  <span className="absolute top-3 start-3 px-2.5 py-1 rounded-lg bg-black/65 text-white text-xs inline-flex items-center gap-1">
                    {exp.mediaType === 'video' ? <Video className="w-3.5 h-3.5" /> : <ImageIcon className="w-3.5 h-3.5" />}
                    {exp.mediaType === 'video' ? 'فيديو' : 'صورة'}
                  </span>
                </div>
                <div className="p-5 flex-1 flex flex-col gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#8C111C]">
                      {exp.destination} · {exp.customerName}
                    </p>
                    <p className="text-sm text-[#3B2326] mt-1 line-clamp-2">{exp.captionAr}</p>
                  </div>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#EEE5DA]">
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => void toggleExpField(exp, 'published')}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#F6F0E8] hover:bg-[#EAE1D7] cursor-pointer inline-flex items-center gap-1"
                      >
                        {exp.published ? <Eye className="w-3.5 h-3.5 text-[#175B3A]" /> : <EyeOff className="w-3.5 h-3.5" />}
                        {exp.published ? tr(lang, 'منشور', 'Publié') : tr(lang, 'مخفي', 'Masqué')}
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleExpField(exp, 'featured')}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1 ${
                          exp.featured ? 'bg-[#FDF5E6] text-[#9A712C]' : 'bg-[#F6F0E8] text-[#6C5356]'
                        }`}
                      >
                        <Star className={`w-3.5 h-3.5 ${exp.featured ? 'fill-[#C89B45]' : ''}`} />
                        {tr(lang, 'مميز', 'Vedette')}
                      </button>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteExp(exp)}
                        className="p-1.5 rounded-lg text-[#8C111C] hover:bg-[#FDF2F2] cursor-pointer"
                        aria-label="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="space-y-6">
          {/* Real Rating Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="tv-card rounded-3xl p-5">
              <p className="text-xs text-[#6C5356]">{tr(lang, 'متوسط التقييم العام', 'Note moyenne globale')}</p>
              <p className="font-mono text-3xl font-bold text-[#630A13] mt-1">
                {avgOverall ? `${avgOverall} / 5` : '—'}
              </p>
            </div>
            <div className="tv-card rounded-3xl p-5">
              <p className="text-xs text-[#6C5356]">{tr(lang, 'التقييمات المنشورة', 'Avis publiés')}</p>
              <p className="font-mono text-3xl font-bold text-[#175B3A] mt-1">
                {approvedReviews.length}
              </p>
            </div>
            <div className="tv-card rounded-3xl p-5">
              <p className="text-xs text-[#6C5356]">{tr(lang, 'بانتظار المراجعة', 'En attente de validation')}</p>
              <p className="font-mono text-3xl font-bold text-[#9A712C] mt-1">
                {pendingCount}
              </p>
            </div>
          </div>

          {serviceAverages.length > 0 && (
            <div className="flex flex-wrap gap-3">
              {serviceAverages.map((sa) => (
                <div key={sa.svc} className="bg-white border border-[#E5DACD] rounded-2xl px-4 py-2 text-sm flex items-center gap-2">
                  <span className="font-semibold text-[#1C080A]">
                    {REQUEST_SERVICE_LABELS[sa.svc as ServiceRequestType]?.[lang] || sa.svc}
                  </span>
                  <span className="font-mono font-bold text-[#9A712C]">★ {sa.avg}</span>
                  <span className="text-xs text-[#6C5356]">({sa.count})</span>
                </div>
              ))}
            </div>
          )}

          {reviews.length === 0 ? (
            <EmptyState
              icon={Star}
              title={tr(lang, 'لا توجد تقييمات بعد', 'Aucun avis pour le moment')}
              description={tr(
                lang,
                'أنشئ رابط تقييم خاص من صفحة الطلبات أو الحجوزات المكتملة وأرسله للزبون عبر واتساب.',
                'Générez un lien d’évaluation unique depuis une demande ou réservation terminée.'
              )}
            />
          ) : (
            <div className="space-y-4">
              {reviews.map((rev) => (
                <div key={rev.id} className="tv-card rounded-3xl p-5 sm:p-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-lg text-[#1C080A]">{rev.customerName}</span>
                      <span className="font-mono text-sm text-[#9A712C] font-bold">
                        {'★'.repeat(rev.rating)}
                      </span>
                      <StatusText
                        label={
                          rev.status === 'approved'
                            ? tr(lang, 'منشور', 'Publié')
                            : rev.status === 'rejected'
                              ? tr(lang, 'مرفوض', 'Rejeté')
                              : tr(lang, 'جديد بانتظار المراجعة', 'En attente')
                        }
                        tone={
                          rev.status === 'approved'
                            ? 'success'
                            : rev.status === 'rejected'
                              ? 'danger'
                              : 'warning'
                        }
                      />
                    </div>
                    <span className="text-xs font-mono text-[#6C5356]">{rev.sourceRef}</span>
                  </div>

                  {rev.comment && <p className="text-[15px] text-[#3B2326]">{rev.comment}</p>}
                  {rev.photoUrl && (
                    <img
                      src={rev.photoUrl}
                      alt={rev.customerName}
                      className="w-40 h-28 object-cover rounded-xl"
                    />
                  )}
                  {rev.agencyReply && (
                    <p className="text-xs bg-[#F9F5F0] border border-[#E5DACD] rounded-xl p-3 text-[#4E3538]">
                      <strong>{tr(lang, 'رد الوكالة:', 'Réponse :')}</strong> {rev.agencyReply}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EEE5DA]">
                    {rev.status !== 'approved' && (
                      <Button size="sm" onClick={() => void updateReview(rev, { status: 'approved' })}>
                        <Check className="w-4 h-4" />
                        <span>{tr(lang, 'موافقة ونشر', 'Approuver')}</span>
                      </Button>
                    )}
                    {rev.status !== 'rejected' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void updateReview(rev, { status: 'rejected' })}
                      >
                        <X className="w-4 h-4" />
                        <span>{tr(lang, 'رفض / إخفاء', 'Rejeter')}</span>
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setReplyTarget(rev);
                        setReplyText(rev.agencyReply || '');
                      }}
                    >
                      {tr(lang, 'الرد على التقييم', 'Répondre')}
                    </Button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteReview(rev)}
                        className="p-2 rounded-lg text-[#8C111C] hover:bg-[#FDF2F2] cursor-pointer ms-auto"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Upload Experience Modal */}
      <Modal
        open={expModal}
        onClose={() => setExpModal(false)}
        title={tr(lang, 'إضافة تجربة مسافر جديدة', 'Ajouter une expérience')}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleUploadExperience} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={tr(lang, 'اسم الزبون (أو مختصر)', 'Nom affiché')} required>
              <input
                className={inputClass}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                required
              />
            </Field>
            <Field label={tr(lang, 'نوع الخدمة', 'Service')}>
              <select
                className={inputClass}
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value as ServiceRequestType)}
              >
                <option value="umrah">{tr(lang, 'العمرة', 'Omra')}</option>
                <option value="hajj">{tr(lang, 'الحج', 'Hajj')}</option>
                <option value="international">{tr(lang, 'رحلة دولية', 'International')}</option>
                <option value="domestic">{tr(lang, 'رحلة داخلية', 'National')}</option>
                <option value="hotels">{tr(lang, 'فنادق', 'Hôtels')}</option>
                <option value="flights">{tr(lang, 'طيران', 'Vols')}</option>
                <option value="visas">{tr(lang, 'تأشيرات', 'Visas')}</option>
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={tr(lang, 'الوجهة', 'Destination')} required>
              <input
                className={inputClass}
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder={tr(lang, 'مثال: مكة المكرمة / إسطنبول', 'Ex: La Mecque / Istanbul')}
                required
              />
            </Field>
            <Field label={tr(lang, 'نوع المحتوى', 'Type de média')}>
              <select
                className={inputClass}
                value={mediaType}
                onChange={(e) => setMediaType(e.target.value as 'image' | 'video')}
              >
                <option value="image">{tr(lang, 'صورة', 'Photo')}</option>
                <option value="video">{tr(lang, 'فيديو قصير', 'Courte vidéo')}</option>
              </select>
            </Field>
          </div>

          <Field label={tr(lang, 'التعليق بالعربية', 'Légende (AR)')} required>
            <textarea
              className={`${inputClass} min-h-[80px]`}
              value={captionAr}
              onChange={(e) => setCaptionAr(e.target.value)}
              required
            />
          </Field>

          <Field label={tr(lang, 'التعليق بالفرنسية (اختياري)', 'Légende (FR)')}>
            <textarea
              className={`${inputClass} min-h-[60px]`}
              value={captionFr}
              onChange={(e) => setCaptionFr(e.target.value)}
            />
          </Field>

          <Field label={mediaType === 'video' ? tr(lang, 'ملف الفيديو (MP4/WebM حتى 35MB)', 'Vidéo (max 35 Mo)') : tr(lang, 'ملف الصورة (حتى 5MB)', 'Image (max 5 Mo)')} required>
            <label className="flex items-center justify-center gap-2 p-4 rounded-xl border-2 border-dashed border-[#D8CABB] bg-[#F9F5F0] cursor-pointer text-sm">
              <Upload className="w-4 h-4 text-[#630A13]" />
              <span>{mediaFile ? mediaFile.name : tr(lang, 'اختر ملفاً للرفع الدائم', 'Choisir un fichier')}</span>
              <input
                type="file"
                accept={mediaType === 'video' ? 'video/mp4,video/webm,video/quicktime' : 'image/jpeg,image/png,image/webp'}
                className="hidden"
                onChange={(e) => setMediaFile(e.target.files?.[0] || null)}
              />
            </label>
          </Field>

          {mediaType === 'video' && (
            <Field label={tr(lang, 'صورة غلاف للفيديو (اختياري)', 'Miniature vidéo (optionnel)')}>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
              />
            </Field>
          )}

          <div className="grid grid-cols-3 gap-3 items-center">
            <Field label={tr(lang, 'الترتيب', 'Ordre')}>
              <input
                type="number"
                className={inputClass}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
              />
            </Field>
            <label className="inline-flex items-center gap-2 text-sm pt-6 cursor-pointer">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
              />
              {tr(lang, 'مميزة', 'En vedette')}
            </label>
            <label className="inline-flex items-center gap-2 text-sm pt-6 cursor-pointer">
              <input
                type="checkbox"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
              />
              {tr(lang, 'نشر مباشر', 'Publier')}
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-[#EAE1D7]">
            <Button type="button" variant="secondary" onClick={() => setExpModal(false)}>
              {tr(lang, 'إلغاء', 'Annuler')}
            </Button>
            <Button type="submit" disabled={uploading}>
              {uploading ? tr(lang, 'جارٍ الرفع...', 'Envoi...') : tr(lang, 'حفظ ونشر', 'Publier')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Review Reply Modal */}
      <Modal
        open={!!replyTarget}
        onClose={() => setReplyTarget(null)}
        title={tr(lang, 'الرد الرسمي على التقييم', 'Répondre à l’avis')}
        maxWidth="max-w-lg"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!replyTarget) return;
            await updateReview(replyTarget, { agencyReply: replyText.trim().slice(0, 1000) });
            setReplyTarget(null);
          }}
          className="space-y-4"
        >
          <textarea
            className={`${inputClass} min-h-[110px]`}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder={tr(lang, 'شكراً جزيلاً لثقتكم...', 'Merci beaucoup pour votre confiance...')}
          />
          <div className="flex justify-end gap-3">
            <Button type="button" variant="secondary" onClick={() => setReplyTarget(null)}>
              {tr(lang, 'إلغاء', 'Annuler')}
            </Button>
            <Button type="submit">{tr(lang, 'حفظ الرد', 'Enregistrer')}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
