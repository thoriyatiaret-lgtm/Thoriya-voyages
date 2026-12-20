import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Eye,
  FileCheck2,
  Globe,
  MapPin,
  MessageCircle,
  Minus,
  Play,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { buildOfferUrl, buildWhatsAppUrl } from '../lib/contact';
import { formatDzd } from '../lib/firebase';
import { OFFER_STATUS_LABELS, tr } from '../lib/i18n';
import {
  computeOfferDurationDays,
  getOfferHeroImage,
  getOfferLowestPrice,
  getOfferTemplateDef,
  getOfferUniqueGallery,
  parseEmbedVideo,
} from '../lib/offerTemplates';
import type {
  AgencySettings,
  Language,
  ServiceRequestType,
  TravelOffer,
} from '../types/models';
import {
  LUXE_EASE,
  MaskReveal,
  RevealOnScroll,
} from './ui/MotionPrimitives';
import { BrandLogo } from './ui/Primitives';

function mapOfferCategoryToRequestType(categoryId?: string): ServiceRequestType {
  switch (categoryId) {
    case 'umrah_hajj':
    case 'umrah':
      return 'umrah';
    case 'hajj':
      return 'hajj';
    case 'international':
      return 'international';
    case 'domestic':
      return 'domestic';
    case 'flights':
      return 'flights';
    case 'hotels':
      return 'hotels';
    case 'visas':
      return 'visas';
    default:
      return 'other';
  }
}

interface CountdownState {
  expired: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function computeCountdown(departureDate?: string): CountdownState | null {
  if (!departureDate) return null;
  const targetMs = Date.parse(`${departureDate}T08:00:00+01:00`);
  if (!Number.isFinite(targetMs)) return null;
  const diff = targetMs - Date.now();
  if (diff <= 0) {
    return { expired: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { expired: false, days, hours, minutes, seconds };
}

function SafeOfferImage({
  src,
  alt,
  className = '',
  loading = 'lazy',
}: {
  src: string;
  alt: string;
  className?: string;
  loading?: 'eager' | 'lazy';
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed || !src) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-[#2B060B] via-[#4B0B13] to-[#1A0306] text-[#D8BE90]/80 ${className}`}
        role="img"
        aria-label={alt}
      >
        <MapPin className="w-10 h-10 opacity-70" strokeWidth={1.35} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function OfferCinematicPage({
  offer,
  lang,
  agencySettings,
  onBack,
  onToggleLang,
  onRequestOffer,
  previewMode = false,
}: {
  offer: TravelOffer;
  lang: Language;
  agencySettings: AgencySettings | null;
  onBack: () => void;
  onToggleLang?: () => void;
  onRequestOffer?: (
    offer: TravelOffer,
    serviceType: ServiceRequestType,
    roomPreference?: string
  ) => void;
  previewMode?: boolean;
}) {
  const reduced = useReducedMotion();
  const tpl = useMemo(
    () => getOfferTemplateDef(offer.templateId, offer.categoryId),
    [offer.templateId, offer.categoryId]
  );

  const heroImage = useMemo(() => getOfferHeroImage(offer), [offer]);
  const gallery = useMemo(() => getOfferUniqueGallery(offer), [offer]);
  const videoEmbed = useMemo(() => parseEmbedVideo(offer.videoUrl), [offer.videoUrl]);
  const durationDays = useMemo(
    () => computeOfferDurationDays(offer.departureDate, offer.returnDate),
    [offer.departureDate, offer.returnDate]
  );
  const lowestPrice = useMemo(() => getOfferLowestPrice(offer), [offer]);

  const title = tr(lang, offer.titleAr, offer.titleFr || offer.titleAr);
  const subtitle = tr(
    lang,
    offer.subtitleAr || '',
    offer.subtitleFr || offer.subtitleAr || ''
  );
  const destination = tr(
    lang,
    offer.destinationAr,
    offer.destinationFr || offer.destinationAr
  );
  const categoryLabel = tr(
    lang,
    offer.categoryLabelAr || tpl.nameAr.replace(/^قالب\s+/, ''),
    offer.categoryLabelFr || tpl.nameFr.replace(/^Modèle\s+/i, '')
  );
  const hotelName = tr(
    lang,
    offer.hotelNameAr || '',
    offer.hotelNameFr || offer.hotelNameAr || ''
  );
  const durationText =
    tr(
      lang,
      offer.durationLabelAr || '',
      offer.durationLabelFr || offer.durationLabelAr || ''
    ) ||
    (durationDays
      ? tr(lang, `${durationDays} أيام`, `${durationDays} jours`)
      : '');
  const description = tr(
    lang,
    offer.descriptionAr || '',
    offer.descriptionFr || offer.descriptionAr || ''
  );

  const inclusions = (
    lang === 'ar'
      ? offer.inclusionsAr || []
      : offer.inclusionsFr?.length
        ? offer.inclusionsFr
        : offer.inclusionsAr || []
  ).filter(Boolean);

  const exclusions = (
    lang === 'ar'
      ? offer.exclusionsAr || []
      : offer.exclusionsFr?.length
        ? offer.exclusionsFr
        : offer.exclusionsAr || []
  ).filter(Boolean);

  const requiredDocs = tr(
    lang,
    offer.requiredDocsAr || '',
    offer.requiredDocsFr || offer.requiredDocsAr || ''
  );
  const bookingTerms = tr(
    lang,
    offer.bookingTermsAr || '',
    offer.bookingTermsFr || offer.bookingTermsAr || ''
  );
  const programProse = tr(
    lang,
    offer.programDetailsAr || '',
    offer.programDetailsFr || offer.programDetailsAr || ''
  );

  const sortedItinerary = useMemo(
    () =>
      Array.isArray(offer.itinerary)
        ? [...offer.itinerary]
            .filter((d) => d && (d.titleAr?.trim() || d.descriptionAr?.trim()))
            .sort((a, b) => (a.day || 0) - (b.day || 0))
        : [],
    [offer.itinerary]
  );

  const roomOptions = useMemo(() => {
    if (Array.isArray(offer.roomOptions) && offer.roomOptions.length > 0) {
      return offer.roomOptions.filter((r) => r && r.nameAr?.trim());
    }
    if (Array.isArray(offer.roomTypes) && offer.roomTypes.length > 0) {
      return offer.roomTypes.filter(Boolean).map((name) => ({
        nameAr: name,
        nameFr: name,
        priceDzd: offer.priceDzd,
        noteAr: '',
        noteFr: '',
        beds: '',
      }));
    }
    return [];
  }, [offer.roomOptions, offer.roomTypes, offer.priceDzd]);

  // Real seats / registered counts (zero PII)
  const totalSeats = Math.max(0, Number(offer.totalSeats) || 0);
  const availableSeats = Math.max(0, Math.min(totalSeats || 9999, Number(offer.availableSeats) || 0));
  const computedRegistered =
    typeof offer.registeredCount === 'number' && offer.registeredCount >= 0
      ? offer.registeredCount
      : Math.max(0, totalSeats - availableSeats);
  const fillPct =
    totalSeats > 0
      ? Math.min(100, Math.round((Math.max(computedRegistered, totalSeats - availableSeats) / totalSeats) * 100))
      : 0;

  // Scroll parallax for hero
  const heroRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroBgY = useTransform(scrollYProgress, [0, 1], ['0%', '18%']);
  const heroScale = useTransform(scrollYProgress, [0, 1], [1, 1.07]);

  const [scrolled, setScrolled] = useState(false);
  const [countdown, setCountdown] = useState<CountdownState | null>(() =>
    computeCountdown(offer.departureDate)
  );
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setCountdown(computeCountdown(offer.departureDate));
    const timer = window.setInterval(() => {
      setCountdown(computeCountdown(offer.departureDate));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [offer.departureDate]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === 'ArrowRight') {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev + 1) % Math.max(1, gallery.length)
        );
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIdx((prev) =>
          prev === null
            ? null
            : (prev - 1 + Math.max(1, gallery.length)) % Math.max(1, gallery.length)
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, gallery.length]);

  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;
  const ForwardIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  const triggerRequest = (roomPref = '') => {
    if (previewMode) return;
    onRequestOffer?.(offer, mapOfferCategoryToRequestType(offer.categoryId), roomPref);
  };

  const whatsappInquiryUrl = buildWhatsAppUrl(
    agencySettings?.whatsapp || agencySettings?.phone,
    tr(
      lang,
      `مرحباً THORIYA VOYAGES، أرغب في الاستفسار أو حجز عرض: ${title} (${destination}) — تاريخ الذهاب: ${offer.departureDate}.`,
      `Bonjour THORIYA VOYAGES, je souhaite des informations sur l’offre : ${title} (${destination}) — Départ : ${offer.departureDate}.`
    )
  );

  const handleCopyShareLink = async () => {
    const shareUrl = buildOfferUrl(offer.id);
    try {
      await navigator.clipboard?.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2600);
    } catch {
      setCopiedLink(false);
    }
  };

  const hairlineBorder = tpl.isDarkTheme ? 'border-white/12' : tpl.cardBorder;

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className={`min-h-screen w-full overflow-x-clip ${tpl.pageBg} ${
        previewMode ? 'relative rounded-[1.5rem]' : ''
      }`}
    >
      {/* Preview Banner (Admin Draft Inspection) */}
      {previewMode && (
        <div className="sticky top-0 z-50 bg-[#1C080A] text-[#FAF5EE] border-b border-[#D8BE90]/35 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm font-semibold">
            <Eye className="w-4 h-4 text-[#D8BE90] shrink-0" strokeWidth={1.75} />
            <span>
              {tr(
                lang,
                `معاينة حيّة للقالب: ${tpl.nameAr} · الحالة الحالية: ${OFFER_STATUS_LABELS[offer.status]?.ar || offer.status}`,
                `Aperçu en direct : ${tpl.nameFr} · Statut : ${OFFER_STATUS_LABELS[offer.status]?.fr || offer.status}`
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#D8BE90] text-[#1C080A] font-bold text-xs cursor-pointer hover:bg-[#E5CEA4] transition-colors whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" strokeWidth={2.2} />
            <span>{tr(lang, 'إغلاق المعاينة', 'Fermer l’aperçu')}</span>
          </button>
        </div>
      )}

      {/* Top Glass Header */}
      <header
        className={`${
          previewMode ? 'relative' : 'fixed top-0 inset-x-0 z-40'
        } transition-all duration-300 ${
          previewMode
            ? 'bg-[#140203]/92 text-[#FAF5EE] border-b border-white/10'
            : scrolled
              ? tpl.isDarkTheme
                ? 'bg-[#140203]/92 backdrop-blur-md border-b border-white/12 text-[#FAF5EE] shadow-lg'
                : 'bg-[#FAF6F1]/94 backdrop-blur-md border-b border-[#E4D8C9] text-[#1C080A] shadow-sm'
              : 'bg-gradient-to-b from-[#140203]/78 to-transparent text-[#FAF5EE]'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-18 sm:h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                !previewMode && scrolled && !tpl.isDarkTheme
                  ? 'bg-[#F0E7DC] text-[#1C080A] hover:bg-[#E5D8C9]'
                  : 'bg-white/12 text-[#FAF5EE] hover:bg-white/20 backdrop-blur-sm'
              }`}
            >
              <BackIcon className="w-4 h-4 shrink-0" strokeWidth={2} />
              <span className="hidden sm:inline">
                {previewMode
                  ? tr(lang, 'العودة للوحة الإدارة', 'Retour')
                  : tr(lang, 'العودة للموقع', 'Retour au site')}
              </span>
            </button>

            <div className="hidden md:flex items-center gap-2.5 min-w-0">
              <BrandLogo className="w-9 h-9 shrink-0 shadow" rounded="rounded-xl" />
              <span className="font-display text-sm font-bold tracking-wide truncate opacity-95">
                THORIYA VOYAGES
              </span>
            </div>
          </div>

          <nav className="hidden lg:flex items-center gap-6 text-[14px] font-semibold">
            {gallery.length > 0 && (
              <a href="#offer-gallery" className="opacity-85 hover:opacity-100 whitespace-nowrap transition-opacity">
                {tr(lang, 'المعرض', 'Galerie')}
              </a>
            )}
            {(sortedItinerary.length > 0 || programProse) && (
              <a href="#offer-itinerary" className="opacity-85 hover:opacity-100 whitespace-nowrap transition-opacity">
                {tr(lang, 'البرنامج', 'Programme')}
              </a>
            )}
            {roomOptions.length > 0 && (
              <a href="#offer-pricing" className="opacity-85 hover:opacity-100 whitespace-nowrap transition-opacity">
                {tr(lang, 'الأسعار والغرف', 'Tarifs')}
              </a>
            )}
            {(inclusions.length > 0 || exclusions.length > 0 || requiredDocs || bookingTerms) && (
              <a href="#offer-terms" className="opacity-85 hover:opacity-100 whitespace-nowrap transition-opacity">
                {tr(lang, 'الشروط والوثائق', 'Conditions')}
              </a>
            )}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            {onToggleLang && (
              <button
                type="button"
                onClick={onToggleLang}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                  !previewMode && scrolled && !tpl.isDarkTheme
                    ? 'bg-[#F0E7DC] text-[#1C080A] hover:bg-[#E5D8C9]'
                    : 'bg-white/12 text-[#FAF5EE] hover:bg-white/20'
                }`}
              >
                <Globe className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{lang === 'ar' ? 'FR' : 'AR'}</span>
              </button>
            )}
            {!previewMode && (
              <button
                type="button"
                onClick={() => triggerRequest('')}
                className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold shadow-md cursor-pointer transition-colors whitespace-nowrap ${tpl.ctaBg}`}
              >
                {tr(lang, 'اطلب الآن', 'Demander')}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* =========================================================
          1. FULL-BLEED CINEMATIC HERO
          ========================================================= */}
      <section
        ref={heroRef}
        className={`relative w-full overflow-hidden flex flex-col justify-end ${
          previewMode ? 'min-h-[540px]' : 'min-h-[86svh]'
        }`}
      >
        <motion.div
          style={reduced || previewMode ? undefined : { y: heroBgY, scale: heroScale }}
          className="absolute inset-0 will-change-transform"
        >
          <SafeOfferImage
            src={heroImage}
            alt={title}
            loading="eager"
            className="w-full h-full object-cover object-center"
          />
        </motion.div>

        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: tpl.heroScrim }}
        />

        <div
          className={`relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-8 pt-28 pb-12 sm:pb-16 lg:pb-20 text-[#FAF5EE] ${
            tpl.heroAlign === 'center' ? 'text-center flex flex-col items-center' : 'text-start'
          }`}
        >
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0 : 0.65, ease: LUXE_EASE }}
            className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] sm:text-[14.5px] font-semibold text-[#EAD5B0] mb-5 ${
              tpl.heroAlign === 'center' ? 'justify-center' : 'justify-start'
            }`}
          >
            <span>{categoryLabel}</span>
            <span className="opacity-55">·</span>
            <span>{destination}</span>
            {hotelName && (
              <>
                <span className="opacity-55">·</span>
                <span>{hotelName}</span>
              </>
            )}
          </motion.div>

          <motion.h1
            initial={reduced ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0 : 0.78, delay: 0.08, ease: LUXE_EASE }}
            className="font-display font-extrabold text-[#FAF5EE] leading-[1.12] max-w-4xl"
            style={{
              fontSize: 'clamp(2.25rem, 5.4vw, 4.5rem)',
              textWrap: 'balance',
            }}
          >
            {title}
          </motion.h1>

          {subtitle && (
            <motion.p
              initial={reduced ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduced ? 0 : 0.75, delay: 0.16, ease: LUXE_EASE }}
              className={`mt-5 text-[16.5px] sm:text-[19px] text-[#F4E9EA]/92 leading-relaxed max-w-2xl ${
                tpl.heroAlign === 'center' ? 'mx-auto' : ''
              }`}
            >
              {subtitle}
            </motion.p>
          )}

          {/* Hairline Hero Specs */}
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0 : 0.7, delay: 0.24, ease: LUXE_EASE }}
            className={`mt-8 flex flex-wrap items-center gap-x-8 gap-y-4 border-y border-white/20 py-4 ${
              tpl.heroAlign === 'center' ? 'justify-center' : 'justify-start'
            }`}
          >
            <div className="space-y-0.5">
              <span className="block text-[12px] text-[#E6CDD0] font-medium">
                {tr(lang, 'تاريخ الانطلاق', 'Départ')}
              </span>
              <span className="font-mono tabular-nums text-[16px] sm:text-[18px] font-bold text-[#FAF5EE]">
                {offer.departureDate}
              </span>
            </div>

            {durationText && (
              <div className="space-y-0.5 ps-0 sm:ps-8 sm:border-s sm:border-white/20">
                <span className="block text-[12px] text-[#E6CDD0] font-medium">
                  {tr(lang, 'المدة', 'Durée')}
                </span>
                <span className="text-[16px] sm:text-[18px] font-bold text-[#FAF5EE]">
                  {durationText}
                </span>
              </div>
            )}

            <div className="space-y-0.5 ps-0 sm:ps-8 sm:border-s sm:border-white/20">
              <span className="block text-[12px] text-[#E6CDD0] font-medium">
                {tr(lang, 'ابتداءً من', 'À partir de')}
              </span>
              <span className="font-mono tabular-nums text-[20px] sm:text-[24px] font-bold text-[#EAD5B0]">
                {formatDzd(lowestPrice, lang)}
              </span>
            </div>
          </motion.div>

          {/* Primary CTAs */}
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0 : 0.65, delay: 0.32, ease: LUXE_EASE }}
            className={`mt-8 flex flex-wrap items-center gap-3.5 ${
              tpl.heroAlign === 'center' ? 'justify-center' : 'justify-start'
            }`}
          >
            <button
              type="button"
              onClick={() => triggerRequest('')}
              disabled={previewMode}
              className={`inline-flex items-center justify-center gap-2.5 px-7 py-4 min-h-[54px] rounded-xl font-bold text-[15.5px] shadow-xl transition-all cursor-pointer disabled:opacity-80 disabled:cursor-default whitespace-nowrap ${tpl.ctaBg}`}
            >
              <span>
                {tr(
                  lang,
                  'اطلب هذا العرض الآن (دون حساب)',
                  'Demander cette offre (sans compte)'
                )}
              </span>
              <ForwardIcon className="w-5 h-5" strokeWidth={2} />
            </button>

            <a
              href={whatsappInquiryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-6 py-4 min-h-[54px] rounded-xl border border-white/30 bg-white/10 hover:bg-white/18 backdrop-blur-sm text-[#FAF5EE] font-semibold text-[15px] transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-5 h-5 text-[#9BE3B8]" strokeWidth={1.75} />
              <span>{tr(lang, 'استفسار عبر واتساب', 'WhatsApp')}</span>
            </a>
          </motion.div>
        </div>
      </section>

      {/* =========================================================
          2. LIVE DEPARTURE COUNTDOWN & REAL CAPACITY BAND
          ========================================================= */}
      <section className={`${tpl.darkBandBg} border-b border-white/10`}>
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Live Countdown */}
          <div className="lg:col-span-7 space-y-4">
            <p className={`text-[13.5px] font-semibold flex items-center gap-2 ${tpl.ctaText}`}>
              <Clock className="w-4 h-4" strokeWidth={1.75} />
              <span>
                {countdown?.expired
                  ? tr(lang, 'موعد الانطلاق المسجّل', 'Date de départ enregistrée')
                  : tr(lang, 'العد التنازلي لانطلاق الرحلة', 'Compte à rebours avant le départ')}
              </span>
            </p>
            {countdown && !countdown.expired ? (
              <div className="grid grid-cols-4 gap-3 sm:gap-5 max-w-xl" dir="ltr">
                {[
                  { val: countdown.days, label: tr(lang, 'يوم', 'Jours') },
                  { val: countdown.hours, label: tr(lang, 'ساعة', 'Heures') },
                  { val: countdown.minutes, label: tr(lang, 'دقيقة', 'Min') },
                  { val: countdown.seconds, label: tr(lang, 'ثانية', 'Sec') },
                ].map((unit) => (
                  <div
                    key={unit.label}
                    className="border-s border-white/15 first:border-s-0 ps-3 sm:ps-5 first:ps-0"
                  >
                    <span className="block font-mono tabular-nums text-[2rem] sm:text-[2.75rem] font-bold leading-none text-[#FAF5EE]">
                      {String(unit.val).padStart(2, '0')}
                    </span>
                    <span className={`block text-xs sm:text-[13px] mt-1.5 font-medium ${tpl.darkBandMuted}`}>
                      {unit.label}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className={`text-lg font-medium ${tpl.darkBandMuted}`}>
                {tr(
                  lang,
                  `انطلق هذا البرنامج في ${offer.departureDate} — تواصل معنا لمعرفة المواعيد القادمة`,
                  `Départ prévu le ${offer.departureDate} — contactez-nous pour les prochaines dates`
                )}
              </p>
            )}
          </div>

          {/* Real Seat Availability & Registered Count (Zero PII) */}
          <div className="lg:col-span-5 lg:border-s lg:border-white/15 lg:ps-10 space-y-4">
            <div className="flex items-end justify-between gap-4">
              <div className="space-y-1">
                <p className={`text-[13px] font-medium flex items-center gap-1.5 ${tpl.darkBandMuted}`}>
                  <Users className="w-4 h-4" strokeWidth={1.75} />
                  <span>{tr(lang, 'المقاعد المتبقية', 'Places disponibles')}</span>
                </p>
                <p className="font-mono tabular-nums text-3xl font-bold text-[#FAF5EE]">
                  {availableSeats}
                  <span className={`text-lg font-normal ms-1.5 ${tpl.darkBandMuted}`}>
                    / {totalSeats}
                  </span>
                </p>
              </div>
              <div className="text-end space-y-1">
                <span className={`block text-[12.5px] ${tpl.darkBandMuted}`}>
                  {tr(lang, 'عدد المسجلين', 'Inscrits')}
                </span>
                <span className={`font-mono tabular-nums text-2xl font-bold ${tpl.ctaText}`}>
                  {computedRegistered}
                </span>
              </div>
            </div>

            <div className="h-2 rounded-full bg-white/12 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#B8935A] to-[#EAD5B0] transition-all duration-700"
                style={{ width: `${fillPct}%` }}
              />
            </div>
            <p className={`text-[12.5px] leading-relaxed ${tpl.darkBandMuted}`}>
              {availableSeats === 0
                ? tr(
                    lang,
                    'اكتملت المقاعد حالياً — أرسل طلبك لقائمة الانتظار أو الرحلات المشابهة',
                    'Complet actuellement — inscrivez-vous sur liste d’attente'
                  )
                : tr(
                    lang,
                    'الأرقام محدّثة مباشرة من نظام الحجوزات بالوكالة ولا يُثبّت المقعد إلا بعد تأكيد الموظف',
                    'Chiffres synchronisés avec les réservations de l’agence'
                  )}
            </p>
          </div>
        </div>
      </section>

      {/* =========================================================
          3. EDITORIAL OVERVIEW & SPECIFICATIONS
          ========================================================= */}
      <section className="py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <RevealOnScroll className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-3">
                <span className={`h-px w-10 ${tpl.accentLine}`} />
                <p className={`text-[14px] font-bold ${tpl.accentText}`}>
                  {tr(lang, 'نظرة عامة على الرحلة', 'Aperçu du voyage')}
                </p>
              </div>
              <h2
                className={`font-display font-extrabold leading-[1.18] ${tpl.headingText}`}
                style={{ fontSize: 'clamp(1.9rem, 3.6vw, 3rem)', textWrap: 'balance' }}
              >
                {tr(
                  lang,
                  `تجربة منظمة إلى ${destination}`,
                  `Un séjour organisé vers ${destination}`
                )}
              </h2>
              {description ? (
                <p className={`text-[17px] leading-[1.9] whitespace-pre-line max-w-2xl ${tpl.bodyText}`}>
                  {description}
                </p>
              ) : (
                <p className={`text-[16px] leading-relaxed max-w-2xl ${tpl.mutedText}`}>
                  {tr(
                    lang,
                    'برنامج رسمي من إعداد THORIYA VOYAGES بتنظيم دقيق ومتابعة شخصية طيلة فترة الرحلة.',
                    'Programme officiel élaboré par THORIYA VOYAGES avec accompagnement dédié.'
                  )}
                </p>
              )}
            </RevealOnScroll>

            <RevealOnScroll delay={0.08} className="lg:col-span-5">
              <dl className={`border-t ${hairlineBorder}`}>
                {[
                  {
                    icon: MapPin,
                    label: tr(lang, 'الوجهة', 'Destination'),
                    value: destination,
                  },
                  {
                    icon: Calendar,
                    label: tr(lang, 'تاريخ الذهاب والعودة', 'Dates du séjour'),
                    value: `${offer.departureDate} → ${offer.returnDate}`,
                    mono: true,
                  },
                  ...(durationText
                    ? [
                        {
                          icon: Clock,
                          label: tr(lang, 'مدة البرنامج', 'Durée'),
                          value: durationText,
                        },
                      ]
                    : []),
                  ...(hotelName
                    ? [
                        {
                          icon: Building2,
                          label: tr(lang, 'الإقامة الفندقية', 'Hébergement'),
                          value: hotelName,
                        },
                      ]
                    : []),
                  ...(roomOptions.length > 0
                    ? [
                        {
                          icon: BedDouble,
                          label: tr(lang, 'خيارات الغرف', 'Chambres'),
                          value: roomOptions
                            .slice(0, 4)
                            .map((r) => tr(lang, r.nameAr, r.nameFr || r.nameAr))
                            .join(' · '),
                        },
                      ]
                    : []),
                ].map((row) => (
                  <div
                    key={row.label}
                    className={`py-4 border-b ${hairlineBorder} flex items-start justify-between gap-4`}
                  >
                    <dt className={`text-[13.5px] font-medium inline-flex items-center gap-2 shrink-0 ${tpl.mutedText}`}>
                      <row.icon className={`w-4 h-4 ${tpl.accentText}`} strokeWidth={1.65} />
                      <span>{row.label}</span>
                    </dt>
                    <dd
                      className={`text-[14.5px] font-bold text-end ${tpl.headingText} ${
                        row.mono ? 'font-mono tabular-nums' : ''
                      }`}
                      dir={row.mono ? 'ltr' : undefined}
                    >
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </RevealOnScroll>
          </div>
        </div>
      </section>

      {/* =========================================================
          4. MULTI-IMAGE CINEMATIC GALLERY (UNIQUE IMAGES ONLY)
          ========================================================= */}
      {gallery.length > 0 && (
        <section id="offer-gallery" className={`py-20 lg:py-24 ${tpl.sectionAltBg}`}>
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-10">
            <RevealOnScroll className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2.5">
                <div className="inline-flex items-center gap-3">
                  <span className={`h-px w-10 ${tpl.accentLine}`} />
                  <p className={`text-[14px] font-bold ${tpl.accentText}`}>
                    {tr(lang, 'معرض الصور', 'Galerie photo')}
                  </p>
                </div>
                <h2
                  className={`font-display font-extrabold ${tpl.headingText}`}
                  style={{ fontSize: 'clamp(1.85rem, 3.2vw, 2.75rem)' }}
                >
                  {tr(lang, 'لقطات من تفاصيل الرحلة', 'Aperçu visuel du séjour')}
                </h2>
              </div>
              <p className={`text-sm font-mono tabular-nums ${tpl.mutedText}`}>
                {tr(
                  lang,
                  `${gallery.length} صورة · اضغط للتكبير`,
                  `${gallery.length} photo(s) · cliquer pour agrandir`
                )}
              </p>
            </RevealOnScroll>

            {gallery.length === 1 ? (
              <MaskReveal>
                <button
                  type="button"
                  onClick={() => setLightboxIdx(0)}
                  className="group relative block w-full aspect-[16/9] max-h-[600px] overflow-hidden rounded-[2rem] cursor-pointer text-start"
                >
                  <SafeOfferImage
                    src={gallery[0].url}
                    alt={tr(lang, gallery[0].captionAr || title, gallery[0].captionFr || title)}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div
                    className="absolute inset-0 pointer-events-none opacity-65"
                    style={{
                      background:
                        'linear-gradient(180deg, transparent 55%, rgba(18,2,4,0.75) 100%)',
                    }}
                  />
                </button>
              </MaskReveal>
            ) : tpl.galleryStyle === 'arched' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
                {gallery.map((item, idx) => (
                  <RevealOnScroll key={item.url} delay={(idx % 3) * 0.07}>
                    <button
                      type="button"
                      onClick={() => setLightboxIdx(idx)}
                      className={`group relative block w-full overflow-hidden cursor-pointer ${
                        idx === 0
                          ? 'aspect-[4/5] rounded-t-full rounded-b-[1.5rem]'
                          : 'aspect-[4/3] rounded-[1.75rem]'
                      }`}
                    >
                      <SafeOfferImage
                        src={item.url}
                        alt={tr(lang, item.captionAr || title, item.captionFr || title)}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                      {(item.captionAr || item.captionFr) && (
                        <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 to-transparent text-start text-[#FAF5EE] text-sm font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                          {tr(lang, item.captionAr || '', item.captionFr || item.captionAr || '')}
                        </div>
                      )}
                    </button>
                  </RevealOnScroll>
                ))}
              </div>
            ) : tpl.galleryStyle === 'panoramic' ? (
              <div className="space-y-5">
                <MaskReveal>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx(0)}
                    className="group relative block w-full aspect-[16/9] md:aspect-[21/9] overflow-hidden rounded-[2rem] cursor-pointer"
                  >
                    <SafeOfferImage
                      src={gallery[0].url}
                      alt={tr(lang, gallery[0].captionAr || title, gallery[0].captionFr || title)}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  </button>
                </MaskReveal>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {gallery.slice(1).map((item, idx) => (
                    <RevealOnScroll key={item.url} delay={(idx % 3) * 0.06}>
                      <button
                        type="button"
                        onClick={() => setLightboxIdx(idx + 1)}
                        className="group relative block w-full aspect-[16/10] overflow-hidden rounded-[1.5rem] cursor-pointer"
                      >
                        <SafeOfferImage
                          src={item.url}
                          alt={tr(lang, item.captionAr || title, item.captionFr || title)}
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                        />
                      </button>
                    </RevealOnScroll>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-5">
                {gallery.map((item, idx) => {
                  const isLead = idx === 0 && gallery.length >= 3;
                  const spanClass = isLead
                    ? 'lg:col-span-7 aspect-[16/10]'
                    : idx === 1 && gallery.length >= 3
                      ? 'lg:col-span-5 aspect-[16/10] lg:aspect-auto lg:h-full'
                      : 'lg:col-span-4 aspect-[4/3]';
                  return (
                    <RevealOnScroll
                      key={item.url}
                      delay={(idx % 3) * 0.06}
                      className={spanClass}
                    >
                      <button
                        type="button"
                        onClick={() => setLightboxIdx(idx)}
                        className="group relative block w-full h-full min-h-[220px] overflow-hidden rounded-[1.75rem] cursor-pointer"
                      >
                        <SafeOfferImage
                          src={item.url}
                          alt={tr(lang, item.captionAr || title, item.captionFr || title)}
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                        />
                        {(item.captionAr || item.captionFr) && (
                          <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 to-transparent text-start text-[#FAF5EE] text-sm font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                            {tr(lang, item.captionAr || '', item.captionFr || item.captionAr || '')}
                          </div>
                        )}
                      </button>
                    </RevealOnScroll>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* =========================================================
          5. OPTIONAL INTRO VIDEO SECTION
          ========================================================= */}
      {videoEmbed && (
        <section className="py-20 lg:py-24">
          <div className="max-w-5xl mx-auto px-5 sm:px-8 space-y-8">
            <RevealOnScroll className="text-center space-y-2.5">
              <p className={`text-[14px] font-bold inline-flex items-center gap-2 ${tpl.accentText}`}>
                <Play className="w-4 h-4 fill-current" strokeWidth={1.75} />
                <span>{tr(lang, 'فيديو تعريفي بالعرض', 'Vidéo de présentation')}</span>
              </p>
              <h2
                className={`font-display font-extrabold ${tpl.headingText}`}
                style={{ fontSize: 'clamp(1.75rem, 3vw, 2.5rem)' }}
              >
                {tr(lang, 'شاهد أجواء الرحلة قبل الحجز', 'Découvrez l’ambiance du séjour')}
              </h2>
            </RevealOnScroll>

            <div className="aspect-video w-full overflow-hidden rounded-[2rem] bg-black shadow-2xl border border-white/10">
              {videoEmbed.kind === 'iframe' ? (
                <iframe
                  src={videoEmbed.src}
                  title={title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              ) : (
                <video
                  src={videoEmbed.src}
                  poster={heroImage}
                  controls
                  playsInline
                  className="w-full h-full object-cover"
                />
              )}
            </div>
          </div>
        </section>
      )}

      {/* =========================================================
          6. DAY-BY-DAY ITINERARY TIMELINE
          ========================================================= */}
      {(sortedItinerary.length > 0 || programProse) && (
        <section id="offer-itinerary" className="py-20 lg:py-28">
          <div className="max-w-5xl mx-auto px-5 sm:px-8 space-y-12">
            <RevealOnScroll className="space-y-3">
              <div className="inline-flex items-center gap-3">
                <span className={`h-px w-10 ${tpl.accentLine}`} />
                <p className={`text-[14px] font-bold ${tpl.accentText}`}>
                  {tr(lang, 'تفاصيل البرنامج اليومي', 'Programme jour par jour')}
                </p>
              </div>
              <h2
                className={`font-display font-extrabold ${tpl.headingText}`}
                style={{ fontSize: 'clamp(1.9rem, 3.5vw, 3rem)' }}
              >
                {tr(lang, 'محطات رحلتك خطوة بخطوة', 'Les étapes de votre itinéraire')}
              </h2>
            </RevealOnScroll>

            {sortedItinerary.length > 0 ? (
              <div className={`border-t ${hairlineBorder}`}>
                {sortedItinerary.map((day, idx) => (
                  <RevealOnScroll key={`${day.day}-${idx}`} delay={(idx % 4) * 0.05}>
                    <div
                      className={`py-7 sm:py-8 border-b ${hairlineBorder} grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-8 items-start`}
                    >
                      <div className="md:col-span-3 flex items-baseline gap-3">
                        <span className={`font-mono tabular-nums text-[2rem] font-bold leading-none ${tpl.accentText}`}>
                          {String(day.day || idx + 1).padStart(2, '0')}
                        </span>
                        <span className={`text-sm font-semibold ${tpl.mutedText}`}>
                          {tr(lang, `اليوم ${day.day || idx + 1}`, `Jour ${day.day || idx + 1}`)}
                        </span>
                      </div>

                      <div className="md:col-span-9 space-y-2.5">
                        <h3 className={`font-display text-xl sm:text-2xl font-extrabold ${tpl.headingText}`}>
                          {tr(lang, day.titleAr, day.titleFr || day.titleAr)}
                        </h3>
                        {(day.descriptionAr || day.descriptionFr) && (
                          <p className={`text-[15.5px] leading-[1.8] whitespace-pre-line ${tpl.bodyText}`}>
                            {tr(lang, day.descriptionAr, day.descriptionFr || day.descriptionAr)}
                          </p>
                        )}
                        {day.imageUrl && (
                          <div className="pt-3">
                            <SafeOfferImage
                              src={day.imageUrl}
                              alt={tr(lang, day.titleAr, day.titleFr || day.titleAr)}
                              className="w-full sm:w-80 aspect-[16/10] object-cover rounded-2xl"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </RevealOnScroll>
                ))}
              </div>
            ) : (
              <div className={`border-t border-b py-8 ${hairlineBorder}`}>
                <p className={`text-[16.5px] leading-[1.9] whitespace-pre-line ${tpl.bodyText}`}>
                  {programProse}
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* =========================================================
          7. PRICING & ROOM OPTIONS
          ========================================================= */}
      <section id="offer-pricing" className={`py-20 lg:py-28 ${tpl.sectionAltBg}`}>
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
          <RevealOnScroll className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-3">
                <span className={`h-px w-10 ${tpl.accentLine}`} />
                <p className={`text-[14px] font-bold ${tpl.accentText}`}>
                  {tr(lang, 'الأسعار وخيارات الغرف', 'Tarifs & formules')}
                </p>
              </div>
              <h2
                className={`font-display font-extrabold ${tpl.headingText}`}
                style={{ fontSize: 'clamp(1.9rem, 3.5vw, 3rem)' }}
              >
                {tr(lang, 'اختر الصيغة الأنسب لرحلتك', 'Choisissez votre formule')}
              </h2>
            </div>
            <p className={`text-sm ${tpl.mutedText}`}>
              {tr(
                lang,
                'الأسعار بالدينار الجزائري للشخص الواحد وتُؤكَّد نهائياً عند مراجعة الطلب',
                'Tarifs indicatifs par personne en DA, confirmés lors de l’étude du dossier'
              )}
            </p>
          </RevealOnScroll>

          {roomOptions.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {roomOptions.map((opt, idx) => {
                const roomName = tr(lang, opt.nameAr, opt.nameFr || opt.nameAr);
                const roomNote = tr(lang, opt.noteAr || '', opt.noteFr || opt.noteAr || '');
                return (
                  <RevealOnScroll key={`${opt.nameAr}-${idx}`} delay={(idx % 3) * 0.06}>
                    <div
                      className={`h-full rounded-[1.75rem] border p-7 flex flex-col justify-between gap-6 transition-transform duration-300 hover:-translate-y-1 ${tpl.cardBg} ${tpl.cardBorder}`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-3">
                          <BedDouble className={`w-6 h-6 ${tpl.accentText}`} strokeWidth={1.6} />
                          {opt.beds && (
                            <span className={`text-xs font-semibold ${tpl.mutedText}`}>
                              {opt.beds}
                            </span>
                          )}
                        </div>
                        <h3 className={`font-display text-2xl font-extrabold ${tpl.headingText}`}>
                          {roomName}
                        </h3>
                        {roomNote && (
                          <p className={`text-[14.5px] leading-relaxed ${tpl.mutedText}`}>
                            {roomNote}
                          </p>
                        )}
                      </div>

                      <div className={`pt-5 border-t ${hairlineBorder} space-y-4`}>
                        <div>
                          <span className={`block text-xs ${tpl.mutedText}`}>
                            {tr(lang, 'السعر للشخص', 'Par personne')}
                          </span>
                          <span className={`font-mono tabular-nums text-[2rem] font-bold ${tpl.accentText}`}>
                            {formatDzd(opt.priceDzd || offer.priceDzd, lang)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => triggerRequest(roomName)}
                          disabled={previewMode}
                          className={`w-full py-3.5 rounded-xl font-bold text-sm transition-colors cursor-pointer disabled:opacity-75 disabled:cursor-default ${tpl.ctaBg}`}
                        >
                          {tr(lang, 'اختر واطلب هذه الصيغة', 'Demander cette formule')}
                        </button>
                      </div>
                    </div>
                  </RevealOnScroll>
                );
              })}
            </div>
          ) : (
            <div className={`rounded-[1.75rem] border p-8 flex flex-wrap items-center justify-between gap-6 ${tpl.cardBg} ${tpl.cardBorder}`}>
              <div>
                <span className={`block text-sm ${tpl.mutedText}`}>
                  {tr(lang, 'السعر الأساسي للشخص', 'Tarif de référence par personne')}
                </span>
                <span className={`font-mono tabular-nums text-4xl font-bold ${tpl.accentText}`}>
                  {formatDzd(lowestPrice, lang)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => triggerRequest('')}
                disabled={previewMode}
                className={`px-7 py-4 rounded-xl font-bold text-[15px] cursor-pointer transition-colors ${tpl.ctaBg}`}
              >
                {tr(lang, 'اطلب هذا العرض الآن (دون حساب)', 'Demander cette offre (sans compte)')}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* =========================================================
          8. INCLUSIONS, EXCLUSIONS, DOCUMENTS & BOOKING TERMS
          ========================================================= */}
      {(inclusions.length > 0 || exclusions.length > 0 || requiredDocs || bookingTerms) && (
        <section id="offer-terms" className="py-20 lg:py-28">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-16">
            {(inclusions.length > 0 || exclusions.length > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                {inclusions.length > 0 && (
                  <RevealOnScroll className="space-y-5">
                    <h3 className={`font-display text-2xl sm:text-3xl font-extrabold flex items-center gap-2.5 ${tpl.headingText}`}>
                      <CheckCircle2 className={`w-6 h-6 ${tpl.isDarkTheme ? 'text-[#89D9AB]' : 'text-[#175B3A]'}`} strokeWidth={1.75} />
                      <span>{tr(lang, 'يشمله السعر', 'Ce qui est inclus')}</span>
                    </h3>
                    <ul className={`border-t ${hairlineBorder}`}>
                      {inclusions.map((inc, i) => (
                        <li
                          key={i}
                          className={`py-3.5 border-b ${hairlineBorder} flex items-start gap-3 text-[15.5px] ${tpl.bodyText}`}
                        >
                          <Check className={`w-4 h-4 mt-1 shrink-0 ${tpl.isDarkTheme ? 'text-[#89D9AB]' : 'text-[#175B3A]'}`} strokeWidth={2.2} />
                          <span>{inc}</span>
                        </li>
                      ))}
                    </ul>
                  </RevealOnScroll>
                )}

                {exclusions.length > 0 && (
                  <RevealOnScroll delay={0.07} className="space-y-5">
                    <h3 className={`font-display text-2xl sm:text-3xl font-extrabold flex items-center gap-2.5 ${tpl.headingText}`}>
                      <Minus className={`w-6 h-6 ${tpl.mutedText}`} strokeWidth={1.75} />
                      <span>{tr(lang, 'غير مشمول في السعر', 'Non inclus')}</span>
                    </h3>
                    <ul className={`border-t ${hairlineBorder}`}>
                      {exclusions.map((exc, i) => (
                        <li
                          key={i}
                          className={`py-3.5 border-b ${hairlineBorder} flex items-start gap-3 text-[15.5px] ${tpl.mutedText}`}
                        >
                          <Minus className="w-4 h-4 mt-1 shrink-0 opacity-70" strokeWidth={2} />
                          <span>{exc}</span>
                        </li>
                      ))}
                    </ul>
                  </RevealOnScroll>
                )}
              </div>
            )}

            {(requiredDocs || bookingTerms) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {requiredDocs && (
                  <div className={`rounded-[1.75rem] border p-7 space-y-3 ${tpl.cardBg} ${tpl.cardBorder}`}>
                    <h3 className={`font-display text-xl font-extrabold flex items-center gap-2.5 ${tpl.headingText}`}>
                      <FileCheck2 className={`w-5 h-5 ${tpl.accentText}`} strokeWidth={1.75} />
                      <span>{tr(lang, 'الوثائق المطلوبة', 'Documents requis')}</span>
                    </h3>
                    <p className={`text-[15px] leading-relaxed whitespace-pre-line ${tpl.bodyText}`}>
                      {requiredDocs}
                    </p>
                  </div>
                )}

                {bookingTerms && (
                  <div className={`rounded-[1.75rem] border p-7 space-y-3 ${tpl.cardBg} ${tpl.cardBorder}`}>
                    <h3 className={`font-display text-xl font-extrabold flex items-center gap-2.5 ${tpl.headingText}`}>
                      <ShieldCheck className={`w-5 h-5 ${tpl.accentText}`} strokeWidth={1.75} />
                      <span>{tr(lang, 'شروط الحجز والدفع', 'Conditions de réservation')}</span>
                    </h3>
                    <p className={`text-[15px] leading-relaxed whitespace-pre-line ${tpl.bodyText}`}>
                      {bookingTerms}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* =========================================================
          9. FINAL CONVERSION BAND
          ========================================================= */}
      <section className={`relative overflow-hidden py-24 lg:py-28 ${tpl.darkBandBg}`}>
        <SafeOfferImage
          src={heroImage}
          alt={title}
          className="absolute inset-0 w-full h-full object-cover opacity-22"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(125deg, rgba(16,2,3,0.92) 0%, rgba(45,6,11,0.82) 55%, rgba(16,2,3,0.94) 100%)',
          }}
        />
        <div className="relative z-10 max-w-4xl mx-auto px-5 sm:px-8 text-center space-y-7">
          <BrandLogo className="w-16 h-16 mx-auto shadow-2xl" rounded="rounded-2xl" />
          <h2
            className="font-display font-extrabold text-[#FAF5EE] leading-[1.16]"
            style={{ fontSize: 'clamp(2rem, 4.4vw, 3.35rem)', textWrap: 'balance' }}
          >
            {tr(
              lang,
              'جاهز لحجز مكانك في هذه الرحلة؟',
              'Prêt à réserver votre place pour ce voyage ?'
            )}
          </h2>
          <p className="text-[16.5px] text-[#F0E1E3]/90 max-w-2xl mx-auto leading-relaxed">
            {tr(
              lang,
              'أرسل طلبك الآن بالاسم ورقم الهاتف فقط دون الحاجة لإنشاء حساب، وسيتواصل معك فريق ثريا للأسفار لتأكيد التفاصيل النهائية.',
              'Envoyez votre demande avec votre nom et téléphone uniquement, sans créer de compte. Notre équipe vous recontacte rapidement.'
            )}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
            <button
              type="button"
              onClick={() => triggerRequest('')}
              disabled={previewMode}
              className={`inline-flex items-center justify-center gap-2.5 px-8 py-4 min-h-[56px] rounded-xl font-bold text-[16px] shadow-xl transition-colors cursor-pointer disabled:opacity-80 disabled:cursor-default ${tpl.ctaBg}`}
            >
              <span>
                {tr(
                  lang,
                  'اطلب هذا العرض الآن (دون حساب)',
                  'Demander cette offre (sans compte)'
                )}
              </span>
              <ForwardIcon className="w-5 h-5" strokeWidth={2} />
            </button>

            <a
              href={whatsappInquiryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-6 py-4 min-h-[56px] rounded-xl border border-white/28 bg-white/10 hover:bg-white/18 text-[#FAF5EE] font-semibold text-[15px] transition-colors"
            >
              <MessageCircle className="w-5 h-5 text-[#9BE3B8]" strokeWidth={1.75} />
              <span>{tr(lang, 'واتساب مباشر', 'WhatsApp direct')}</span>
            </a>

            {!previewMode && (
              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                className="inline-flex items-center justify-center gap-2 px-5 py-4 min-h-[56px] rounded-xl border border-white/22 text-[#FAF5EE]/90 hover:text-[#FAF5EE] hover:bg-white/10 font-semibold text-sm transition-colors cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-4 h-4 text-[#9BE3B8]" strokeWidth={2.2} />
                    <span>{tr(lang, 'تم نسخ الرابط', 'Lien copié')}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" strokeWidth={1.75} />
                    <span>{tr(lang, 'مشاركة الرابط', 'Partager')}</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Gallery Lightbox Modal */}
      <AnimatePresence>
        {lightboxIdx !== null && gallery[lightboxIdx] && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="fixed inset-0 z-50 bg-black/94 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
            onClick={() => setLightboxIdx(null)}
            role="dialog"
            aria-modal="true"
          >
            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              className="absolute top-5 end-5 w-11 h-11 rounded-full bg-white/12 hover:bg-white/22 text-white flex items-center justify-center cursor-pointer"
              aria-label={tr(lang, 'إغلاق', 'Fermer')}
            >
              <X className="w-5 h-5" strokeWidth={2} />
            </button>

            {gallery.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIdx((lightboxIdx - 1 + gallery.length) % gallery.length);
                  }}
                  className="absolute start-4 sm:start-8 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/12 hover:bg-white/24 text-white flex items-center justify-center cursor-pointer"
                  aria-label={tr(lang, 'السابق', 'Précédent')}
                >
                  {lang === 'ar' ? (
                    <ChevronRight className="w-6 h-6" />
                  ) : (
                    <ChevronLeft className="w-6 h-6" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIdx((lightboxIdx + 1) % gallery.length);
                  }}
                  className="absolute end-4 sm:end-8 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/12 hover:bg-white/24 text-white flex items-center justify-center cursor-pointer"
                  aria-label={tr(lang, 'التالي', 'Suivant')}
                >
                  {lang === 'ar' ? (
                    <ChevronLeft className="w-6 h-6" />
                  ) : (
                    <ChevronRight className="w-6 h-6" />
                  )}
                </button>
              </>
            )}

            <div
              className="max-w-5xl w-full flex flex-col items-center gap-4"
              onClick={(e) => e.stopPropagation()}
            >
              <SafeOfferImage
                key={gallery[lightboxIdx].url}
                src={gallery[lightboxIdx].url}
                alt={tr(
                  lang,
                  gallery[lightboxIdx].captionAr || title,
                  gallery[lightboxIdx].captionFr || title
                )}
                loading="eager"
                className="max-h-[78vh] w-auto max-w-full rounded-2xl object-contain shadow-2xl"
              />
              <div className="flex items-center justify-between w-full max-w-3xl text-sm text-white/85 px-2">
                <span>
                  {tr(
                    lang,
                    gallery[lightboxIdx].captionAr || '',
                    gallery[lightboxIdx].captionFr || gallery[lightboxIdx].captionAr || ''
                  )}
                </span>
                <span className="font-mono tabular-nums shrink-0">
                  {lightboxIdx + 1} / {gallery.length}
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
