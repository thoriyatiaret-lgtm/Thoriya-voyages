import React, { useMemo, useState } from 'react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  BedDouble,
  Calendar,
  Check,
  Copy,
  Eye,
  FileText,
  Globe2,
  Image as ImageIcon,
  Layers,
  ListOrdered,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  Upload,
  Users,
  Video,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { logActivity, OfferUploadError, uploadPublicOfferImage } from '../../lib/activity';
import { buildOfferUrl } from '../../lib/contact';
import {
  db,
  formatDzd,
  generateSafeId,
  handleFirestoreError,
  OperationType,
  todayIso,
} from '../../lib/firebase';
import {
  DEFAULT_SERVICE_CATEGORIES,
  OFFER_STATUS_LABELS,
  OFFER_TEMPLATES,
  tr,
  type OfferTemplate,
} from '../../lib/i18n';
import { TRAVEL_MEDIA } from '../../lib/media';
import {
  CINEMATIC_TEMPLATES,
  getOfferHeroImage,
  getOfferLowestPrice,
  getOfferTemplateDef,
  parseEmbedVideo,
  resolveOfferTemplateId,
} from '../../lib/offerTemplates';
import type {
  AgencySettings,
  Booking,
  OfferGalleryItem,
  OfferItineraryDay,
  OfferRoomOption,
  OfferStatus,
  OfferTemplateId,
  ServiceCategory,
  TravelOffer,
} from '../../types/models';
import { OfferCinematicPage } from '../OfferCinematicPage';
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

type EditorTab = 'basics' | 'media' | 'itinerary' | 'pricing' | 'terms';

function parseLines(text: string): string[] {
  return text
    .split('\n')
    .map((s) => s.trim().slice(0, 200))
    .filter(Boolean)
    .slice(0, 15);
}

function translateUploadError(err: unknown, lang: 'ar' | 'fr'): string {
  const isOfferErr = err instanceof OfferUploadError;
  const code = isOfferErr ? err.code : err instanceof Error ? err.message : '';
  const statusTag =
    isOfferErr && typeof err.status === 'number' ? ` (HTTP ${err.status})` : '';
  const cldTag =
    isOfferErr && typeof err.cloudinaryStatus === 'number'
      ? ` [Cloudinary ${err.cloudinaryStatus}]`
      : '';
  const safeDetail =
    isOfferErr && err.serverMessage ? ` — ${err.serverMessage.slice(0, 180)}` : '';

  if (code === 'UNSUPPORTED_FILE_TYPE') {
    return tr(
      lang,
      `صيغة الملف غير مدعومة. يرجى رفع صورة JPG أو PNG أو WEBP.${safeDetail}`,
      `Format de fichier non pris en charge. Utilisez JPG, PNG ou WEBP.${safeDetail}`
    );
  }
  if (code === 'FILE_TOO_LARGE') {
    return tr(
      lang,
      'حجم الصورة يتجاوز الحد المسموح به (5 ميغابايت).',
      'La taille de l’image dépasse la limite autorisée (5 Mo).'
    );
  }
  if (code === 'MISSING_FILE') {
    return tr(
      lang,
      `لم يصل ملف الصورة إلى الخادم${statusTag}. يرجى إعادة اختيار الصورة.`,
      `Aucun fichier image reçu par le serveur${statusTag}.`
    );
  }
  if (code === 'INVALID_UPLOAD') {
    return tr(
      lang,
      `طلب رفع غير صالح${statusTag}${safeDetail}`,
      `Requête de téléversement invalide${statusTag}${safeDetail}`
    );
  }
  if (code === 'NON_JSON_RESPONSE') {
    return tr(
      lang,
      `الخادم أرجع استجابة غير متوقعة وليست JSON${statusTag}${safeDetail}`,
      `Réponse serveur inattendue (non-JSON)${statusTag}${safeDetail}`
    );
  }
  if (code === 'INVALID_UPLOAD_RESPONSE') {
    return tr(
      lang,
      `تم الرد من الخادم دون رابط صورة صالح${statusTag}.`,
      `Réponse serveur sans URL d’image valide${statusTag}.`
    );
  }
  if (code === 'NETWORK_ERROR') {
    return tr(
      lang,
      `تعذر الاتصال بالخادم لرفع الصورة${safeDetail}`,
      `Erreur réseau lors du téléversement${safeDetail}`
    );
  }
  if (code === 'CLOUDINARY_NOT_CONFIGURED') {
    return tr(
      lang,
      'خدمة رفع الصور (Cloudinary) غير مهيأة على الخادم بعد.',
      'Le service de téléversement (Cloudinary) n’est pas encore configuré sur le serveur.'
    );
  }
  if (code === 'AUTH_REQUIRED' || code === 'INVALID_TOKEN') {
    return tr(
      lang,
      `انتهت الجلسة أو الرمز غير صالح${statusTag}. يرجى إعادة تسجيل الدخول بحساب الإدارة أو الموظف.`,
      `Session expirée ou jeton invalide${statusTag}. Veuillez vous reconnecter.`
    );
  }
  if (code === 'EMAIL_NOT_VERIFIED') {
    return tr(
      lang,
      `بريد الحساب غير موثق${statusTag}. يرجى استخدام حساب Google موثق.`,
      `Adresse e-mail non vérifiée${statusTag}.`
    );
  }
  if (code === 'STAFF_ONLY') {
    return tr(
      lang,
      `فقط حسابات الإدارة والموظفين المعتمدين يمكنهم رفع صور العروض${statusTag}.`,
      `Seuls les administrateurs et employés autorisés peuvent importer des images${statusTag}.`
    );
  }
  if (code === 'RATE_LIMITED') {
    return tr(
      lang,
      `تم تجاوز عدد الرفعات المسموح مؤقتاً${statusTag}. يرجى الانتظار قليلاً.`,
      `Limite temporaire atteinte${statusTag}. Veuillez patienter un instant.`
    );
  }
  if (code === 'AUTH_VERIFICATION_UNAVAILABLE' || code === 'AUTH_NOT_CONFIGURED') {
    return tr(
      lang,
      `تعذر التحقق من الصلاحيات على الخادم حالياً${statusTag}.`,
      `Impossible de vérifier les autorisations actuellement${statusTag}.`
    );
  }
  if (code === 'UPLOAD_FAILED') {
    return tr(
      lang,
      `فشل رفع الصورة عبر Cloudinary${statusTag}${cldTag}${safeDetail}`,
      `Échec du téléversement Cloudinary${statusTag}${cldTag}${safeDetail}`
    );
  }
  return err instanceof Error && err.message
    ? `${err.message}${statusTag}${safeDetail}`
    : tr(lang, 'تعذر رفع الصور.', 'Échec du téléversement.');
}

export function OffersView({
  offers,
  categories,
  bookings = [],
  agencySettings = null,
}: {
  offers: TravelOffer[];
  categories: ServiceCategory[];
  bookings?: Booking[];
  agencySettings?: AgencySettings | null;
}) {
  const { lang, profile } = useAuth();
  const [filterStatus, setFilterStatus] = useState<'all' | OfferStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editorTab, setEditorTab] = useState<EditorTab>('basics');
  const [editing, setEditing] = useState<TravelOffer | null>(null);
  const [saving, setSaving] = useState(false);
  const [previewOffer, setPreviewOffer] = useState<TravelOffer | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [modalFeedback, setModalFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  // Basics & template
  const [templateId, setTemplateId] = useState<OfferTemplateId>('umrah_cinematic');
  const [titleAr, setTitleAr] = useState('');
  const [titleFr, setTitleFr] = useState('');
  const [subtitleAr, setSubtitleAr] = useState('');
  const [subtitleFr, setSubtitleFr] = useState('');
  const [categoryId, setCategoryId] = useState('umrah_hajj');
  const [destinationAr, setDestinationAr] = useState('');
  const [destinationFr, setDestinationFr] = useState('');
  const [departureDate, setDepartureDate] = useState(todayIso());
  const [returnDate, setReturnDate] = useState(todayIso());
  const [durationLabelAr, setDurationLabelAr] = useState('');
  const [durationLabelFr, setDurationLabelFr] = useState('');
  const [hotelNameAr, setHotelNameAr] = useState('');
  const [hotelNameFr, setHotelNameFr] = useState('');
  const [priceDzd, setPriceDzd] = useState('');
  const [totalSeats, setTotalSeats] = useState('30');
  const [availableSeats, setAvailableSeats] = useState('30');
  const [registeredCount, setRegisteredCount] = useState('0');
  const [roomTypesText, setRoomTypesText] = useState('ثنائية / Double, ثلاثية / Triple');
  const [descriptionAr, setDescriptionAr] = useState('');
  const [descriptionFr, setDescriptionFr] = useState('');
  const [featured, setFeatured] = useState(false);
  const [status, setStatus] = useState<OfferStatus>('draft');

  // Media
  const [heroImageUrl, setHeroImageUrl] = useState('');
  const [gallery, setGallery] = useState<OfferGalleryItem[]>([]);
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [uploadingImages, setUploadingImages] = useState(false);

  // Structured Itinerary & Legacy prose
  const [itinerary, setItinerary] = useState<OfferItineraryDay[]>([]);
  const [programDetailsAr, setProgramDetailsAr] = useState('');
  const [programDetailsFr, setProgramDetailsFr] = useState('');

  // Structured Room Options
  const [roomOptions, setRoomOptions] = useState<OfferRoomOption[]>([]);

  // Inclusions / Exclusions / Terms
  const [inclusionsArText, setInclusionsArText] = useState('');
  const [inclusionsFrText, setInclusionsFrText] = useState('');
  const [exclusionsArText, setExclusionsArText] = useState('');
  const [exclusionsFrText, setExclusionsFrText] = useState('');
  const [requiredDocsAr, setRequiredDocsAr] = useState('');
  const [requiredDocsFr, setRequiredDocsFr] = useState('');
  const [bookingTermsAr, setBookingTermsAr] = useState('');
  const [bookingTermsFr, setBookingTermsFr] = useState('');

  const availableCategories = useMemo(() => {
    if (categories.length > 0) return categories;
    return DEFAULT_SERVICE_CATEGORIES.map((c) => ({ ...c, active: true, createdBy: 'system' }));
  }, [categories]);

  // Real active booked traveler counts computed from Firestore bookings collection
  const bookedCountsByOffer = useMemo(() => {
    const map: Record<string, number> = {};
    for (const b of bookings) {
      if (!b.offerId || b.offerId === 'custom' || b.status === 'cancelled') continue;
      map[b.offerId] = (map[b.offerId] || 0) + Math.max(0, Number(b.travelerCount) || 1);
    }
    return map;
  }, [bookings]);

  const filtered = useMemo(() => {
    if (filterStatus === 'all') return offers;
    return offers.filter((o) => o.status === filterStatus);
  }, [offers, filterStatus]);

  const videoStatus = useMemo(() => parseEmbedVideo(videoUrl), [videoUrl]);

  const resetForm = () => {
    setEditorTab('basics');
    setTemplateId('umrah_cinematic');
    setTitleAr('');
    setTitleFr('');
    setSubtitleAr('');
    setSubtitleFr('');
    setCategoryId(availableCategories[0]?.id || 'umrah_hajj');
    setDestinationAr('');
    setDestinationFr('');
    setDepartureDate(todayIso());
    setReturnDate(todayIso());
    setDurationLabelAr('');
    setDurationLabelFr('');
    setHotelNameAr('');
    setHotelNameFr('');
    setPriceDzd('');
    setTotalSeats('30');
    setAvailableSeats('30');
    setRegisteredCount('0');
    setRoomTypesText('ثنائية / Double, ثلاثية / Triple, رباعية / Quadruple');
    setDescriptionAr('');
    setDescriptionFr('');
    setFeatured(false);
    setStatus('draft');
    setHeroImageUrl('');
    setGallery([]);
    setNewGalleryUrl('');
    setVideoUrl('');
    setItinerary([]);
    setProgramDetailsAr('');
    setProgramDetailsFr('');
    setRoomOptions([]);
    setInclusionsArText('');
    setInclusionsFrText('');
    setExclusionsArText('');
    setExclusionsFrText('');
    setRequiredDocsAr('');
    setRequiredDocsFr('');
    setBookingTermsAr('');
    setBookingTermsFr('');
  };

  const openCreate = () => {
    setEditing(null);
    setModalFeedback(null);
    resetForm();
    setModalOpen(true);
  };

  const applyTemplate = (tpl: OfferTemplate) => {
    setEditing(null);
    setModalFeedback(null);
    resetForm();
    setTemplateId(resolveOfferTemplateId({ templateId: tpl.templateId, categoryId: tpl.categoryId }));
    setTitleAr(tpl.nameAr.replace(/^قالب\s+/, ''));
    setTitleFr(tpl.nameFr.replace(/^Modèle\s+/i, ''));
    setCategoryId(tpl.categoryId);
    setDestinationAr(tpl.destinationAr);
    setDestinationFr(tpl.destinationFr);
    const start = new Date();
    start.setDate(start.getDate() + 30);
    const end = new Date(start);
    end.setDate(end.getDate() + tpl.defaultDurationDays);
    setDepartureDate(start.toISOString().slice(0, 10));
    setReturnDate(end.toISOString().slice(0, 10));
    setDurationLabelAr(`${tpl.defaultDurationDays} أيام`);
    setDurationLabelFr(`${tpl.defaultDurationDays} jours`);
    setTotalSeats(String(tpl.defaultSeats));
    setAvailableSeats(String(tpl.defaultSeats));
    setRoomTypesText(tpl.roomTypes.join(', '));
    setRoomOptions(
      tpl.roomTypes.map((label) => ({
        nameAr: label.split('/')[0]?.trim() || label,
        nameFr: label.split('/')[1]?.trim() || label,
        priceDzd: 0,
        noteAr: '',
        noteFr: '',
        beds: '',
      }))
    );
    setDescriptionAr(tpl.descriptionAr);
    setDescriptionFr(tpl.descriptionFr);
    setInclusionsArText(tpl.inclusionsAr.join('\n'));
    setInclusionsFrText(tpl.inclusionsFr.join('\n'));
    setExclusionsArText(tpl.exclusionsAr.join('\n'));
    setExclusionsFrText(tpl.exclusionsFr.join('\n'));
    setRequiredDocsAr(tpl.requiredDocsAr);
    setRequiredDocsFr(tpl.requiredDocsFr);
    setBookingTermsAr(tpl.bookingTermsAr);
    setBookingTermsFr(tpl.bookingTermsFr);
    setModalOpen(true);
  };

  const openEdit = (offer: TravelOffer) => {
    setEditing(offer);
    setModalFeedback(null);
    setEditorTab('basics');
    setTemplateId(resolveOfferTemplateId(offer));
    setTitleAr(offer.titleAr);
    setTitleFr(offer.titleFr);
    setSubtitleAr(offer.subtitleAr || '');
    setSubtitleFr(offer.subtitleFr || '');
    setCategoryId(offer.categoryId);
    setDestinationAr(offer.destinationAr);
    setDestinationFr(offer.destinationFr);
    setDepartureDate(offer.departureDate);
    setReturnDate(offer.returnDate);
    setDurationLabelAr(offer.durationLabelAr || '');
    setDurationLabelFr(offer.durationLabelFr || '');
    setHotelNameAr(offer.hotelNameAr || '');
    setHotelNameFr(offer.hotelNameFr || '');
    setPriceDzd(String(offer.priceDzd));
    setTotalSeats(String(offer.totalSeats));
    setAvailableSeats(String(offer.availableSeats));
    setRegisteredCount(
      String(
        typeof offer.registeredCount === 'number'
          ? offer.registeredCount
          : bookedCountsByOffer[offer.id] || 0
      )
    );
    setRoomTypesText((offer.roomTypes || []).join(', '));
    setRoomOptions(Array.isArray(offer.roomOptions) ? offer.roomOptions.map((r) => ({ ...r })) : []);
    setDescriptionAr(offer.descriptionAr || '');
    setDescriptionFr(offer.descriptionFr || '');
    setFeatured(Boolean(offer.featured));
    setStatus(offer.status);

    const existingGallery = Array.isArray(offer.gallery)
      ? offer.gallery.filter((g) => g?.url?.trim()).map((g) => ({ ...g }))
      : [];
    const initialHero = offer.heroImageUrl?.trim() || offer.imageUrl?.trim() || existingGallery[0]?.url || '';
    if (existingGallery.length === 0 && initialHero) {
      existingGallery.push({ url: initialHero, captionAr: '', captionFr: '' });
    }
    setHeroImageUrl(initialHero);
    setGallery(existingGallery);
    setNewGalleryUrl('');
    setVideoUrl(offer.videoUrl || '');
    setItinerary(Array.isArray(offer.itinerary) ? offer.itinerary.map((d) => ({ ...d })) : []);
    setProgramDetailsAr(offer.programDetailsAr || '');
    setProgramDetailsFr(offer.programDetailsFr || '');
    setInclusionsArText((offer.inclusionsAr || []).join('\n'));
    setInclusionsFrText((offer.inclusionsFr || []).join('\n'));
    setExclusionsArText((offer.exclusionsAr || []).join('\n'));
    setExclusionsFrText((offer.exclusionsFr || []).join('\n'));
    setRequiredDocsAr(offer.requiredDocsAr || '');
    setRequiredDocsFr(offer.requiredDocsFr || '');
    setBookingTermsAr(offer.bookingTermsAr || '');
    setBookingTermsFr(offer.bookingTermsFr || '');
    setModalOpen(true);
  };

  // Dedicated cover image upload handler (Cloudinary via Express backend)
  const handleUploadCoverFile = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setUploadingImages(true);
    setModalFeedback(null);
    try {
      const uploaded = await uploadPublicOfferImage(file, { purpose: 'cover' });
      setHeroImageUrl(uploaded.fileUrl);
      setGallery((prev) => {
        if (prev.some((g) => g.url === uploaded.fileUrl)) return prev;
        return [{ url: uploaded.fileUrl, captionAr: '', captionFr: '' }, ...prev].slice(0, 12);
      });
      setModalFeedback({
        type: 'success',
        msg: tr(
          lang,
          'تم رفع صورة الغلاف الرئيسية بنجاح.',
          'Image de couverture importée avec succès.'
        ),
      });
    } catch (err) {
      setModalFeedback({
        type: 'error',
        msg: translateUploadError(err, lang),
      });
    } finally {
      setUploadingImages(false);
    }
  };

  // Multi-image upload handler (Cloudinary via Express backend)
  const handleUploadGalleryFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = Math.max(0, 12 - gallery.length);
    if (remaining === 0) {
      setModalFeedback({
        type: 'error',
        msg: tr(lang, 'الحد الأقصى هو 12 صورة لكل عرض.', 'Maximum 12 photos par offre.'),
      });
      return;
    }

    const batch = Array.from(files).slice(0, remaining);
    setUploadingImages(true);
    setModalFeedback(null);
    const added: OfferGalleryItem[] = [];
    try {
      for (const file of batch) {
        const uploaded = await uploadPublicOfferImage(file, { purpose: 'gallery' });
        added.push({ url: uploaded.fileUrl, captionAr: '', captionFr: '' });
      }
      setGallery((prev) => {
        const next = [...prev, ...added].slice(0, 12);
        return next;
      });
      if (!heroImageUrl && added[0]) {
        setHeroImageUrl(added[0].url);
      }
      setModalFeedback({
        type: 'success',
        msg: tr(
          lang,
          `تم رفع ${added.length} صورة بنجاح. يمكنك ترتيبها أو اختيار صورة الغلاف.`,
          `${added.length} image(s) importée(s).`
        ),
      });
    } catch (err) {
      setModalFeedback({
        type: 'error',
        msg: translateUploadError(err, lang),
      });
    } finally {
      setUploadingImages(false);
    }
  };

  const addGalleryUrl = () => {
    const clean = newGalleryUrl.trim();
    if (!clean) return;
    if (gallery.length >= 12) {
      setModalFeedback({
        type: 'error',
        msg: tr(lang, 'الحد الأقصى هو 12 صورة لكل عرض.', 'Maximum 12 photos par offre.'),
      });
      return;
    }
    if (!/^https?:\/\//i.test(clean) && !clean.startsWith('/')) {
      setModalFeedback({
        type: 'error',
        msg: tr(lang, 'أدخل رابط صورة صحيح يبدأ بـ https://', 'Veuillez saisir une URL valide (https://).'),
      });
      return;
    }
    if (!gallery.some((g) => g.url === clean)) {
      setGallery((prev) => [...prev, { url: clean, captionAr: '', captionFr: '' }]);
    }
    if (!heroImageUrl) setHeroImageUrl(clean);
    setModalFeedback(null);
    setNewGalleryUrl('');
  };

  const moveGalleryItem = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= gallery.length) return;
    setGallery((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const removeGalleryItem = (index: number) => {
    const removed = gallery[index];
    setGallery((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (removed && heroImageUrl === removed.url) {
        setHeroImageUrl(next[0]?.url || '');
      }
      return next;
    });
  };

  // Room options builder
  const addRoomOption = () => {
    if (roomOptions.length >= 10) return;
    setRoomOptions((prev) => [
      ...prev,
      { nameAr: '', nameFr: '', priceDzd: Number(priceDzd) || 0, noteAr: '', noteFr: '', beds: '' },
    ]);
  };

  const updateRoomOption = (idx: number, patch: Partial<OfferRoomOption>) => {
    setRoomOptions((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const removeRoomOption = (idx: number) => {
    setRoomOptions((prev) => prev.filter((_, i) => i !== idx));
  };

  // Itinerary builder
  const addItineraryDay = () => {
    if (itinerary.length >= 30) return;
    const nextDay = itinerary.length > 0 ? Math.max(...itinerary.map((d) => d.day || 0)) + 1 : 1;
    setItinerary((prev) => [
      ...prev,
      { day: nextDay, titleAr: '', titleFr: '', descriptionAr: '', descriptionFr: '', imageUrl: '' },
    ]);
  };

  const updateItineraryDay = (idx: number, patch: Partial<OfferItineraryDay>) => {
    setItinerary((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const moveItineraryDay = (idx: number, delta: -1 | 1) => {
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= itinerary.length) return;
    setItinerary((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy.map((d, i) => ({ ...d, day: i + 1 }));
    });
  };

  const removeItineraryDay = (idx: number) => {
    setItinerary((prev) => prev.filter((_, i) => i !== idx).map((d, i) => ({ ...d, day: i + 1 })));
  };

  // Build normalized TravelOffer payload (used for both Save and live Preview!)
  const buildDraftOfferObject = (idOverride?: string): TravelOffer => {
    const safeCategoryId = (categoryId || availableCategories[0]?.id || 'umrah_hajj').trim().slice(0, 80);
    const cat = availableCategories.find((c) => c.id === safeCategoryId);
    const rawTotal = Number(totalSeats);
    const parsedTotal = Math.min(5000, Math.max(1, Number.isFinite(rawTotal) ? rawTotal : 1));
    const rawAvailable = Number(availableSeats);
    const parsedAvailable = Math.min(
      parsedTotal,
      Math.max(0, Number.isFinite(rawAvailable) ? rawAvailable : 0)
    );
    const rawRegistered = Number(registeredCount);
    const parsedRegistered = Math.min(
      5000,
      Math.max(0, Number.isFinite(rawRegistered) ? rawRegistered : 0)
    );

    const cleanRoomOptions: OfferRoomOption[] = roomOptions
      .filter((r) => r.nameAr.trim())
      .slice(0, 10)
      .map((r) => {
        const rp = Number(r.priceDzd);
        return {
          nameAr: r.nameAr.trim().slice(0, 120),
          nameFr: (r.nameFr || '').trim().slice(0, 120),
          priceDzd: Math.min(100000000, Math.max(0, Number.isFinite(rp) ? rp : 0)),
          noteAr: (r.noteAr || '').trim().slice(0, 240),
          noteFr: (r.noteFr || '').trim().slice(0, 240),
          beds: (r.beds || '').trim().slice(0, 60),
        };
      });

    const legacyRooms = roomTypesText
      .split(',')
      .map((s) => s.trim().slice(0, 200))
      .filter(Boolean)
      .slice(0, 8);
    const resolvedRoomTypes =
      legacyRooms.length > 0
        ? legacyRooms
        : cleanRoomOptions.length > 0
          ? cleanRoomOptions.map((r) => r.nameAr.slice(0, 200)).slice(0, 8)
          : ['Double'];

    const optionMinPrice = cleanRoomOptions
      .map((r) => r.priceDzd)
      .filter((n) => n > 0);
    const rawBasePrice = Number(priceDzd);
    const resolvedBasePrice =
      Number.isFinite(rawBasePrice) && rawBasePrice > 0
        ? rawBasePrice
        : optionMinPrice.length > 0
          ? Math.min(...optionMinPrice)
          : 0;

    const cleanGallery: OfferGalleryItem[] = gallery
      .filter((g) => g.url.trim())
      .slice(0, 12)
      .map((g) => ({
        url: g.url.trim().slice(0, 1000),
        captionAr: (g.captionAr || '').trim().slice(0, 180),
        captionFr: (g.captionFr || '').trim().slice(0, 180),
      }));

    const resolvedHero = (heroImageUrl.trim() || cleanGallery[0]?.url || '').slice(0, 1000);

    const cleanItinerary: OfferItineraryDay[] = itinerary
      .filter((d) => d.titleAr.trim() || d.descriptionAr.trim())
      .slice(0, 30)
      .map((d, idx) => {
        const dayNum = Number(d.day);
        return {
          day: Math.min(60, Math.max(1, Number.isFinite(dayNum) && dayNum >= 1 ? dayNum : idx + 1)),
          titleAr: (d.titleAr || `اليوم ${idx + 1}`).trim().slice(0, 180),
          titleFr: (d.titleFr || '').trim().slice(0, 180),
          descriptionAr: (d.descriptionAr || '').trim().slice(0, 1200),
          descriptionFr: (d.descriptionFr || '').trim().slice(0, 1200),
          imageUrl: (d.imageUrl || '').trim().slice(0, 1000),
        };
      });

    const safeDeparture = (departureDate.trim() || todayIso()).slice(0, 20);
    const safeReturn = (returnDate.trim() || safeDeparture).slice(0, 20);

    return {
      id: idOverride || editing?.id || 'preview_draft',
      titleAr: titleAr.trim().slice(0, 160),
      titleFr: (titleFr.trim() || titleAr.trim()).slice(0, 160),
      subtitleAr: subtitleAr.trim().slice(0, 240),
      subtitleFr: subtitleFr.trim().slice(0, 240),
      categoryId: safeCategoryId,
      categoryLabelAr: (cat?.nameAr || '').slice(0, 120),
      categoryLabelFr: (cat?.nameFr || '').slice(0, 120),
      destinationAr: destinationAr.trim().slice(0, 140),
      destinationFr: (destinationFr.trim() || destinationAr.trim()).slice(0, 140),
      departureDate: safeDeparture,
      returnDate: safeReturn,
      durationLabelAr: durationLabelAr.trim().slice(0, 80),
      durationLabelFr: durationLabelFr.trim().slice(0, 80),
      hotelNameAr: hotelNameAr.trim().slice(0, 160),
      hotelNameFr: hotelNameFr.trim().slice(0, 160),
      priceDzd: Math.min(100000000, Math.max(0, Number.isFinite(resolvedBasePrice) ? resolvedBasePrice : 0)),
      totalSeats: parsedTotal,
      availableSeats: parsedAvailable,
      registeredCount: parsedRegistered,
      roomTypes: resolvedRoomTypes,
      roomOptions: cleanRoomOptions,
      descriptionAr: descriptionAr.trim().slice(0, 2000),
      descriptionFr: descriptionFr.trim().slice(0, 2000),
      inclusionsAr: parseLines(inclusionsArText),
      inclusionsFr: parseLines(inclusionsFrText),
      exclusionsAr: parseLines(exclusionsArText),
      exclusionsFr: parseLines(exclusionsFrText),
      programDetailsAr: programDetailsAr.trim().slice(0, 3000),
      programDetailsFr: programDetailsFr.trim().slice(0, 3000),
      itinerary: cleanItinerary,
      requiredDocsAr: requiredDocsAr.trim().slice(0, 1000),
      requiredDocsFr: requiredDocsFr.trim().slice(0, 1000),
      bookingTermsAr: bookingTermsAr.trim().slice(0, 1000),
      bookingTermsFr: bookingTermsFr.trim().slice(0, 1000),
      heroImageUrl: resolvedHero,
      imageUrl: resolvedHero,
      gallery: cleanGallery,
      videoUrl: videoUrl.trim().slice(0, 1000),
      templateId,
      featured,
      status,
      createdBy: editing?.createdBy || profile?.uid || '',
      updatedBy: profile?.uid || '',
    };
  };

  const handleSave = async (e: React.FormEvent, overrideStatus?: OfferStatus) => {
    e.preventDefault();
    if (!profile) return;
    if (!titleAr.trim() || !destinationAr.trim()) {
      setEditorTab('basics');
      setModalFeedback({
        type: 'error',
        msg: tr(lang, 'يرجى إدخال عنوان العرض والوجهة على الأقل.', 'Veuillez saisir le titre et la destination.'),
      });
      return;
    }
    if (!departureDate.trim() || !returnDate.trim()) {
      setEditorTab('basics');
      setModalFeedback({
        type: 'error',
        msg: tr(lang, 'يرجى تحديد تاريخي الذهاب والعودة.', 'Veuillez saisir les dates de départ et de retour.'),
      });
      return;
    }

    const nextStatus = overrideStatus || status;
    setSaving(true);
    setModalFeedback(null);
    setFeedback(null);

    const built = buildDraftOfferObject();
    const { id: _ignoredId, createdBy: _cb, updatedBy: _ub, ...fields } = built;
    const payload = {
      ...fields,
      status: nextStatus,
      updatedBy: profile.uid,
      updatedAt: serverTimestamp(),
    };
    const isEditing = Boolean(editing);
    const targetId = editing ? editing.id : generateSafeId('off');
    const targetPath = `offers/${targetId}`;
    const opType = isEditing ? OperationType.UPDATE : OperationType.CREATE;

    // On create, omit empty optional strings/lists so rules short-circuit immediately and write units stay lean
    const OPTIONAL_OMIT_IF_EMPTY = new Set([
      'subtitleAr',
      'subtitleFr',
      'categoryLabelAr',
      'categoryLabelFr',
      'durationLabelAr',
      'durationLabelFr',
      'hotelNameAr',
      'hotelNameFr',
      'descriptionAr',
      'descriptionFr',
      'inclusionsAr',
      'inclusionsFr',
      'exclusionsAr',
      'exclusionsFr',
      'programDetailsAr',
      'programDetailsFr',
      'itinerary',
      'requiredDocsAr',
      'requiredDocsFr',
      'bookingTermsAr',
      'bookingTermsFr',
      'heroImageUrl',
      'imageUrl',
      'gallery',
      'videoUrl',
    ]);
    const createDoc: Record<string, unknown> = {
      id: targetId,
      createdBy: profile.uid,
      createdAt: serverTimestamp(),
    };
    if (!isEditing) {
      for (const [k, v] of Object.entries(payload)) {
        if (OPTIONAL_OMIT_IF_EMPTY.has(k)) {
          if (typeof v === 'string' && v.length === 0) continue;
          if (Array.isArray(v) && v.length === 0) continue;
        }
        createDoc[k] = v;
      }
    }

    try {
      if (editing) {
        await updateDoc(doc(db, 'offers', targetId), payload);
      } else {
        await setDoc(doc(db, 'offers', targetId), createDoc);
      }
    } catch (err) {
      const writtenKeys = Object.keys(isEditing ? payload : createDoc);
      const requiredKeys = [
        'id',
        'titleAr',
        'titleFr',
        'categoryId',
        'destinationAr',
        'destinationFr',
        'departureDate',
        'returnDate',
        'priceDzd',
        'totalSeats',
        'availableSeats',
        'roomTypes',
        'status',
        'createdBy',
        'updatedBy',
        'createdAt',
        'updatedAt',
      ];
      const allowedKeys = new Set([
        'id',
        'titleAr',
        'titleFr',
        'subtitleAr',
        'subtitleFr',
        'categoryId',
        'categoryLabelAr',
        'categoryLabelFr',
        'destinationAr',
        'destinationFr',
        'departureDate',
        'returnDate',
        'durationLabelAr',
        'durationLabelFr',
        'hotelNameAr',
        'hotelNameFr',
        'priceDzd',
        'totalSeats',
        'availableSeats',
        'registeredCount',
        'roomTypes',
        'roomOptions',
        'descriptionAr',
        'descriptionFr',
        'inclusionsAr',
        'inclusionsFr',
        'exclusionsAr',
        'exclusionsFr',
        'programDetailsAr',
        'programDetailsFr',
        'itinerary',
        'requiredDocsAr',
        'requiredDocsFr',
        'bookingTermsAr',
        'bookingTermsFr',
        'heroImageUrl',
        'imageUrl',
        'gallery',
        'videoUrl',
        'templateId',
        'featured',
        'status',
        'createdBy',
        'updatedBy',
        'createdAt',
        'updatedAt',
      ]);
      const opt0 = (payload.roomOptions || [])[0];
      const gal0 = (payload.gallery || [])[0];
      const it0 = (payload.itinerary || [])[0];
      console.error(
        'Offer write failed diagnostics:',
        JSON.stringify({
          opType,
          targetPath,
          uid: profile.uid,
          role: profile.role,
          status: nextStatus,
          categoryId: payload.categoryId,
          idValid: /^[a-zA-Z0-9_-]{1,128}$/.test(targetId),
          titleArLen: payload.titleAr.length,
          titleFrLen: payload.titleFr.length,
          destArLen: payload.destinationAr.length,
          destFrLen: payload.destinationFr.length,
          departureDate: payload.departureDate,
          returnDate: payload.returnDate,
          priceDzd: payload.priceDzd,
          totalSeats: payload.totalSeats,
          availableSeats: payload.availableSeats,
          registeredCount: payload.registeredCount,
          roomTypesCount: payload.roomTypes.length,
          roomOptionsCount: (payload.roomOptions || []).length,
          galleryCount: (payload.gallery || []).length,
          itineraryCount: (payload.itinerary || []).length,
          heroLen: (payload.heroImageUrl || '').length,
          videoLen: (payload.videoUrl || '').length,
          fieldCount: writtenKeys.length,
          missingReq: isEditing ? [] : requiredKeys.filter((k) => !writtenKeys.includes(k)),
          extraKeys: writtenKeys.filter((k) => !allowedKeys.has(k)),
          roomOpt0Ok:
            !opt0 ||
            (typeof opt0.nameAr === 'string' &&
              opt0.nameAr.length <= 120 &&
              typeof opt0.priceDzd === 'number' &&
              opt0.priceDzd >= 0 &&
              opt0.priceDzd <= 100000000),
          gallery0Ok:
            !gal0 || (typeof gal0.url === 'string' && gal0.url.length >= 1 && gal0.url.length <= 1000),
          itinerary0Ok:
            !it0 ||
            (typeof it0.day === 'number' &&
              it0.day >= 1 &&
              it0.day <= 60 &&
              typeof it0.titleAr === 'string' &&
              it0.titleAr.length <= 180),
          editingHasCreatedBy: editing ? Boolean(editing.createdBy) : null,
          editingHasCreatedAt: editing ? Boolean(editing.createdAt) : null,
        })
      );
      setModalFeedback({
        type: 'error',
        msg: tr(
          lang,
          `تعذر حفظ العرض (${isEditing ? 'تحديث' : 'إنشاء'} ${targetPath}): ${err instanceof Error ? err.message : String(err)}`,
          `Impossible d’enregistrer l’offre (${opType} ${targetPath}) : ${err instanceof Error ? err.message : String(err)}`
        ),
      });
      setSaving(false);
      handleFirestoreError(err, opType, targetPath);
    }

    // Log audit entry separately so an activityLogs failure never hides a saved offer or misreports path "offers"
    try {
      await logActivity(
        profile,
        isEditing ? 'update_offer' : 'create_offer',
        'offers',
        targetId,
        isEditing ? `تحديث العرض: ${payload.titleAr}` : `إنشاء عرض جديد: ${payload.titleAr}`,
        isEditing ? `Offre mise à jour : ${payload.titleFr}` : `Nouvelle offre créée : ${payload.titleFr}`
      );
    } catch (logErr) {
      console.warn('Offer saved, but activity log write failed:', logErr instanceof Error ? logErr.message : String(logErr));
    } finally {
      setSaving(false);
    }

    setModalFeedback(null);
    setModalOpen(false);
    setFeedback({
      type: 'success',
      msg:
        nextStatus === 'published'
          ? tr(
              lang,
              'تم نشر العرض وصفحته السينمائية المستقلة مباشرة على الموقع العام.',
              'Offre et sa page cinématique publiées sur le site public.'
            )
          : tr(lang, 'تم حفظ العرض كمسودة بنجاح.', 'Offre enregistrée en brouillon.'),
    });
  };

  const quickStatus = async (offer: TravelOffer, next: OfferStatus) => {
    if (!profile) return;
    try {
      await updateDoc(doc(db, 'offers', offer.id), {
        status: next,
        updatedBy: profile.uid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        msg: tr(
          lang,
          `تعذر تحديث حالة العرض (${offer.id}): ${err instanceof Error ? err.message : String(err)}`,
          `Impossible de mettre à jour le statut (${offer.id}) : ${err instanceof Error ? err.message : String(err)}`
        ),
      });
      handleFirestoreError(err, OperationType.UPDATE, `offers/${offer.id}`);
    }
    try {
      await logActivity(
        profile,
        `offer_${next}`,
        'offers',
        offer.id,
        `تغيير حالة العرض (${offer.titleAr}) إلى ${OFFER_STATUS_LABELS[next].ar}`,
        `Statut offre (${offer.titleFr}) → ${OFFER_STATUS_LABELS[next].fr}`
      );
    } catch (logErr) {
      console.warn('Offer status updated, but activity log write failed:', logErr instanceof Error ? logErr.message : String(logErr));
    }
    setFeedback({
      type: 'success',
      msg:
        next === 'published'
          ? tr(lang, 'أصبح العرض مرئياً الآن على الموقع العام بصفحة مستقلة.', 'Offre publiée avec sa page dédiée.')
          : tr(lang, 'تم تحديث حالة النشر بنجاح.', 'Statut mis à jour.'),
    });
  };

  const handleDuplicateOffer = async (offer: TravelOffer) => {
    if (!profile) return;
    setFeedback(null);
    const id = generateSafeId('off');
    const safeTotal = Math.min(5000, Math.max(1, Number.isFinite(Number(offer.totalSeats)) ? Number(offer.totalSeats) : 1));
    const safeHero = (offer.heroImageUrl || offer.imageUrl || '').trim().slice(0, 1000);
    // Explicitly copy only allowlisted offer fields so legacy/stray keys cannot trigger rules rejection
    const duplicatePayload = {
      id,
      titleAr: `${offer.titleAr || ''} (نسخة)`.trim().slice(0, 160),
      titleFr: `${offer.titleFr || offer.titleAr || ''} (Copie)`.trim().slice(0, 160),
      subtitleAr: (offer.subtitleAr || '').slice(0, 240),
      subtitleFr: (offer.subtitleFr || '').slice(0, 240),
      categoryId: (offer.categoryId || availableCategories[0]?.id || 'umrah_hajj').slice(0, 80),
      categoryLabelAr: (offer.categoryLabelAr || '').slice(0, 120),
      categoryLabelFr: (offer.categoryLabelFr || '').slice(0, 120),
      destinationAr: (offer.destinationAr || '').slice(0, 140),
      destinationFr: (offer.destinationFr || offer.destinationAr || '').slice(0, 140),
      departureDate: (offer.departureDate || todayIso()).slice(0, 20),
      returnDate: (offer.returnDate || offer.departureDate || todayIso()).slice(0, 20),
      durationLabelAr: (offer.durationLabelAr || '').slice(0, 80),
      durationLabelFr: (offer.durationLabelFr || '').slice(0, 80),
      hotelNameAr: (offer.hotelNameAr || '').slice(0, 160),
      hotelNameFr: (offer.hotelNameFr || '').slice(0, 160),
      priceDzd: Math.min(100000000, Math.max(0, Number.isFinite(Number(offer.priceDzd)) ? Number(offer.priceDzd) : 0)),
      totalSeats: safeTotal,
      availableSeats: safeTotal,
      registeredCount: 0,
      roomTypes: (Array.isArray(offer.roomTypes) ? offer.roomTypes : ['Double']).slice(0, 8).map((s) => String(s).slice(0, 200)),
      roomOptions: (Array.isArray(offer.roomOptions) ? offer.roomOptions : []).slice(0, 10),
      descriptionAr: (offer.descriptionAr || '').slice(0, 2000),
      descriptionFr: (offer.descriptionFr || '').slice(0, 2000),
      inclusionsAr: (Array.isArray(offer.inclusionsAr) ? offer.inclusionsAr : []).slice(0, 15).map((s) => String(s).slice(0, 200)),
      inclusionsFr: (Array.isArray(offer.inclusionsFr) ? offer.inclusionsFr : []).slice(0, 15).map((s) => String(s).slice(0, 200)),
      exclusionsAr: (Array.isArray(offer.exclusionsAr) ? offer.exclusionsAr : []).slice(0, 15).map((s) => String(s).slice(0, 200)),
      exclusionsFr: (Array.isArray(offer.exclusionsFr) ? offer.exclusionsFr : []).slice(0, 15).map((s) => String(s).slice(0, 200)),
      programDetailsAr: (offer.programDetailsAr || '').slice(0, 3000),
      programDetailsFr: (offer.programDetailsFr || '').slice(0, 3000),
      itinerary: (Array.isArray(offer.itinerary) ? offer.itinerary : []).slice(0, 30),
      requiredDocsAr: (offer.requiredDocsAr || '').slice(0, 1000),
      requiredDocsFr: (offer.requiredDocsFr || '').slice(0, 1000),
      bookingTermsAr: (offer.bookingTermsAr || '').slice(0, 1000),
      bookingTermsFr: (offer.bookingTermsFr || '').slice(0, 1000),
      heroImageUrl: safeHero,
      imageUrl: safeHero,
      gallery: (Array.isArray(offer.gallery) ? offer.gallery : []).slice(0, 12),
      videoUrl: (offer.videoUrl || '').slice(0, 1000),
      templateId: (offer.templateId || 'umrah_cinematic').slice(0, 80),
      featured: Boolean(offer.featured),
      status: 'draft' as OfferStatus,
      createdBy: profile.uid,
      updatedBy: profile.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'offers', id), duplicatePayload);
    } catch (err) {
      setFeedback({ type: 'error', msg: err instanceof Error ? err.message : String(err) });
      handleFirestoreError(err, OperationType.CREATE, `offers/${id}`);
    }
    try {
      await logActivity(
        profile,
        'duplicate_offer',
        'offers',
        id,
        `نسخ العرض (${offer.titleAr}) إلى مسودة جديدة`,
        `Offre dupliquée (${offer.titleFr})`
      );
    } catch (logErr) {
      console.warn('Offer duplicated, but activity log write failed:', logErr instanceof Error ? logErr.message : String(logErr));
    }
    setFeedback({
      type: 'success',
      msg: tr(
        lang,
        'تم نسخ العرض كمسودة جديدة بكامل صوره وبرنامجه وقوالبه.',
        'Offre dupliquée en brouillon avec sa galerie et son programme.'
      ),
    });
  };

  const handleSyncRegisteredFromBookings = async (offer: TravelOffer) => {
    if (!profile) return;
    const realBooked = bookedCountsByOffer[offer.id] || 0;
    const nextAvailable = Math.max(0, Math.min(offer.totalSeats, offer.totalSeats - realBooked));
    try {
      await updateDoc(doc(db, 'offers', offer.id), {
        registeredCount: realBooked,
        availableSeats: nextAvailable,
        updatedBy: profile.uid,
        updatedAt: serverTimestamp(),
      });
      setFeedback({
        type: 'success',
        msg: tr(
          lang,
          `تمت مزامنة العدد الفعلي: ${realBooked} مسجل · ${nextAvailable} مقعد متاح.`,
          `Synchronisé : ${realBooked} inscrit(s) · ${nextAvailable} place(s) disponible(s).`
        ),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `offers/${offer.id}`);
    }
  };

  const handleCopyOfferLink = async (offerId: string) => {
    const url = buildOfferUrl(offerId);
    try {
      await navigator.clipboard?.writeText(url);
      setCopiedId(offerId);
      window.setTimeout(() => setCopiedId((prev) => (prev === offerId ? null : prev)), 2500);
    } catch {
      setFeedback({ type: 'error', msg: tr(lang, 'تعذر نسخ الرابط تلقائياً.', 'Copie impossible.') });
    }
  };

  const editorTabs: { id: EditorTab; labelAr: string; labelFr: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'basics', labelAr: 'الأساسيات والقالب', labelFr: 'Infos & Modèle', icon: Layers },
    { id: 'media', labelAr: `الصور والفيديو (${gallery.length})`, labelFr: `Médias (${gallery.length})`, icon: ImageIcon },
    { id: 'itinerary', labelAr: `البرنامج (${itinerary.length})`, labelFr: `Programme (${itinerary.length})`, icon: ListOrdered },
    { id: 'pricing', labelAr: `الغرف والأسعار (${roomOptions.length})`, labelFr: `Tarifs (${roomOptions.length})`, icon: BedDouble },
    { id: 'terms', labelAr: 'المشمول والشروط', labelFr: 'Inclus & Conditions', icon: FileText },
  ];

  return (
    <div className="space-y-7">
      <LuxuryBanner
        compact
        image={TRAVEL_MEDIA.istanbul}
        title={tr(lang, 'نظام نشر العروض والقوالب السينمائية', 'Studio d’offres & modèles cinématiques')}
        subtitle={tr(
          lang,
          'أنشئ عرضاً، ارفع عدة صور، اختر القالب السينمائي المناسب، عاينه ثم انشره تلقائياً كصفحة مستقلة على الموقع.',
          'Créez une offre, importez plusieurs photos, choisissez un modèle cinématique et publiez sa page dédiée en un clic.'
        )}
        action={
          <Button variant="brass" size="lg" onClick={openCreate}>
            <Plus className="w-5 h-5" />
            {tr(lang, 'عرض جديد', 'Nouvelle offre')}
          </Button>
        }
      />

      {/* Quick Starter Presets */}
      <div className="space-y-3">
        <p className="text-[14px] font-semibold text-[#482E31]">
          {tr(lang, 'ابدأ بسرعة من قالب محتوى جاهز:', 'Démarrer depuis un modèle pré-rempli :')}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3.5">
          {OFFER_TEMPLATES.map((tpl) => {
            const visualTpl = getOfferTemplateDef(tpl.templateId, tpl.categoryId);
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => applyTemplate(tpl)}
                className="group relative h-28 rounded-2xl overflow-hidden text-start p-4 flex flex-col justify-end shadow-sm cursor-pointer bg-[#2A0407]"
              >
                <img
                  src={visualTpl.previewImage}
                  alt={tr(lang, tpl.nameAr, tpl.nameFr)}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-52 transition-transform duration-500 group-hover:scale-110"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(26,2,4,0.18) 0%, rgba(26,2,4,0.92) 100%)',
                  }}
                />
                <span className="relative z-10 text-[11px] font-medium text-[#EAD5B0]">
                  {tr(lang, visualTpl.badgeAr, visualTpl.badgeFr)}
                </span>
                <span className="relative z-10 text-[13.5px] font-bold text-[#FAF5EE] leading-snug mt-0.5">
                  {tr(lang, tpl.nameAr.replace(/^قالب\s+/, ''), tpl.nameFr.replace(/^Modèle\s+/i, ''))}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'published', 'draft', 'archived'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilterStatus(st)}
              className={`px-4 py-2 text-[14px] font-semibold rounded-xl transition-all cursor-pointer ${
                filterStatus === st
                  ? 'bg-[#630A13] text-[#FAF5EE] shadow-sm'
                  : 'bg-white border border-[#E8DFD5] text-[#482E31] hover:bg-[#F5EFE8]'
              }`}
            >
              {st === 'all' ? tr(lang, 'الكل', 'Toutes') : OFFER_STATUS_LABELS[st][lang]}
            </button>
          ))}
        </div>
        <p className="text-xs font-mono tabular-nums text-[#6C5356]">
          {tr(lang, `${filtered.length} عرض`, `${filtered.length} offre(s)`)}
        </p>
      </div>

      {feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.msg}
          onClose={() => setFeedback(null)}
        />
      )}

      {filtered.length === 0 ? (
        <EmptyState
          image={TRAVEL_MEDIA.hotel}
          icon={FileText}
          title={tr(lang, 'لا توجد عروض مطابقة', 'Aucune offre trouvée')}
          description={tr(
            lang,
            'اختر أحد القوالب أعلاه أو أنشئ عرضاً جديداً لتصميم صفحته السينمائية ونشرها على الموقع.',
            'Sélectionnez un modèle ci-dessus ou créez une offre pour générer sa page cinématique.'
          )}
          actionLabel={tr(lang, 'إنشاء أول عرض', 'Créer une offre')}
          onAction={openCreate}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filtered.map((offer) => {
            const tplDef = getOfferTemplateDef(offer.templateId, offer.categoryId);
            const cover = getOfferHeroImage(offer);
            const liveBooked = bookedCountsByOffer[offer.id];
            const displayRegistered =
              typeof liveBooked === 'number'
                ? liveBooked
                : typeof offer.registeredCount === 'number'
                  ? offer.registeredCount
                  : 0;
            const galleryCount = Math.max(
              offer.gallery?.filter((g) => g?.url?.trim()).length || 0,
              cover ? 1 : 0
            );
            const daysCount = offer.itinerary?.length || 0;

            return (
              <div
                key={offer.id}
                className="group tv-card tv-card-hover rounded-3xl overflow-hidden flex flex-col justify-between"
              >
                <div className="relative h-56 bg-[#2A0407] overflow-hidden">
                  <img
                    src={cover}
                    alt={tr(lang, offer.titleAr, offer.titleFr)}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(26,2,4,0.22) 0%, rgba(26,2,4,0.9) 100%)',
                    }}
                  />
                  <div className="absolute top-4 start-4 end-4 flex items-center justify-between gap-2">
                    <span className="text-[11.5px] font-semibold text-[#EAD5B0] bg-[#1C080A]/75 backdrop-blur-sm px-2.5 py-1 rounded-lg">
                      {tr(lang, tplDef.nameAr.replace(/^قالب\s+/, ''), tplDef.nameFr.replace(/^Modèle\s+/i, ''))}
                    </span>
                    <StatusText
                      tone={
                        offer.status === 'published'
                          ? 'success'
                          : offer.status === 'draft'
                            ? 'warning'
                            : 'neutral'
                      }
                      label={OFFER_STATUS_LABELS[offer.status][lang]}
                    />
                  </div>
                  <div className="absolute bottom-4 inset-x-5">
                    <h3 className="font-display text-2xl font-bold text-[#FAF5EE] leading-snug line-clamp-1">
                      {tr(lang, offer.titleAr, offer.titleFr)}
                    </h3>
                    <p className="text-[13px] text-[#E8CDD0] flex items-center gap-1.5 mt-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{tr(lang, offer.destinationAr, offer.destinationFr)}</span>
                    </p>
                  </div>
                </div>

                <div className="p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-y-2 text-[13px] text-[#482E31]">
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                      <Calendar className="w-3.5 h-3.5 text-[#8C111C]" />
                      {offer.departureDate}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                      <Users className="w-3.5 h-3.5 text-[#8C111C]" />
                      {offer.availableSeats} / {offer.totalSeats}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6C5356]">
                    <span>{tr(lang, `${galleryCount} صور`, `${galleryCount} photo(s)`)}</span>
                    <span>·</span>
                    <span>{tr(lang, `${daysCount} أيام مبرمجة`, `${daysCount} jour(s)`)}</span>
                    <span>·</span>
                    <span className="font-semibold text-[#482E31]">
                      {tr(lang, `${displayRegistered} مسجل فعلي`, `${displayRegistered} inscrit(s)`)}
                    </span>
                  </div>

                  {typeof liveBooked === 'number' && offer.registeredCount !== liveBooked && (
                    <button
                      type="button"
                      onClick={() => void handleSyncRegisteredFromBookings(offer)}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#FDF6E8] border border-[#E6D1AA] text-[#7A591E] text-xs font-semibold cursor-pointer hover:bg-[#F7EACF] transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>
                        {tr(
                          lang,
                          `مزامنة العدد للعامة (${liveBooked} مسجل)`,
                          `Synchroniser les inscrits (${liveBooked})`
                        )}
                      </span>
                    </button>
                  )}

                  <div className="pt-4 border-t border-[#EAE1D7] flex items-center justify-between gap-2">
                    <span className="font-mono tabular-nums text-xl font-bold text-[#630A13]">
                      {formatDzd(getOfferLowestPrice(offer), lang)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPreviewOffer(offer)}
                        className="w-9 h-9 rounded-xl bg-[#F6ECEE] text-[#630A13] hover:bg-[#EED9DD] flex items-center justify-center cursor-pointer"
                        title={tr(lang, 'معاينة الصفحة السينمائية', 'Aperçu cinématique')}
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(offer)}
                        className="w-9 h-9 rounded-xl bg-[#F5EFE8] text-[#482E31] hover:bg-[#EAE1D7] flex items-center justify-center cursor-pointer"
                        title={tr(lang, 'تعديل', 'Modifier')}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDuplicateOffer(offer)}
                        className="w-9 h-9 rounded-xl bg-[#F5EFE8] text-[#482E31] hover:bg-[#EAE1D7] flex items-center justify-center cursor-pointer"
                        title={tr(lang, 'نسخ العرض', 'Dupliquer')}
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      {offer.status === 'published' && (
                        <button
                          type="button"
                          onClick={() => void handleCopyOfferLink(offer.id)}
                          className="w-9 h-9 rounded-xl bg-[#EBF5EF] text-[#175B3A] hover:bg-[#D7ECE0] flex items-center justify-center cursor-pointer"
                          title={tr(lang, 'نسخ رابط العرض', 'Copier le lien')}
                        >
                          {copiedId === offer.id ? (
                            <Check className="w-4 h-4" />
                          ) : (
                            <Globe2 className="w-4 h-4" />
                          )}
                        </button>
                      )}
                      {offer.status !== 'published' && (
                        <button
                          type="button"
                          onClick={() => void quickStatus(offer, 'published')}
                          className="w-9 h-9 rounded-xl bg-[#ECFDF5] text-[#14532D] hover:bg-[#D1FAE5] flex items-center justify-center cursor-pointer"
                          title={tr(lang, 'نشر', 'Publier')}
                        >
                          <Globe2 className="w-4 h-4" />
                        </button>
                      )}
                      {offer.status !== 'archived' && (
                        <button
                          type="button"
                          onClick={() => void quickStatus(offer, 'archived')}
                          className="w-9 h-9 rounded-xl bg-[#F5EFE8] text-[#6C5356] hover:bg-[#EAE1D7] flex items-center justify-center cursor-pointer"
                          title={tr(lang, 'إخفاء / أرشفة', 'Archiver')}
                        >
                          <Archive className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* =========================================================
          CREATE / EDIT TABBED CINEMATIC OFFER STUDIO MODAL
          ========================================================= */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalFeedback(null);
          setModalOpen(false);
        }}
        title={
          editing
            ? tr(lang, 'تعديل العرض السينمائي', 'Modifier l’offre')
            : tr(lang, 'إنشاء عرض سياحي سينمائي جديد', 'Nouvelle offre cinématique')
        }
        subtitle={tr(
          lang,
          'تُبنى صفحة العرض تلقائياً من البيانات والقالب الذي تختاره دون أي كود',
          'La page publique se génère automatiquement selon le modèle choisi'
        )}
        maxWidth="max-w-5xl"
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
          {modalFeedback && (
            <FeedbackBanner
              type={modalFeedback.type}
              message={modalFeedback.msg}
              onClose={() => setModalFeedback(null)}
            />
          )}

          {/* Tab Switcher */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-[#EAE1D7]">
            {editorTabs.map((t) => {
              const active = editorTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setEditorTab(t.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13.5px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#630A13] text-[#FAF5EE]'
                      : 'text-[#482E31] hover:bg-[#F5EFE8]'
                  }`}
                >
                  <t.icon className="w-4 h-4" />
                  <span>{tr(lang, t.labelAr, t.labelFr)}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: BASICS & 5 CINEMATIC TEMPLATES */}
          {editorTab === 'basics' && (
            <div className="space-y-6">
              {/* Visual Template Picker */}
              <div className="space-y-3">
                <p className="text-sm font-bold text-[#1C080A]">
                  {tr(lang, 'اختر القالب السينمائي لصفحة العرض:', 'Choisissez le modèle cinématique :')}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  {CINEMATIC_TEMPLATES.map((tpl) => {
                    const selected = templateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setTemplateId(tpl.id)}
                        className={`text-start rounded-2xl border-2 p-3 transition-all cursor-pointer space-y-2 ${
                          selected
                            ? 'border-[#630A13] bg-[#FDF6F7] shadow-md'
                            : 'border-[#E5DACD] bg-white hover:border-[#C7B39C]'
                        }`}
                      >
                        <div className="relative h-16 rounded-xl overflow-hidden flex items-end p-2" style={{ backgroundColor: tpl.swatchBg }}>
                          <div className="flex items-center gap-1.5 w-full">
                            <span className="w-4 h-4 rounded-full border border-black/10" style={{ backgroundColor: tpl.swatchAccent }} />
                            <span className="w-4 h-4 rounded-full border border-black/10" style={{ backgroundColor: tpl.swatchText }} />
                            {selected && (
                              <span className="ms-auto w-5 h-5 rounded-full bg-[#630A13] text-white flex items-center justify-center">
                                <Check className="w-3 h-3" strokeWidth={2.5} />
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="text-[12.5px] font-extrabold text-[#1C080A] leading-tight">
                          {tr(lang, tpl.nameAr.replace(/^قالب\s+/, ''), tpl.nameFr.replace(/^Modèle\s+/i, ''))}
                        </p>
                        <p className="text-[11px] text-[#6C5356] leading-snug">
                          {tr(lang, tpl.badgeAr, tpl.badgeFr)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label={tr(lang, 'عنوان العرض (عربي)', 'Titre (AR)')} required>
                  <input className={inputClass} value={titleAr} onChange={(e) => setTitleAr(e.target.value)} required maxLength={160} placeholder={tr(lang, 'مثال: عمرة رمضان المبارك', 'Ex: Omra Ramadan')} />
                </Field>
                <Field label={tr(lang, 'عنوان العرض (فرنسي)', 'Titre (FR)')} required>
                  <input className={inputClass} dir="ltr" value={titleFr} onChange={(e) => setTitleFr(e.target.value)} required maxLength={160} placeholder="Ex: Omra Ramadan" />
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label={tr(lang, 'وصف قصير تحت العنوان (عربي - اختياري)', 'Sous-titre (AR)')}>
                  <input className={inputClass} value={subtitleAr} onChange={(e) => setSubtitleAr(e.target.value)} maxLength={240} />
                </Field>
                <Field label={tr(lang, 'وصف قصير تحت العنوان (فرنسي - اختياري)', 'Sous-titre (FR)')}>
                  <input className={inputClass} dir="ltr" value={subtitleFr} onChange={(e) => setSubtitleFr(e.target.value)} maxLength={240} />
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field label={tr(lang, 'نوع الرحلة / التصنيف', 'Catégorie')} required>
                  <select className={inputClass} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                    {availableCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {tr(lang, c.nameAr, c.nameFr)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={tr(lang, 'الوجهة (عربي)', 'Destination (AR)')} required>
                  <input className={inputClass} value={destinationAr} onChange={(e) => setDestinationAr(e.target.value)} required maxLength={140} />
                </Field>
                <Field label={tr(lang, 'الوجهة (فرنسي)', 'Destination (FR)')} required>
                  <input className={inputClass} dir="ltr" value={destinationFr} onChange={(e) => setDestinationFr(e.target.value)} required maxLength={140} />
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <Field label={tr(lang, 'تاريخ الذهاب', 'Départ')} required>
                  <input type="date" className={`${inputClass} font-mono`} value={departureDate} onChange={(e) => setDepartureDate(e.target.value)} required />
                </Field>
                <Field label={tr(lang, 'تاريخ العودة', 'Retour')} required>
                  <input type="date" className={`${inputClass} font-mono`} value={returnDate} onChange={(e) => setReturnDate(e.target.value)} required />
                </Field>
                <Field label={tr(lang, 'المدة (اختياري)', 'Durée (AR)')}>
                  <input className={inputClass} value={durationLabelAr} onChange={(e) => setDurationLabelAr(e.target.value)} placeholder={tr(lang, 'مثال: 10 أيام / 9 ليالي', '10 jours')} maxLength={80} />
                </Field>
                <Field label={tr(lang, 'حالة النشر', 'Statut')}>
                  <select className={inputClass} value={status} onChange={(e) => setStatus(e.target.value as OfferStatus)}>
                    <option value="draft">{OFFER_STATUS_LABELS.draft[lang]}</option>
                    <option value="published">{OFFER_STATUS_LABELS.published[lang]}</option>
                    <option value="archived">{OFFER_STATUS_LABELS.archived[lang]}</option>
                  </select>
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <Field
                  label={tr(lang, 'السعر الأساسي (د.ج)', 'Tarif de base (DA)')}
                  required={roomOptions.length === 0}
                  hint={
                    roomOptions.length > 0 && !priceDzd
                      ? tr(
                          lang,
                          'سيُعتمد تلقائياً أقل سعر من خيارات الغرف.',
                          'Le tarif le plus bas des chambres sera utilisé.'
                        )
                      : undefined
                  }
                >
                  <input
                    type="number"
                    min={0}
                    className={`${inputClass} font-mono tabular-nums`}
                    value={priceDzd}
                    onChange={(e) => setPriceDzd(e.target.value)}
                    required={roomOptions.length === 0}
                  />
                </Field>
                <Field label={tr(lang, 'إجمالي المقاعد', 'Places totales')} required>
                  <input type="number" min={1} max={5000} className={`${inputClass} font-mono tabular-nums`} value={totalSeats} onChange={(e) => setTotalSeats(e.target.value)} required />
                </Field>
                <Field label={tr(lang, 'المقاعد المتاحة', 'Places restantes')} required>
                  <input type="number" min={0} max={5000} className={`${inputClass} font-mono tabular-nums`} value={availableSeats} onChange={(e) => setAvailableSeats(e.target.value)} required />
                </Field>
                <Field label={tr(lang, 'عدد المسجلين (عام)', 'Inscrits (public)')}>
                  <input type="number" min={0} max={5000} className={`${inputClass} font-mono tabular-nums`} value={registeredCount} onChange={(e) => setRegisteredCount(e.target.value)} />
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label={tr(lang, 'اسم الفندق / الإقامة (عربي - اختياري)', 'Hôtel (AR)')}>
                  <input className={inputClass} value={hotelNameAr} onChange={(e) => setHotelNameAr(e.target.value)} maxLength={160} />
                </Field>
                <Field label={tr(lang, 'اسم الفندق / الإقامة (فرنسي - اختياري)', 'Hôtel (FR)')}>
                  <input className={inputClass} dir="ltr" value={hotelNameFr} onChange={(e) => setHotelNameFr(e.target.value)} maxLength={160} />
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label={tr(lang, 'الوصف التفصيلي للعرض (عربي)', 'Description (AR)')}>
                  <textarea className={inputClass} rows={3} value={descriptionAr} onChange={(e) => setDescriptionAr(e.target.value)} maxLength={2000} />
                </Field>
                <Field label={tr(lang, 'الوصف التفصيلي للعرض (فرنسي)', 'Description (FR)')}>
                  <textarea className={inputClass} dir="ltr" rows={3} value={descriptionFr} onChange={(e) => setDescriptionFr(e.target.value)} maxLength={2000} />
                </Field>
              </div>

              <label className="inline-flex items-center gap-2.5 text-sm font-semibold text-[#1C080A] cursor-pointer">
                <input
                  type="checkbox"
                  className="w-4 h-4 accent-[#630A13]"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                />
                <span>{tr(lang, 'تمييز هذا العرض كعرض رئيسي بارز', 'Mettre cette offre en avant')}</span>
              </label>
            </div>
          )}

          {/* TAB 2: MULTI-IMAGE GALLERY & VIDEO */}
          {editorTab === 'media' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FAF6F1] border border-[#E5DACD] rounded-2xl p-4">
                <div>
                  <p className="font-bold text-sm text-[#1C080A]">
                    {tr(lang, `معرض صور العرض (${gallery.length} / 12)`, `Galerie photo (${gallery.length} / 12)`)}
                  </p>
                  <p className="text-xs text-[#6C5356] mt-0.5">
                    {tr(
                      lang,
                      'يمكنك رفع عدة صور معاً، ترتيبها بالأعلى/الأسفل، واختيار صورة الغلاف الرئيسية.',
                      'Importez plusieurs images, réorganisez-les et choisissez l’image principale.'
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-[#F5EFE8] border border-[#630A13]/30 text-[#630A13] text-sm font-bold cursor-pointer transition-colors">
                    <Star className="w-4 h-4" />
                    <span>
                      {uploadingImages
                        ? tr(lang, 'جارٍ الرفع...', 'Import...')
                        : tr(lang, 'رفع صورة الغلاف', 'Importer la couverture')}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      disabled={uploadingImages}
                      onChange={(e) => {
                        void handleUploadCoverFile(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <label className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#630A13] hover:bg-[#7A0E19] text-[#FAF5EE] text-sm font-bold cursor-pointer transition-colors">
                    <Upload className="w-4 h-4" />
                    <span>
                      {uploadingImages
                        ? tr(lang, 'جارٍ رفع الصور...', 'Importation...')
                        : tr(lang, 'رفع عدة صور للمعرض', 'Importer des images')}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      className="hidden"
                      disabled={uploadingImages || gallery.length >= 12}
                      onChange={(e) => {
                        void handleUploadGalleryFiles(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>

              {/* Paste direct image URL */}
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  className={`${inputClass} flex-1`}
                  dir="ltr"
                  value={newGalleryUrl}
                  onChange={(e) => setNewGalleryUrl(e.target.value)}
                  placeholder="https://... (رابط صورة عالية الجودة)"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addGalleryUrl();
                    }
                  }}
                />
                <Button type="button" variant="secondary" onClick={addGalleryUrl}>
                  <Plus className="w-4 h-4" />
                  {tr(lang, 'إضافة رابط صورة', 'Ajouter URL')}
                </Button>
              </div>

              {gallery.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#D6C5B2] p-8 text-center text-sm text-[#6C5356]">
                  {tr(
                    lang,
                    'لم تتم إضافة صور بعد. ارفع صورة أو أكثر ليظهر العرض بمعرض سينمائي مميز.',
                    'Aucune image ajoutée pour l’instant.'
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {gallery.map((item, idx) => {
                    const isHero = heroImageUrl === item.url || (!heroImageUrl && idx === 0);
                    return (
                      <div
                        key={`${item.url}-${idx}`}
                        className={`rounded-2xl border p-3.5 flex gap-3.5 items-start bg-white ${
                          isHero ? 'border-[#630A13] ring-1 ring-[#630A13]/20' : 'border-[#E5DACD]'
                        }`}
                      >
                        <div className="w-24 h-24 rounded-xl overflow-hidden bg-[#2A0407] shrink-0">
                          <img
                            src={item.url}
                            alt={item.captionAr || `Photo ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#630A13]">
                              {isHero
                                ? tr(lang, 'صورة الغلاف الرئيسية', 'Image principale')
                                : tr(lang, `صورة ${idx + 1}`, `Photo ${idx + 1}`)}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setHeroImageUrl(item.url)}
                                className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer ${
                                  isHero
                                    ? 'bg-[#FDF3DD] text-[#9A6B19]'
                                    : 'bg-[#F5EFE8] text-[#6C5356] hover:bg-[#EAE1D7]'
                                }`}
                                title={tr(lang, 'تعيين كغلاف رئيسي', 'Définir principale')}
                              >
                                <Star className={`w-3.5 h-3.5 ${isHero ? 'fill-current' : ''}`} />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveGalleryItem(idx, -1)}
                                disabled={idx === 0}
                                className="w-7 h-7 rounded-lg bg-[#F5EFE8] text-[#482E31] hover:bg-[#EAE1D7] disabled:opacity-35 flex items-center justify-center cursor-pointer"
                                title={tr(lang, 'نقل للأعلى', 'Monter')}
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveGalleryItem(idx, 1)}
                                disabled={idx === gallery.length - 1}
                                className="w-7 h-7 rounded-lg bg-[#F5EFE8] text-[#482E31] hover:bg-[#EAE1D7] disabled:opacity-35 flex items-center justify-center cursor-pointer"
                                title={tr(lang, 'نقل للأسفل', 'Descendre')}
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeGalleryItem(idx)}
                                className="w-7 h-7 rounded-lg bg-[#FDF2F2] text-[#A22626] hover:bg-[#FCE2E2] flex items-center justify-center cursor-pointer"
                                title={tr(lang, 'حذف', 'Supprimer')}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <input
                            className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#E5DACD] bg-[#FAF6F1]"
                            placeholder={tr(lang, 'تعليق قصير عربي (اختياري)', 'Légende AR')}
                            value={item.captionAr || ''}
                            onChange={(e) =>
                              setGallery((prev) =>
                                prev.map((g, i) =>
                                  i === idx ? { ...g, captionAr: e.target.value } : g
                                )
                              )
                            }
                          />
                          <input
                            className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#E5DACD] bg-[#FAF6F1]"
                            dir="ltr"
                            placeholder="Légende FR (optionnel)"
                            value={item.captionFr || ''}
                            onChange={(e) =>
                              setGallery((prev) =>
                                prev.map((g, i) =>
                                  i === idx ? { ...g, captionFr: e.target.value } : g
                                )
                              )
                            }
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Intro Video URL */}
              <div className="pt-4 border-t border-[#EAE1D7] space-y-2">
                <Field
                  label={tr(
                    lang,
                    'رابط فيديو تعريفي اختياري (YouTube أو Vimeo أو MP4 مباشر)',
                    'Vidéo de présentation optionnelle (YouTube, Vimeo ou MP4)'
                  )}
                >
                  <div className="relative">
                    <Video className="w-4 h-4 text-[#8C111C] absolute start-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      className={`${inputClass} ps-10`}
                      dir="ltr"
                      value={videoUrl}
                      onChange={(e) => setVideoUrl(e.target.value)}
                      maxLength={1000}
                      placeholder="https://www.youtube.com/watch?v=..."
                    />
                  </div>
                </Field>
                {videoUrl.trim() && (
                  <p className={`text-xs font-semibold ${videoStatus ? 'text-[#175B3A]' : 'text-[#A22626]'}`}>
                    {videoStatus
                      ? tr(
                          lang,
                          `تم التعرف على الفيديو (${videoStatus.kind === 'iframe' ? 'تضمين YouTube/Vimeo' : 'فيديو مباشر'}).`,
                          'Lien vidéo valide et prêt pour l’affichage.'
                        )
                      : tr(
                          lang,
                          'الرابط غير مدعوم حالياً. استخدم رابط YouTube أو Vimeo أو ملف MP4 مباشر.',
                          'Format non reconnu. Utilisez YouTube, Vimeo ou un lien MP4.'
                        )}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: DAY-BY-DAY ITINERARY */}
          {editorTab === 'itinerary' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-sm text-[#1C080A]">
                    {tr(lang, 'البرنامج اليومي المنظّم', 'Itinéraire jour par jour')}
                  </p>
                  <p className="text-xs text-[#6C5356]">
                    {tr(
                      lang,
                      'يُعرض كمسار زمني أنيق داخل الصفحة السينمائية للعرض.',
                      'S’affiche sous forme de chronologie éditoriale sur la page.'
                    )}
                  </p>
                </div>
                <Button type="button" variant="secondary" onClick={addItineraryDay} disabled={itinerary.length >= 30}>
                  <Plus className="w-4 h-4" />
                  {tr(lang, 'إضافة يوم', 'Ajouter un jour')}
                </Button>
              </div>

              {itinerary.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#D6C5B2] p-7 text-center text-sm text-[#6C5356]">
                  {tr(lang, 'لا توجد أيام مضافة بعد. اضغط «إضافة يوم» لبدء بناء البرنامج.', 'Aucun jour ajouté.')}
                </div>
              ) : (
                <div className="space-y-4">
                  {itinerary.map((day, idx) => (
                    <div key={idx} className="rounded-2xl border border-[#E5DACD] bg-[#FAF6F1] p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-sm font-bold text-[#630A13]">
                          {tr(lang, `اليوم ${day.day || idx + 1}`, `Jour ${day.day || idx + 1}`)}
                        </span>
                        <div className="flex items-center gap-1">
                          <button type="button" onClick={() => moveItineraryDay(idx, -1)} disabled={idx === 0} className="w-7 h-7 rounded-lg bg-white border border-[#E5DACD] disabled:opacity-35 flex items-center justify-center cursor-pointer">
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => moveItineraryDay(idx, 1)} disabled={idx === itinerary.length - 1} className="w-7 h-7 rounded-lg bg-white border border-[#E5DACD] disabled:opacity-35 flex items-center justify-center cursor-pointer">
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => removeItineraryDay(idx)} className="w-7 h-7 rounded-lg bg-[#FDF2F2] text-[#A22626] flex items-center justify-center cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input className={inputClass} placeholder={tr(lang, 'عنوان اليوم (عربي)', 'Titre (AR)')} value={day.titleAr} onChange={(e) => updateItineraryDay(idx, { titleAr: e.target.value })} />
                        <input className={inputClass} dir="ltr" placeholder="Titre du jour (FR)" value={day.titleFr || ''} onChange={(e) => updateItineraryDay(idx, { titleFr: e.target.value })} />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <textarea className={inputClass} rows={2} placeholder={tr(lang, 'تفاصيل اليوم (عربي)', 'Détails (AR)')} value={day.descriptionAr} onChange={(e) => updateItineraryDay(idx, { descriptionAr: e.target.value })} />
                        <textarea className={inputClass} dir="ltr" rows={2} placeholder="Détails du jour (FR)" value={day.descriptionFr || ''} onChange={(e) => updateItineraryDay(idx, { descriptionFr: e.target.value })} />
                      </div>
                      <input className={inputClass} dir="ltr" placeholder={tr(lang, 'رابط صورة اختيارية لهذا اليوم (https://...)', 'URL photo optionnelle')} value={day.imageUrl || ''} onChange={(e) => updateItineraryDay(idx, { imageUrl: e.target.value })} />
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-4 border-t border-[#EAE1D7] grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label={tr(lang, 'ملخص برنامج نصي عام (احتياطي للعروض القديمة - عربي)', 'Programme texte libre (AR)')}>
                  <textarea className={inputClass} rows={2} value={programDetailsAr} onChange={(e) => setProgramDetailsAr(e.target.value)} maxLength={3000} />
                </Field>
                <Field label={tr(lang, 'ملخص برنامج نصي عام (فرنسي)', 'Programme texte libre (FR)')}>
                  <textarea className={inputClass} dir="ltr" rows={2} value={programDetailsFr} onChange={(e) => setProgramDetailsFr(e.target.value)} maxLength={3000} />
                </Field>
              </div>
            </div>
          )}

          {/* TAB 4: ROOM OPTIONS & PRICING */}
          {editorTab === 'pricing' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-sm text-[#1C080A]">
                    {tr(lang, 'خيارات الغرف والأسعار المتعددة', 'Chambres & formules tarifaires')}
                  </p>
                  <p className="text-xs text-[#6C5356]">
                    {tr(
                      lang,
                      'أضف سعراً مستقلاً لكل غرفة (ثنائية، ثلاثية، رباعية، VIP...) ليختار الزبون مباشرة.',
                      'Définissez un tarif précis par type de chambre ou formule.'
                    )}
                  </p>
                </div>
                <Button type="button" variant="secondary" onClick={addRoomOption} disabled={roomOptions.length >= 10}>
                  <Plus className="w-4 h-4" />
                  {tr(lang, 'إضافة خيار غرفة', 'Ajouter une formule')}
                </Button>
              </div>

              {roomOptions.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#D6C5B2] p-7 text-center text-sm text-[#6C5356]">
                  {tr(
                    lang,
                    'يمكنك إضافة خيارات غرف بأسعار مستقلة، أو الاكتفاء بالسعر الأساسي وأنواع الغرف أدناه.',
                    'Ajoutez des formules tarifaires ou utilisez le tarif de base ci-dessous.'
                  )}
                </div>
              ) : (
                <div className="space-y-3.5">
                  {roomOptions.map((opt, idx) => (
                    <div key={idx} className="rounded-2xl border border-[#E5DACD] bg-[#FAF6F1] p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#630A13]">
                          {tr(lang, `خيار ${idx + 1}`, `Formule ${idx + 1}`)}
                        </span>
                        <button type="button" onClick={() => removeRoomOption(idx)} className="w-7 h-7 rounded-lg bg-[#FDF2F2] text-[#A22626] flex items-center justify-center cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                        <input className={inputClass} placeholder={tr(lang, 'اسم الغرفة (عربي)', 'Nom (AR)')} value={opt.nameAr} onChange={(e) => updateRoomOption(idx, { nameAr: e.target.value })} />
                        <input className={inputClass} dir="ltr" placeholder="Nom (FR)" value={opt.nameFr || ''} onChange={(e) => updateRoomOption(idx, { nameFr: e.target.value })} />
                        <input type="number" min={0} className={`${inputClass} font-mono tabular-nums`} placeholder={tr(lang, 'السعر د.ج', 'Prix DA')} value={opt.priceDzd} onChange={(e) => updateRoomOption(idx, { priceDzd: Number(e.target.value) || 0 })} />
                        <input className={inputClass} placeholder={tr(lang, 'مثال: شخصان', 'Ex: 2 pers.')} value={opt.beds || ''} onChange={(e) => updateRoomOption(idx, { beds: e.target.value })} />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input className={inputClass} placeholder={tr(lang, 'ملاحظة قصيرة (عربي - مثل: شامل الإفطار)', 'Note (AR)')} value={opt.noteAr || ''} onChange={(e) => updateRoomOption(idx, { noteAr: e.target.value })} />
                        <input className={inputClass} dir="ltr" placeholder="Note (FR)" value={opt.noteFr || ''} onChange={(e) => updateRoomOption(idx, { noteFr: e.target.value })} />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <Field label={tr(lang, 'قائمة مختصرة لأنواع الغرف (للتوافق مع الحجوزات)', 'Types de chambres (liste rapide)')}>
                <input className={inputClass} value={roomTypesText} onChange={(e) => setRoomTypesText(e.target.value)} />
              </Field>
            </div>
          )}

          {/* TAB 5: INCLUSIONS / EXCLUSIONS / DOCS / TERMS */}
          {editorTab === 'terms' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label={tr(lang, 'ما يشمله العرض (سطر لكل بند - عربي)', 'Inclus (1 ligne/point - AR)')}>
                  <textarea className={inputClass} rows={4} value={inclusionsArText} onChange={(e) => setInclusionsArText(e.target.value)} />
                </Field>
                <Field label={tr(lang, 'ما يشمله العرض (فرنسي)', 'Inclus (FR)')}>
                  <textarea className={inputClass} dir="ltr" rows={4} value={inclusionsFrText} onChange={(e) => setInclusionsFrText(e.target.value)} />
                </Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label={tr(lang, 'ما لا يشمله العرض (سطر لكل بند - عربي)', 'Non inclus (AR)')}>
                  <textarea className={inputClass} rows={3} value={exclusionsArText} onChange={(e) => setExclusionsArText(e.target.value)} />
                </Field>
                <Field label={tr(lang, 'ما لا يشمله العرض (فرنسي)', 'Non inclus (FR)')}>
                  <textarea className={inputClass} dir="ltr" rows={3} value={exclusionsFrText} onChange={(e) => setExclusionsFrText(e.target.value)} />
                </Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label={tr(lang, 'الوثائق المطلوبة (عربي)', 'Documents requis (AR)')}>
                  <textarea className={inputClass} rows={3} value={requiredDocsAr} onChange={(e) => setRequiredDocsAr(e.target.value)} maxLength={1000} />
                </Field>
                <Field label={tr(lang, 'الوثائق المطلوبة (فرنسي)', 'Documents requis (FR)')}>
                  <textarea className={inputClass} dir="ltr" rows={3} value={requiredDocsFr} onChange={(e) => setRequiredDocsFr(e.target.value)} maxLength={1000} />
                </Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label={tr(lang, 'شروط الحجز والدفع (عربي)', 'Conditions de réservation (AR)')}>
                  <textarea className={inputClass} rows={3} value={bookingTermsAr} onChange={(e) => setBookingTermsAr(e.target.value)} maxLength={1000} />
                </Field>
                <Field label={tr(lang, 'شروط الحجز والدفع (فرنسي)', 'Conditions de réservation (FR)')}>
                  <textarea className={inputClass} dir="ltr" rows={3} value={bookingTermsFr} onChange={(e) => setBookingTermsFr(e.target.value)} maxLength={1000} />
                </Field>
              </div>
            </div>
          )}

          {/* Footer Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-5 border-t border-[#EAE1D7]">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setPreviewOffer(buildDraftOfferObject())}
            >
              <Eye className="w-4 h-4" />
              <span>{tr(lang, 'معاينة قبل النشر', 'Aperçu avant publication')}</span>
            </Button>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                variant="secondary"
                type="button"
                onClick={() => {
                  setModalFeedback(null);
                  setModalOpen(false);
                }}
              >
                {tr(lang, 'إلغاء', 'Annuler')}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={saving}
                onClick={(e) => void handleSave(e, 'draft')}
              >
                {tr(lang, 'حفظ كمسودة', 'Brouillon')}
              </Button>
              <Button type="submit" disabled={saving}>
                {saving
                  ? tr(lang, 'جارٍ الحفظ...', 'Enregistrement...')
                  : status === 'published'
                    ? tr(lang, 'حفظ ونشر العرض', 'Enregistrer & publier')
                    : tr(lang, 'حفظ العرض', 'Enregistrer')}
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Full-screen in-app preview overlay rendered above the modal without unmounting it */}
      {previewOffer && (
        <div className="fixed inset-0 z-[80] overflow-y-auto bg-[#140203]">
          <OfferCinematicPage
            offer={previewOffer}
            lang={lang}
            agencySettings={agencySettings}
            previewMode
            onBack={() => setPreviewOffer(null)}
          />
        </div>
      )}
    </div>
  );
}
