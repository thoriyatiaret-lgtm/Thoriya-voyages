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
  Calendar,
  CheckCircle2,
  Clock,
  Facebook,
  FileCheck2,
  Globe2,
  Hotel,
  Landmark,
  Layers,
  Map,
  MapPin,
  Menu,
  MessageCircle,
  MoonStar,
  Phone,
  PlaneTakeoff,
  Play,
  ShieldCheck,
  Smartphone,
  Star,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePublicAgencyData } from '../hooks/useAgencyData';
import {
  buildWhatsAppUrl,
  isSafeExternalUrl,
  OFFICIAL_FACEBOOK_URL,
} from '../lib/contact';
import { formatDzd } from '../lib/firebase';
import {
  DEFAULT_SERVICE_CATEGORIES,
  REQUEST_SERVICE_LABELS,
  tr,
} from '../lib/i18n';
import { getCategoryImage, HERO_SLIDES, TRAVEL_MEDIA } from '../lib/media';
import type {
  ServiceRequestType,
  TravelerExperience,
  TravelOffer,
} from '../types/models';
import { getOfferHeroImage, getOfferLowestPrice, getOfferTemplateDef } from '../lib/offerTemplates';
import { PortalLoginModal } from './PortalLoginModal';
import { ServiceRequestModal } from './ServiceRequestModal';
import { ThoriyaAssistant } from './ThoriyaAssistant';
import {
  LUXE_EASE,
  MaskReveal,
  ParallaxMedia,
  RevealOnScroll,
} from './ui/MotionPrimitives';
import { BrandLogo, Button, FeedbackBanner, Modal } from './ui/Primitives';

const SLIDE_DURATION_MS = 7500;

export function PublicWebsite({
  onEnterPortal,
  onOpenOffer,
  initialPortalToken,
  onClearPortalToken,
}: {
  onEnterPortal?: () => void;
  onOpenOffer?: (offerId: string) => void;
  initialPortalToken?: string | null;
  onClearPortalToken?: () => void;
}) {
  const {
    lang,
    toggleLang,
    firebaseUser,
    signingIn,
    authError,
    clearAuthError,
    isStaff,
  } = useAuth();
  const {
    offers,
    categories,
    agencySettings,
    assistantFaqs,
    experiences,
    reviews,
    loading,
  } = usePublicAgencyData();

  const reduced = useReducedMotion();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [slideIdx, setSlideIdx] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Service request modal (no login required)
  const [requestOpen, setRequestOpen] = useState(false);
  const [requestService, setRequestService] = useState<ServiceRequestType>('umrah');
  const [requestOffer, setRequestOffer] = useState<TravelOffer | null>(null);

  // Customer portal login & confirmed-booking activation modal
  const [portalModalOpen, setPortalModalOpen] = useState(Boolean(initialPortalToken));

  useEffect(() => {
    if (initialPortalToken) {
      setPortalModalOpen(true);
    }
  }, [initialPortalToken]);

  // Experience lightbox
  const [activeExp, setActiveExp] = useState<TravelerExperience | null>(null);

  const heroRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroParallaxY = useTransform(scrollYProgress, [0, 1], ['0%', '18%']);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.92], [1, 0.25]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, SLIDE_DURATION_MS);
    return () => window.clearInterval(timer);
  }, []);

  const displayCategories = useMemo(() => {
    if (categories.length > 0) return categories;
    return DEFAULT_SERVICE_CATEGORIES.map((c) => ({
      ...c,
      active: true,
      createdBy: 'system',
    }));
  }, [categories]);

  const filteredOffers = useMemo(() => {
    if (selectedCategory === 'all') return offers;
    return offers.filter((o) => o.categoryId === selectedCategory);
  }, [offers, selectedCategory]);

  const avgRating = useMemo(() => {
    if (reviews.length === 0) return null;
    const sum = reviews.reduce((acc, r) => acc + (r.rating || 0), 0);
    return (sum / reviews.length).toFixed(1);
  }, [reviews]);

  const facebookUrl = isSafeExternalUrl(agencySettings?.facebookUrl)
    ? agencySettings!.facebookUrl!
    : OFFICIAL_FACEBOOK_URL;

  const whatsappDirectUrl = buildWhatsAppUrl(
    agencySettings?.whatsapp || agencySettings?.phone,
    tr(
      lang,
      'مرحباً وكالة THORIYA VOYAGES، أود الاستفسار عن خدماتكم وعروضكم',
      'Bonjour THORIYA VOYAGES, je souhaite me renseigner sur vos services et offres'
    )
  );

  const activeSlide = HERO_SLIDES[slideIdx];
  const DirectionalArrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  const openServiceRequest = (svc: ServiceRequestType, offer: TravelOffer | null = null) => {
    setMobileMenuOpen(false);
    setRequestService(svc);
    setRequestOffer(offer);
    setRequestOpen(true);
  };

  const mapCategoryToRequestType = (catId: string): ServiceRequestType => {
    if (catId === 'umrah_hajj') return 'umrah';
    if (catId === 'international') return 'international';
    if (catId === 'domestic') return 'domestic';
    if (catId === 'flights') return 'flights';
    if (catId === 'hotels') return 'hotels';
    if (catId === 'visas') return 'visas';
    return 'other';
  };

  const jumpToOffers = (catId: string) => {
    setSelectedCategory(catId);
    const el = document.getElementById('offers');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const showCcp = agencySettings?.ccpEnabled !== false;
  const showBaridi = agencySettings?.baridimobEnabled !== false;
  const showReviewsSection = agencySettings?.reviewsEnabled !== false;

  const navLinks = [
    { href: '#services', label: tr(lang, 'الخدمات', 'Services') },
    { href: '#umrah', label: tr(lang, 'العمرة والحج', 'Omra & Hajj') },
    { href: '#istanbul', label: tr(lang, 'إسطنبول', 'Istanbul') },
    { href: '#offers', label: tr(lang, 'العروض', 'Offres') },
    ...(showReviewsSection
      ? [{ href: '#experiences', label: tr(lang, 'تجارب المسافرين', 'Expériences') }]
      : []),
  ];

  const customCategories = categories.filter(
    (c) =>
      ![
        'umrah_hajj',
        'international',
        'domestic',
        'flights',
        'hotels',
        'visas',
      ].includes(c.id)
  );

  return (
    <div id="top" className="min-h-screen bg-[#FAF6F1] text-[#1C080A] flex flex-col overflow-x-clip">
      {/* =========================================================
          TOP NAVIGATION — Single-Row Adaptive Glass Header + Mobile Drawer
          ========================================================= */}
      <header
        className={`fixed top-0 inset-x-0 z-40 transition-all duration-300 ${
          scrolled
            ? 'bg-[#FAF6F1]/96 backdrop-blur-xl border-b border-[#E5DACD] shadow-[0_6px_28px_-18px_rgba(20,2,4,0.35)] text-[#1C080A]'
            : 'bg-gradient-to-b from-[#140203]/86 via-[#140203]/42 to-transparent text-[#FAF5EE]'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-20 flex items-center justify-between gap-4">
          {/* Zone 1: Brand Lockup */}
          <a href="#top" className="flex items-center gap-3 shrink-0 group">
            <BrandLogo className="w-10 h-10 sm:w-11 sm:h-11" rounded="rounded-xl" />
            <span
              className={`font-display text-lg sm:text-[1.35rem] font-extrabold tracking-tight whitespace-nowrap transition-colors ${
                scrolled ? 'text-[#4A070D]' : 'text-[#FAF5EE]'
              }`}
            >
              THORIYA VOYAGES
            </span>
          </a>

          {/* Zone 2: Clean Navigation Links */}
          <nav
            className={`hidden lg:flex items-center gap-7 text-[15px] font-semibold ${
              scrolled ? 'text-[#482E31]' : 'text-[#FAF5EE]/92'
            }`}
          >
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className={`whitespace-nowrap transition-colors ${
                  scrolled ? 'hover:text-[#630A13]' : 'hover:text-[#D8BE90]'
                }`}
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* Zone 3: Language + Primary Action + Mobile Trigger */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              className={`inline-flex items-center justify-center px-3 py-2 min-h-[42px] rounded-xl text-[13px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                scrolled
                  ? 'text-[#482E31] hover:bg-[#EFE7DD]'
                  : 'text-[#FAF5EE] hover:bg-white/15'
              }`}
            >
              {lang === 'ar' ? 'FR' : 'AR'}
            </button>

            <button
              type="button"
              onClick={() => openServiceRequest('umrah')}
              className={`hidden sm:inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-xl text-[14px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                scrolled
                  ? 'bg-[#630A13] text-[#FAF5EE] hover:bg-[#4A070D]'
                  : 'bg-[#FAF5EE]/14 text-[#FAF5EE] border border-white/25 backdrop-blur-md hover:bg-white/24'
              }`}
            >
              {tr(lang, 'طلب خدمة', 'Demander')}
            </button>

            {firebaseUser ? (
              <Button variant="brass" size="sm" onClick={onEnterPortal} className="hidden sm:inline-flex">
                {isStaff
                  ? tr(lang, 'لوحة الإدارة', 'Administration')
                  : tr(lang, 'حسابي', 'Mon espace')}
              </Button>
            ) : (
              <div className="hidden sm:flex flex-col items-end">
                <Button
                  variant={scrolled ? 'secondary' : 'brass'}
                  size="sm"
                  onClick={() => setPortalModalOpen(true)}
                  disabled={signingIn}
                >
                  {tr(lang, 'بوابة الزبون', 'Portail client')}
                </Button>
                <span
                  className={`text-[10.5px] font-medium mt-0.5 leading-none whitespace-nowrap ${
                    scrolled ? 'text-[#6C5356]' : 'text-[#EAD5B0]/90'
                  }`}
                >
                  {tr(lang, 'للحجوزات المؤكدة فقط', 'Réservation confirmée')}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={tr(lang, 'فتح القائمة', 'Ouvrir le menu')}
              className={`lg:hidden w-11 h-11 rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                scrolled
                  ? 'text-[#4A070D] hover:bg-[#EFE7DD]'
                  : 'text-[#FAF5EE] bg-white/10 hover:bg-white/20'
              }`}
            >
              <Menu className="w-5 h-5" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-[#140203]/72 backdrop-blur-sm"
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.div
              initial={{ x: lang === 'ar' ? 300 : -300 }}
              animate={{ x: 0 }}
              exit={{ x: lang === 'ar' ? 300 : -300 }}
              transition={{ duration: 0.3, ease: LUXE_EASE }}
              className="relative z-10 w-[300px] max-w-[85vw] h-full tv-wine-surface text-[#FAF5EE] flex flex-col justify-between p-6 shadow-2xl"
            >
              <div className="space-y-8">
                <div className="flex items-center justify-between gap-3 pb-5 border-b border-white/12">
                  <div className="flex items-center gap-3">
                    <BrandLogo className="w-11 h-11" rounded="rounded-xl" />
                    <div>
                      <p className="font-display text-lg font-extrabold leading-none">THORIYA</p>
                      <p className="text-xs text-[#D8BE90] mt-1">
                        {tr(lang, 'تيارت · الجزائر', 'Tiaret · Algérie')}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-[#E8CDD0] hover:bg-white/10 cursor-pointer"
                    aria-label="Close menu"
                  >
                    <X className="w-5 h-5" strokeWidth={1.75} />
                  </button>
                </div>

                <nav className="flex flex-col space-y-1.5">
                  {navLinks.map((link) => (
                    <a
                      key={link.href}
                      href={link.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="px-4 py-3.5 rounded-xl text-[16px] font-semibold text-[#FAF5EE]/90 hover:bg-white/10 hover:text-[#D8BE90] transition-colors"
                    >
                      {link.label}
                    </a>
                  ))}
                </nav>
              </div>

              <div className="space-y-3 pt-5 border-t border-white/12">
                <Button
                  variant="brass"
                  size="lg"
                  className="w-full"
                  onClick={() => openServiceRequest('umrah')}
                >
                  {tr(lang, 'اطلب خدمة الآن', 'Demander un service')}
                </Button>
                {firebaseUser ? (
                  <Button
                    variant="secondary"
                    size="md"
                    className="w-full bg-white/10 text-[#FAF5EE] border-white/20 hover:bg-white/20"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onEnterPortal?.();
                    }}
                  >
                    {isStaff
                      ? tr(lang, 'لوحة الإدارة', 'Administration')
                      : tr(lang, 'حسابي', 'Mon espace')}
                  </Button>
                ) : (
                  <div className="space-y-2">
                    <Button
                      variant="secondary"
                      size="md"
                      className="w-full bg-white/10 text-[#FAF5EE] border-white/20 hover:bg-white/20"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        setPortalModalOpen(true);
                      }}
                      disabled={signingIn}
                    >
                      {tr(lang, 'بوابة الزبون', 'Portail client')}
                    </Button>
                    <p className="text-[12px] text-[#EAD5B0]/85 text-center leading-relaxed px-2">
                      {tr(
                        lang,
                        'مخصصة للزبائن الذين لديهم حجز مؤكد لدى الوكالة',
                        'Réservé aux clients ayant une réservation confirmée'
                      )}
                    </p>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* =========================================================
          1. FULL-SCREEN CINEMATIC OPENING (100svh + Ken Burns)
          ========================================================= */}
      <section
        ref={heroRef}
        className="relative min-h-[100svh] flex flex-col justify-end overflow-hidden bg-[#140203] text-[#FAF5EE]"
      >
        <motion.div
          style={reduced ? undefined : { y: heroParallaxY, opacity: heroOpacity }}
          className="absolute inset-0"
        >
          <AnimatePresence mode="wait">
            <motion.img
              key={activeSlide.id}
              src={activeSlide.image}
              alt={tr(lang, activeSlide.labelAr, activeSlide.labelFr)}
              initial={reduced ? false : { opacity: 0.25 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0.15 }}
              transition={{ duration: reduced ? 0 : 1.15, ease: LUXE_EASE }}
              className={`absolute inset-0 w-full h-full object-cover ${activeSlide.objectPosition} tv-ken-burns`}
            />
          </AnimatePresence>
        </motion.div>

        {/* Rich Multi-Layer Wine Contrast Scrim */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(20,2,3,0.62) 0%, rgba(20,2,3,0.2) 38%, rgba(20,2,3,0.78) 76%, rgba(20,2,3,0.96) 100%)',
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              lang === 'ar'
                ? 'radial-gradient(circle at 82% 38%, rgba(115,13,23,0.42), transparent 58%)'
                : 'radial-gradient(circle at 18% 38%, rgba(115,13,23,0.42), transparent 58%)',
          }}
        />

        <div className="relative z-10 max-w-7xl w-full mx-auto px-5 sm:px-8 pt-36 pb-10 lg:pb-14 space-y-8">
          {authError && (
            <div className="max-w-xl">
              <FeedbackBanner type="error" message={authError} onClose={clearAuthError} />
            </div>
          )}

          <div className="max-w-4xl space-y-6">
            <motion.div
              key={`kicker-${activeSlide.id}`}
              initial={reduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: LUXE_EASE }}
              className="inline-flex items-center gap-3.5"
            >
              <BrandLogo className="w-12 h-12 sm:w-14 sm:h-14" rounded="rounded-2xl" />
              <span className="h-px w-8 bg-[#D8BE90]/85" />
              <span className="text-[14.5px] sm:text-[15.5px] font-semibold text-[#EAD5B0]">
                {tr(lang, activeSlide.kickerAr, activeSlide.kickerFr)}
              </span>
            </motion.div>

            <motion.h1
              key={`title-${activeSlide.id}`}
              initial={reduced ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: LUXE_EASE, delay: 0.06 }}
              className="font-display font-extrabold leading-[1.12] text-[#FAF5EE] drop-shadow-sm"
              style={{ fontSize: 'clamp(2.5rem, 6.2vw, 5.1rem)' }}
            >
              {tr(lang, activeSlide.titleAr, activeSlide.titleFr)}
            </motion.h1>

            <motion.p
              key={`sub-${activeSlide.id}`}
              initial={reduced ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.78, ease: LUXE_EASE, delay: 0.14 }}
              className="text-base sm:text-xl text-[#F2E4E6]/92 max-w-2xl leading-[1.8]"
            >
              {tr(lang, activeSlide.subtitleAr, activeSlide.subtitleFr)}
            </motion.p>

            <motion.div
              initial={reduced ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, ease: LUXE_EASE, delay: 0.22 }}
              className="flex flex-wrap items-center gap-3.5 pt-2"
            >
              <button
                type="button"
                onClick={() => openServiceRequest('umrah')}
                className="inline-flex items-center gap-2.5 px-8 py-3.5 min-h-[56px] rounded-xl bg-gradient-to-l from-[#B8935A] to-[#D8BE90] text-[#1A0204] text-[15.5px] font-extrabold shadow-[0_14px_32px_-12px_rgba(184,147,90,0.65)] hover:brightness-105 transition-all cursor-pointer"
              >
                <span>{tr(lang, 'اطلب خدمة الآن', 'Demander un service')}</span>
                <DirectionalArrow className="w-5 h-5" strokeWidth={2} />
              </button>

              <a
                href="#offers"
                className="inline-flex items-center gap-2.5 px-7 py-3.5 min-h-[56px] rounded-xl bg-[#630A13]/88 hover:bg-[#7D0E19] border border-[#D8BE90]/35 text-[#FAF5EE] text-[15.5px] font-bold shadow-xl transition-all"
              >
                <span>{tr(lang, 'اكتشف العروض', 'Découvrir les offres')}</span>
              </a>

              <a
                href={whatsappDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3.5 min-h-[56px] rounded-xl tv-glass-dark text-[#FAF5EE] text-[15px] font-semibold hover:bg-white/15 transition-colors"
              >
                <MessageCircle className="w-5 h-5 text-[#4FD191]" strokeWidth={1.75} />
                <span>{tr(lang, 'واتساب', 'WhatsApp')}</span>
              </a>
            </motion.div>
          </div>

          {/* Animated Slide Selector with Progress Fill */}
          <div className="pt-6 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="grid grid-cols-3 sm:flex items-center gap-4 sm:gap-8 w-full sm:w-auto">
              {HERO_SLIDES.map((s, idx) => {
                const isActive = idx === slideIdx;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSlideIdx(idx)}
                    className={`relative text-start pb-3 transition-colors cursor-pointer ${
                      isActive ? 'text-[#FAF5EE]' : 'text-[#FAF5EE]/60 hover:text-[#FAF5EE]/90'
                    }`}
                  >
                    <span className="font-mono text-xs text-[#D8BE90] me-1.5 sm:me-2">
                      0{idx + 1}
                    </span>
                    <span className="text-[13.5px] sm:text-[15px] font-bold whitespace-nowrap">
                      {tr(lang, s.labelAr, s.labelFr)}
                    </span>
                    <span className="absolute bottom-0 inset-x-0 h-[2px] bg-white/15 rounded-full overflow-hidden">
                      {isActive && (
                        <motion.span
                          key={`prog-${s.id}-${slideIdx}`}
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{
                            duration: reduced ? 0 : SLIDE_DURATION_MS / 1000,
                            ease: 'linear',
                          }}
                          style={{ transformOrigin: lang === 'ar' ? 'right' : 'left' }}
                          className="block w-full h-full bg-[#D8BE90]"
                        />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            <a
              href="#services"
              className="hidden sm:inline-flex items-center gap-2 text-[14px] font-semibold text-[#EAD5B0] hover:text-[#FAF5EE] transition-colors whitespace-nowrap"
            >
              <span>{tr(lang, 'استكشف الخدمات', 'Explorer nos services')}</span>
              <DirectionalArrow className="w-4 h-4" strokeWidth={1.75} />
            </a>
          </div>
        </div>
      </section>

      {/* =========================================================
          2. AGENCY SERVICES — Asymmetric Editorial Bento Grid
          ========================================================= */}
      <section id="services" className="bg-white py-20 lg:py-28 border-b border-[#EAE1D7]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
          <RevealOnScroll>
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-2xl space-y-3">
                <div className="inline-flex items-center gap-3">
                  <span className="h-px w-10 bg-[#8C111C]" />
                  <p className="text-[14.5px] font-bold text-[#8C111C]">
                    {tr(lang, 'خدمات متكاملة', 'Services sur mesure')}
                  </p>
                </div>
                <h2
                  className="font-display font-extrabold text-[#1C080A] leading-[1.15]"
                  style={{ fontSize: 'clamp(2.1rem, 4vw, 3.35rem)' }}
                >
                  {tr(lang, 'كل ما تحتاجه لرحلتك بطلب مباشر', 'Tout pour votre voyage en une demande')}
                </h2>
              </div>
              <p className="text-[16px] text-[#6C5356] max-w-md leading-relaxed">
                {tr(
                  lang,
                  'اختر الخدمة وأرسل تفاصيلك دون إنشاء حساب ليتواصل معك فريقنا مباشرة بالخيارات الأنسب',
                  'Choisissez votre service sans créer de compte pour recevoir une réponse rapide par téléphone ou WhatsApp'
                )}
              </p>
            </div>
          </RevealOnScroll>

          {/* Asymmetric Bento Grid — Varied Visual Rhythm (no repetitive clones) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5">
            {/* 01: Featured Deep-Wine Umrah Card */}
            <RevealOnScroll className="lg:col-span-5">
              <button
                type="button"
                onClick={() => openServiceRequest('umrah')}
                className="relative w-full h-full min-h-[290px] text-start rounded-[1.85rem] overflow-hidden tv-wine-surface text-[#FAF5EE] p-8 flex flex-col justify-between gap-8 group cursor-pointer shadow-[0_24px_56px_-26px_rgba(74,7,13,0.55)] border border-[#D8BE90]/25"
              >
                <img
                  src={TRAVEL_MEDIA.kaabaArch}
                  alt={tr(lang, 'برامج العمرة', 'Omra')}
                  className="absolute inset-0 w-full h-full object-cover opacity-22 transition-transform duration-700 group-hover:scale-105"
                />
                <div className="relative z-10 flex items-start justify-between gap-4">
                  <div className="w-13 h-13 rounded-2xl bg-[#D8BE90]/18 border border-[#D8BE90]/35 text-[#EAD5B0] flex items-center justify-center">
                    <MoonStar className="w-6 h-6" strokeWidth={1.75} />
                  </div>
                  <span className="font-mono text-sm font-bold text-[#D8BE90]/80">01</span>
                </div>
                <div className="relative z-10 space-y-3">
                  <h3 className="font-display text-3xl font-extrabold text-[#FAF5EE]">
                    {tr(lang, 'العمرة', 'Omra')}
                  </h3>
                  <p className="text-[15px] text-[#F2E4E6]/88 leading-relaxed max-w-sm">
                    {tr(
                      lang,
                      'برامج عمرة منظمة بإقامة مختارة قرب الحرمين ومرافقة صادقة طوال الرحلة',
                      'Programmes Omra organisés près des Lieux Saints avec accompagnement constant'
                    )}
                  </p>
                  <span className="inline-flex items-center gap-2 pt-2 text-[14.5px] font-bold text-[#D8BE90] group-hover:gap-3 transition-all">
                    <span>{tr(lang, 'اطلب عرض عمرة', 'Demander un séjour')}</span>
                    <DirectionalArrow className="w-4 h-4" strokeWidth={2} />
                  </span>
                </div>
              </button>
            </RevealOnScroll>

            {/* 02: Hajj Editorial Ivory-Gold Card */}
            <RevealOnScroll delay={0.05} className="lg:col-span-3">
              <button
                type="button"
                onClick={() => openServiceRequest('hajj')}
                className="w-full h-full min-h-[290px] text-start rounded-[1.85rem] bg-[#FBF4E8] border border-[#E6D1AA] p-7 flex flex-col justify-between gap-6 group cursor-pointer hover:border-[#B8935A] transition-all"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#630A13] text-[#EAD5B0] flex items-center justify-center">
                    <Landmark className="w-6 h-6" strokeWidth={1.75} />
                  </div>
                  <span className="font-mono text-sm font-bold text-[#A58145]">02</span>
                </div>
                <div className="space-y-2.5">
                  <h3 className="font-display text-2xl font-extrabold text-[#1C080A]">
                    {tr(lang, 'الحج', 'Hajj')}
                  </h3>
                  <p className="text-[14.5px] text-[#5C4537] leading-relaxed">
                    {tr(
                      lang,
                      'تأطير إداري وديني متكامل لموسم الحج وفق التنظيمات الرسمية',
                      'Encadrement administratif et religieux complet selon la réglementation'
                    )}
                  </p>
                  <span className="inline-flex items-center gap-2 pt-2 text-[14px] font-bold text-[#630A13] group-hover:gap-3 transition-all">
                    <span>{tr(lang, 'اطلب الخدمة', 'Demander')}</span>
                    <DirectionalArrow className="w-4 h-4" strokeWidth={2} />
                  </span>
                </div>
              </button>
            </RevealOnScroll>

            {/* 03: International Trips Tall Accent Card */}
            <RevealOnScroll delay={0.1} className="lg:col-span-4">
              <button
                type="button"
                onClick={() => openServiceRequest('international')}
                className="relative w-full h-full min-h-[290px] text-start rounded-[1.85rem] overflow-hidden bg-[#1B0305] text-[#FAF5EE] p-7 flex flex-col justify-between gap-6 group cursor-pointer shadow-lg"
              >
                <img
                  src={TRAVEL_MEDIA.istanbulOrtakoy}
                  alt={tr(lang, 'الرحلات الدولية', 'Voyages Internationaux')}
                  className="absolute inset-0 w-full h-full object-cover opacity-38 transition-transform duration-700 group-hover:scale-105"
                />
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(20,2,3,0.45) 0%, rgba(20,2,3,0.9) 100%)',
                  }}
                />
                <div className="relative z-10 flex items-start justify-between gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-white/12 border border-white/20 text-[#FAF5EE] flex items-center justify-center backdrop-blur-sm">
                    <Globe2 className="w-6 h-6" strokeWidth={1.75} />
                  </div>
                  <span className="font-mono text-sm font-bold text-[#D8BE90]">03</span>
                </div>
                <div className="relative z-10 space-y-2.5">
                  <h3 className="font-display text-2xl font-extrabold text-[#FAF5EE]">
                    {tr(lang, 'الرحلات الدولية', 'Voyages Internationaux')}
                  </h3>
                  <p className="text-[14.5px] text-[#F2E4E6]/88 leading-relaxed">
                    {tr(
                      lang,
                      'إسطنبول وتركيا ووجهات عالمية مختارة بعناية ومرونة في التواريخ',
                      'Istanbul, Turquie et destinations mondiales choisies avec soin'
                    )}
                  </p>
                  <span className="inline-flex items-center gap-2 pt-2 text-[14px] font-bold text-[#D8BE90] group-hover:gap-3 transition-all">
                    <span>{tr(lang, 'اطلب رحلة', 'Demander')}</span>
                    <DirectionalArrow className="w-4 h-4" strokeWidth={2} />
                  </span>
                </div>
              </button>
            </RevealOnScroll>

            {/* 04–07: Crisp Balanced Second Row */}
            {[
              {
                id: 'domestic' as ServiceRequestType,
                num: '04',
                Icon: Map,
                titleAr: 'الرحلات الداخلية',
                titleFr: 'Voyages Nationaux',
                descAr: 'تُضاف البرامج الداخلية فور اعتمادها ويمكنك إرسال طلب مخصص',
                descFr: 'Nos séjours nationaux seront publiés dès leur ouverture',
              },
              {
                id: 'flights' as ServiceRequestType,
                num: '05',
                Icon: PlaneTakeoff,
                titleAr: 'تذاكر الطيران',
                titleFr: 'Billets d’avion',
                descAr: 'ذهاب أو ذهاب وعودة مع اقتراح أنسب شركة وتوقيت لسفرك',
                descFr: 'Aller simple ou aller-retour toutes compagnies aériennes',
              },
              {
                id: 'hotels' as ServiceRequestType,
                num: '06',
                Icon: BedDouble,
                titleAr: 'حجوزات الفنادق',
                titleFr: 'Réservations d’hôtels',
                descAr: 'حدد المدينة والميزانية واترك لفريقنا اقتراح الإقامة المناسبة',
                descFr: 'Indiquez ville et budget pour recevoir nos meilleures options',
              },
              {
                id: 'visas' as ServiceRequestType,
                num: '07',
                Icon: FileCheck2,
                titleAr: 'التأشيرات والفيزا',
                titleFr: 'Visas Touristiques',
                descAr: 'مرافقة واضحة في تحضير الملف وتوضيح الوثائق المطلوبة',
                descFr: 'Accompagnement rigoureux pour constituer votre dossier visa',
              },
            ].map((svc, idx) => (
              <RevealOnScroll key={svc.id} delay={idx * 0.04} className="lg:col-span-3">
                <button
                  type="button"
                  onClick={() => openServiceRequest(svc.id)}
                  className="w-full h-full min-h-[225px] text-start bg-[#FAF6F1] border border-[#E5DACD] rounded-[1.75rem] p-6 flex flex-col justify-between gap-6 group cursor-pointer hover:bg-white hover:border-[#8C111C]/40 hover:shadow-[0_18px_40px_-24px_rgba(74,7,13,0.3)] transition-all"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-white border border-[#EAE1D7] text-[#630A13] group-hover:bg-[#630A13] group-hover:text-[#FAF5EE] group-hover:border-[#630A13] flex items-center justify-center transition-colors">
                      <svc.Icon className="w-5.5 h-5.5" strokeWidth={1.75} />
                    </div>
                    <span className="font-mono text-xs font-bold text-[#9A8386]">{svc.num}</span>
                  </div>
                  <div className="space-y-2">
                    <h3 className="font-display text-[1.35rem] font-extrabold text-[#1C080A]">
                      {tr(lang, svc.titleAr, svc.titleFr)}
                    </h3>
                    <p className="text-[14px] text-[#6C5356] leading-relaxed">
                      {tr(lang, svc.descAr, svc.descFr)}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-2 text-[13.5px] font-bold text-[#630A13] group-hover:gap-3 transition-all">
                    <span>{tr(lang, 'اطلب الخدمة', 'Demander')}</span>
                    <DirectionalArrow className="w-4 h-4" strokeWidth={2} />
                  </span>
                </button>
              </RevealOnScroll>
            ))}

            {/* Custom categories added dynamically by Admin */}
            {customCategories.map((cat) => (
              <div key={cat.id} className="lg:col-span-3">
                <button
                  type="button"
                  onClick={() => openServiceRequest('other')}
                  className="w-full h-full min-h-[225px] text-start bg-[#FAF6F1] border border-[#E5DACD] rounded-[1.75rem] p-6 flex flex-col justify-between gap-6 group cursor-pointer hover:bg-white hover:border-[#8C111C]/40 transition-all"
                >
                  <div className="w-12 h-12 rounded-2xl bg-white border border-[#EAE1D7] text-[#630A13] flex items-center justify-center">
                    <Layers className="w-5.5 h-5.5" strokeWidth={1.75} />
                  </div>
                  <div className="space-y-2">
                    <h3 className="font-display text-[1.35rem] font-extrabold text-[#1C080A]">
                      {tr(lang, cat.nameAr, cat.nameFr)}
                    </h3>
                    <p className="text-[14px] text-[#6C5356] leading-relaxed">
                      {tr(lang, cat.descriptionAr || '', cat.descriptionFr || '')}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-2 text-[13.5px] font-bold text-[#630A13]">
                    <span>{tr(lang, 'اطلب الخدمة', 'Demander')}</span>
                    <DirectionalArrow className="w-4 h-4" strokeWidth={2} />
                  </span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =========================================================
          3. DEDICATED MAKKAH & UMRAH SHOWCASE (MaskReveal + Parallax)
          ========================================================= */}
      <section id="umrah" className="bg-[#FAF6F1] py-24 lg:py-32 border-b border-[#EAE1D7]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            <div className="lg:col-span-5 space-y-7">
              <RevealOnScroll>
                <div className="inline-flex items-center gap-3">
                  <span className="h-px w-10 bg-[#8C111C]" />
                  <p className="text-[14.5px] font-bold text-[#8C111C]">
                    {tr(lang, 'برامج العمرة والحج', 'Omra & Hajj')}
                  </p>
                </div>
                <h2
                  className="font-display font-extrabold text-[#1C080A] leading-[1.15] mt-4"
                  style={{ fontSize: 'clamp(2.2rem, 4.2vw, 3.55rem)' }}
                >
                  {tr(
                    lang,
                    'سكينة الحرمين وتنظيم يليق برحلة العمر',
                    'La quiétude des Lieux Saints organisée avec dignité'
                  )}
                </h2>
                <p className="text-[16.5px] text-[#4E3538] leading-[1.85] mt-5">
                  {tr(
                    lang,
                    'نعتني بكل تفاصيل رحلتك الإيمانية إلى مكة المكرمة والمدينة المنورة من إعداد الملف والتأشيرة واختيار الفنادق القريبة من الحرم حتى المرافقة الميدانية الهادئة',
                    'Nous prenons soin de chaque étape de votre séjour spirituel à La Mecque et Médine : dossier, visa, hébergement proche du Haram et encadrement attentif'
                  )}
                </p>

                <div className="mt-8 divide-y divide-[#E5DACD] border-y border-[#E5DACD]">
                  {[
                    {
                      Icon: Hotel,
                      text: tr(
                        lang,
                        'فنادق مختارة على مقربة من المسجد الحرام والمسجد النبوي',
                        'Hôtels sélectionnés à proximité immédiate des deux Saintes Mosquées'
                      ),
                    },
                    {
                      Icon: ShieldCheck,
                      text: tr(
                        lang,
                        'مرافقة دينية وإدارية متواصلة طوال أيام البرنامج',
                        'Accompagnement religieux et administratif durant tout le séjour'
                      ),
                    },
                    {
                      Icon: Wallet,
                      text: tr(
                        lang,
                        'خيارات غرف مرنة ودفع موثق عبر CCP أو BaridiMob',
                        'Formules flexibles et paiements vérifiés via CCP ou BaridiMob'
                      ),
                    },
                  ].map(({ Icon, text }, i) => (
                    <div key={i} className="flex items-start gap-3.5 py-4">
                      <Icon className="w-5 h-5 text-[#8C111C] mt-0.5 shrink-0" strokeWidth={1.75} />
                      <p className="text-[15px] font-medium text-[#3B2326] leading-relaxed">
                        {text}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="pt-8 flex flex-wrap items-center gap-3.5">
                  <Button size="lg" onClick={() => openServiceRequest('umrah')}>
                    <span>{tr(lang, 'اطلب عرض عمرة', 'Demander un séjour Omra')}</span>
                    <DirectionalArrow className="w-5 h-5" strokeWidth={2} />
                  </Button>
                  <Button variant="secondary" size="lg" onClick={() => jumpToOffers('umrah_hajj')}>
                    <span>{tr(lang, 'العروض المنشورة', 'Voir les offres')}</span>
                  </Button>
                </div>
              </RevealOnScroll>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-12 gap-5 items-stretch">
              <MaskReveal className="sm:col-span-7">
                <figure className="relative rounded-[1.85rem] overflow-hidden shadow-2xl h-full bg-[#2A0407]">
                  <ParallaxMedia
                    src={TRAVEL_MEDIA.kaabaArch}
                    alt={tr(
                      lang,
                      'الكعبة المشرفة من أروقة المسجد الحرام في مكة المكرمة',
                      'La Sainte Kaaba vue sous les arches de Masjid al-Haram à La Mecque'
                    )}
                    className="w-full h-full aspect-[4/5]"
                    offset={24}
                  />
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'linear-gradient(180deg, transparent 58%, rgba(20,2,3,0.82) 100%)',
                    }}
                  />
                  <figcaption className="absolute bottom-6 inset-x-6 text-[#FAF5EE]">
                    <p className="text-[13px] text-[#D8BE90] font-bold">
                      {tr(lang, 'مكة المكرمة', 'La Mecque')}
                    </p>
                    <p className="font-display text-2xl font-extrabold mt-0.5">
                      {tr(lang, 'المسجد الحرام والكعبة المشرفة', 'Masjid al-Haram & Sainte Kaaba')}
                    </p>
                  </figcaption>
                </figure>
              </MaskReveal>

              <div className="sm:col-span-5 flex flex-col gap-5">
                <MaskReveal delay={0.1}>
                  <figure className="relative rounded-[1.75rem] overflow-hidden shadow-xl bg-[#2A0407]">
                    <ParallaxMedia
                      src={TRAVEL_MEDIA.kaabaTawaf}
                      alt={tr(lang, 'الطواف حول الكعبة المشرفة في مكة المكرمة', 'Tawaf autour de la Kaaba à La Mecque')}
                      className="w-full aspect-[4/5]"
                      offset={18}
                    />
                  </figure>
                </MaskReveal>
                <MaskReveal delay={0.18}>
                  <figure className="relative rounded-[1.75rem] overflow-hidden shadow-xl bg-[#2A0407]">
                    <img
                      src={TRAVEL_MEDIA.medinaDome}
                      alt={tr(
                        lang,
                        'القبة الخضراء في المسجد النبوي بالمدينة المنورة',
                        'Le Dôme Vert de la Mosquée du Prophète à Médine'
                      )}
                      className="w-full aspect-[3/2] object-cover object-center transition-transform duration-700 hover:scale-[1.03]"
                    />
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        background:
                          'linear-gradient(180deg, transparent 48%, rgba(20,2,3,0.78) 100%)',
                      }}
                    />
                    <figcaption className="absolute bottom-4 inset-x-5 text-[#FAF5EE]">
                      <p className="font-display text-lg font-extrabold">
                        {tr(lang, 'المدينة المنورة · القبة الخضراء', 'Médine · Dôme Vert')}
                      </p>
                    </figcaption>
                  </figure>
                </MaskReveal>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================
          4. DEDICATED ISTANBUL SHOWCASE (Deep Wine Obsidian Band)
          ========================================================= */}
      <section
        id="istanbul"
        className="relative bg-[#180305] text-[#FAF5EE] py-24 lg:py-32 overflow-hidden"
      >
        <div
          className="absolute inset-0 pointer-events-none opacity-45"
          style={{
            background:
              'radial-gradient(circle at 12% 18%, rgba(140,17,28,0.58), transparent 52%), radial-gradient(circle at 88% 82%, rgba(184,147,90,0.22), transparent 48%)',
          }}
        />
        <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
          <RevealOnScroll>
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
              <div className="max-w-2xl space-y-4">
                <div className="inline-flex items-center gap-3">
                  <span className="h-px w-10 bg-[#D8BE90]" />
                  <p className="text-[14.5px] font-bold text-[#D8BE90]">
                    {tr(lang, 'الرحلات الدولية · إسطنبول وتركيا', 'Voyages internationaux · Istanbul')}
                  </p>
                </div>
                <h2
                  className="font-display font-extrabold text-[#FAF5EE] leading-[1.15]"
                  style={{ fontSize: 'clamp(2.2rem, 4.4vw, 3.75rem)' }}
                >
                  {tr(lang, 'إسطنبول كما تحب أن تكتشفها', 'Istanbul entre mer, lumière et mémoire')}
                </h2>
                <p className="text-[16.5px] text-[#EEDFE1]/88 leading-[1.85]">
                  {tr(
                    lang,
                    'من معالم السلطان أحمد العريقة إلى أحياء أورتاكوي المطلة على المضيق، نصمم إقامتك في تركيا براحة وتنظيم واضح دون برامج معقدة',
                    'Des monuments de Sultanahmet au quartier d’Ortaköy surplombant le détroit, nous organisons votre séjour en Turquie avec clarté et confort'
                  )}
                </p>
              </div>

              <div className="flex flex-wrap gap-3 shrink-0">
                <Button variant="brass" size="lg" onClick={() => openServiceRequest('international')}>
                  <span>{tr(lang, 'اطلب رحلة دولية', 'Demander un séjour')}</span>
                  <DirectionalArrow className="w-5 h-5" strokeWidth={2} />
                </Button>
                <button
                  type="button"
                  onClick={() => jumpToOffers('international')}
                  className="px-6 py-3.5 min-h-[54px] rounded-xl tv-glass-dark text-[#FAF5EE] text-[15px] font-bold hover:bg-white/15 transition-colors cursor-pointer"
                >
                  {tr(lang, 'عروض تركيا المنشورة', 'Offres publiées')}
                </button>
              </div>
            </div>
          </RevealOnScroll>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <MaskReveal className="lg:col-span-7">
              <figure className="group relative rounded-[1.85rem] overflow-hidden shadow-2xl h-full bg-[#140203]">
                <ParallaxMedia
                  src={TRAVEL_MEDIA.istanbulOrtakoy}
                  alt={tr(
                    lang,
                    'مسجد أورتاكوي على ضفاف مضيق البوسفور في إسطنبول',
                    'Mosquée d’Ortaköy au bord du détroit du Bosphore à Istanbul'
                  )}
                  className="w-full h-full aspect-[3/2]"
                  offset={22}
                />
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      'linear-gradient(180deg, transparent 52%, rgba(20,2,3,0.9) 100%)',
                  }}
                />
                <figcaption className="absolute bottom-7 inset-x-7">
                  <p className="text-[13.5px] text-[#D8BE90] font-bold mb-1">
                    {tr(lang, 'أورتاكوي · إسطنبول', 'Ortaköy · Istanbul')}
                  </p>
                  <h3 className="font-display text-3xl font-extrabold text-[#FAF5EE]">
                    {tr(lang, 'أورتاكوي وإطلالة المضيق', 'Ortaköy et le détroit')}
                  </h3>
                </figcaption>
              </figure>
            </MaskReveal>

            <div className="lg:col-span-5 flex flex-col gap-6">
              <MaskReveal delay={0.1}>
                <figure className="group relative rounded-[1.75rem] overflow-hidden shadow-xl bg-[#140203]">
                  <img
                    src={TRAVEL_MEDIA.istanbulHagia}
                    alt={tr(lang, 'آيا صوفيا في قلب إسطنبول التاريخية', 'Sainte-Sophie au cœur d’Istanbul historique')}
                    className="w-full aspect-[3/2] object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]"
                  />
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'linear-gradient(180deg, transparent 48%, rgba(20,2,3,0.88) 100%)',
                    }}
                  />
                  <figcaption className="absolute bottom-5 inset-x-6">
                    <h3 className="font-display text-2xl font-extrabold text-[#FAF5EE]">
                      {tr(lang, 'آيا صوفيا', 'Sainte-Sophie')}
                    </h3>
                    <p className="text-[14px] text-[#EEDFE1]/85 mt-0.5">
                      {tr(lang, 'روعة العمارة في قلب السلطان أحمد', 'Chef-d’œuvre architectural de Sultanahmet')}
                    </p>
                  </figcaption>
                </figure>
              </MaskReveal>

              <MaskReveal delay={0.18}>
                <figure className="group relative rounded-[1.75rem] overflow-hidden shadow-xl bg-[#140203]">
                  <img
                    src={TRAVEL_MEDIA.istanbulBlue}
                    alt={tr(
                      lang,
                      'الجامع الأزرق عند الغروب في إسطنبول',
                      'La Mosquée Bleue à l’heure dorée à Istanbul'
                    )}
                    className="w-full aspect-[3/2] object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]"
                  />
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'linear-gradient(180deg, transparent 48%, rgba(20,2,3,0.88) 100%)',
                    }}
                  />
                  <figcaption className="absolute bottom-5 inset-x-6">
                    <h3 className="font-display text-2xl font-extrabold text-[#FAF5EE]">
                      {tr(lang, 'الجامع الأزرق', 'La Mosquée Bleue')}
                    </h3>
                    <p className="text-[14px] text-[#EEDFE1]/85 mt-0.5">
                      {tr(lang, 'إحدى أجمل أيقونات إسطنبول الخالدة', 'Icône intemporelle d’Istanbul')}
                    </p>
                  </figcaption>
                </figure>
              </MaskReveal>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================
          5. PUBLISHED OFFERS — LIVE FROM FIRESTORE (NO FAKE DATA)
          ========================================================= */}
      <section id="offers" className="bg-[#FAF6F1] py-24 lg:py-28">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <RevealOnScroll>
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-12">
              <div>
                <div className="inline-flex items-center gap-3 mb-3">
                  <span className="h-px w-10 bg-[#8C111C]" />
                  <p className="text-[14.5px] font-bold text-[#8C111C]">
                    {tr(lang, 'برامج الوكالة المفتوحة للحجز', 'Catalogue officiel')}
                  </p>
                </div>
                <h2
                  className="font-display font-extrabold text-[#1C080A]"
                  style={{ fontSize: 'clamp(2.1rem, 4vw, 3.35rem)' }}
                >
                  {tr(lang, 'العروض والرحلات المتاحة', 'Nos offres disponibles')}
                </h2>
              </div>

              {/* Horizontally Swipeable Filter Bar on Mobile */}
              <div className="flex items-center gap-2 overflow-x-auto pb-2 -mx-5 px-5 sm:mx-0 sm:px-0 sm:flex-wrap no-scrollbar">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`px-5 py-2.5 text-[14px] font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    selectedCategory === 'all'
                      ? 'bg-[#630A13] text-[#FAF5EE] shadow-md'
                      : 'bg-white border border-[#E2D6C8] text-[#482E31] hover:bg-[#F3ECE3]'
                  }`}
                >
                  {tr(lang, 'جميع الوجهات', 'Toutes')}
                </button>
                {displayCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-4 py-2.5 text-[14px] font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      selectedCategory === cat.id
                        ? 'bg-[#630A13] text-[#FAF5EE] shadow-md'
                        : 'bg-white border border-[#E2D6C8] text-[#482E31] hover:bg-[#F3ECE3]'
                    }`}
                  >
                    {tr(lang, cat.nameAr, cat.nameFr)}
                  </button>
                ))}
              </div>
            </div>
          </RevealOnScroll>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {[1, 2, 3].map((k) => (
                <div
                  key={k}
                  className="h-[440px] rounded-[1.75rem] bg-[#EDE4D9] animate-pulse"
                />
              ))}
            </div>
          ) : filteredOffers.length === 0 ? (
            <div className="bg-white border border-[#E5DACD] rounded-[2rem] p-10 sm:p-14 text-center max-w-3xl mx-auto space-y-5 shadow-xs">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-[#F6ECEE] text-[#630A13] flex items-center justify-center">
                {selectedCategory === 'domestic' ? (
                  <Map className="w-8 h-8" strokeWidth={1.75} />
                ) : (
                  <Globe2 className="w-8 h-8" strokeWidth={1.75} />
                )}
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C080A]">
                {selectedCategory === 'domestic'
                  ? tr(lang, 'عروض الرحلات الداخلية ستتوفر قريباً', 'Les voyages nationaux arrivent bientôt')
                  : tr(
                      lang,
                      'لا توجد عروض منشورة في هذا التصنيف حالياً',
                      'Aucune offre publiée dans cette catégorie'
                    )}
              </h3>
              <p className="text-[15.5px] text-[#6C5356] leading-relaxed max-w-xl mx-auto">
                {selectedCategory === 'domestic'
                  ? tr(
                      lang,
                      'نحرص على نشر البرامج الرسمية المؤكدة فقط ويمكنك إرسال طلب مخصص للوجهة التي ترغب بها أو مراسلتنا عبر واتساب',
                      'Nous publions uniquement des programmes confirmés. Soumettez votre demande personnalisée dès maintenant'
                    )
                  : tr(
                      lang,
                      'تُحدّث عروضنا مباشرة من نظام الوكالة أرسل طلبك المخصص وسنتواصل معك بالخيارات والأسعار الحالية',
                      'Notre catalogue est mis à jour en temps réel. Envoyez votre demande pour recevoir nos disponibilités'
                    )}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Button
                  size="lg"
                  onClick={() => openServiceRequest(mapCategoryToRequestType(selectedCategory))}
                >
                  <span>{tr(lang, 'أرسل طلباً مخصصاً', 'Envoyer une demande')}</span>
                  <DirectionalArrow className="w-5 h-5" strokeWidth={2} />
                </Button>
                <a
                  href={whatsappDirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3.5 min-h-[54px] rounded-xl border border-[#D8CABB] text-[#175B3A] font-bold hover:bg-[#E7F4EC] transition-colors"
                >
                  <MessageCircle className="w-5 h-5" strokeWidth={1.75} />
                  <span>{tr(lang, 'تواصل عبر واتساب', 'Écrire sur WhatsApp')}</span>
                </a>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {filteredOffers.map((offer, idx) => {
                const tplDef = getOfferTemplateDef(offer.templateId, offer.categoryId);
                const cover = getOfferHeroImage(offer);
                const lowest = getOfferLowestPrice(offer);
                const handleOpen = () => {
                  if (onOpenOffer) {
                    onOpenOffer(offer.id);
                  } else {
                    openServiceRequest(mapCategoryToRequestType(offer.categoryId), offer);
                  }
                };
                return (
                  <RevealOnScroll key={offer.id} delay={(idx % 3) * 0.06}>
                    <article
                      onClick={handleOpen}
                      className="tv-card rounded-[1.75rem] overflow-hidden flex flex-col h-full group hover:-translate-y-1 transition-all duration-300 cursor-pointer"
                    >
                      <div className="relative aspect-[3/2] overflow-hidden bg-[#2A0407]">
                        <img
                          src={cover}
                          alt={tr(lang, offer.titleAr, offer.titleFr)}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                        />
                        <div
                          className="absolute inset-0 pointer-events-none"
                          style={{
                            background:
                              'linear-gradient(180deg, rgba(20,2,3,0.06) 44%, rgba(20,2,3,0.78) 100%)',
                          }}
                        />
                        <div className="absolute bottom-4 inset-x-4 flex items-center justify-between gap-2 text-[12.5px] font-bold text-[#FAF5EE] drop-shadow">
                          <span>{tr(lang, offer.categoryLabelAr || '', offer.categoryLabelFr || '')}</span>
                          <span className="text-[#EAD5B0] font-semibold">
                            {tr(lang, tplDef.badgeAr, tplDef.badgeFr)}
                          </span>
                        </div>
                      </div>

                      <div className="p-6 flex-1 flex flex-col gap-5">
                        <div>
                          <h3 className="font-display text-[1.45rem] font-extrabold text-[#1C080A] leading-snug">
                            {tr(lang, offer.titleAr, offer.titleFr)}
                          </h3>
                          <p className="text-[14.5px] text-[#6C5356] mt-2 inline-flex items-center gap-1.5 font-medium">
                            <MapPin className="w-4 h-4 text-[#8C111C] shrink-0" strokeWidth={1.75} />
                            <span>{tr(lang, offer.destinationAr, offer.destinationFr)}</span>
                          </p>
                        </div>

                        <div className="flex items-center justify-between text-[13.5px] text-[#4E3538] border-y border-[#EEE5DA] py-3">
                          <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                            <Calendar className="w-4 h-4 text-[#8C111C]" strokeWidth={1.75} />
                            {offer.departureDate}
                          </span>
                          <span className="font-semibold tabular-nums">
                            {tr(lang, `${offer.availableSeats} مقعد متاح`, `${offer.availableSeats} places`)}
                          </span>
                        </div>

                        <div className="mt-auto flex items-end justify-between gap-4 pt-1">
                          <div>
                            <span className="block text-[12px] text-[#6C5356]">
                              {tr(lang, 'ابتداءً من', 'À partir de')}
                            </span>
                            <span className="font-mono tabular-nums text-[24px] font-bold text-[#630A13]">
                              {formatDzd(lowest, lang)}
                            </span>
                          </div>
                          <Button
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpen();
                            }}
                          >
                            {tr(lang, 'عرض التفاصيل', 'Découvrir')}
                          </Button>
                        </div>
                      </div>
                    </article>
                  </RevealOnScroll>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* =========================================================
          6. CUSTOM SERVICES — 3-PANEL TALL CINEMATIC SHOWCASE
          ========================================================= */}
      <section className="bg-white py-24 lg:py-28 border-y border-[#EAE1D7]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
          <RevealOnScroll>
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-3">
                <span className="h-px w-10 bg-[#8C111C]" />
                <p className="text-[14.5px] font-bold text-[#8C111C]">
                  {tr(lang, 'خدمات مخصصة حسب طلبك', 'Services à la carte')}
                </p>
              </div>
              <h2
                className="font-display font-extrabold text-[#1C080A] leading-tight"
                style={{ fontSize: 'clamp(2.1rem, 4vw, 3.35rem)' }}
              >
                {tr(lang, 'الطيران والفنادق والتأشيرات في مكان واحد', 'Vols, hôtels et visas sur mesure')}
              </h2>
            </div>
          </RevealOnScroll>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {[
              {
                id: 'flights' as ServiceRequestType,
                image: TRAVEL_MEDIA.flight,
                alt: tr(lang, 'خدمة طلب تذاكر الطيران', 'Demande de billets d’avion'),
                Icon: PlaneTakeoff,
                title: tr(lang, 'تذاكر الطيران', 'Billetterie aérienne'),
                desc: tr(
                  lang,
                  'ذهاب فقط أو ذهاب وعودة مع إمكانية ترك اختيار الشركة الأنسب للوكالة',
                  'Aller simple ou aller-retour avec proposition personnalisée des compagnies'
                ),
                cta: tr(lang, 'اطلب تذكرة طيران', 'Demander un billet'),
              },
              {
                id: 'hotels' as ServiceRequestType,
                image: TRAVEL_MEDIA.hotel,
                alt: tr(lang, 'خدمة طلب حجوزات الفنادق', 'Demande de réservation hôtelière'),
                Icon: BedDouble,
                title: tr(lang, 'حجوزات الفنادق', 'Réservations d’hôtels'),
                desc: tr(
                  lang,
                  'حدد البلد والمدينة والميزانية وسنبحث لك عن الإقامة الأنسب',
                  'Indiquez la ville et votre budget pour recevoir l’option idéale'
                ),
                cta: tr(lang, 'اطلب اقتراح فندق', 'Demander un hôtel'),
              },
              {
                id: 'visas' as ServiceRequestType,
                image: TRAVEL_MEDIA.istanbulHagia,
                alt: tr(lang, 'خدمة التأشيرات والفيزا السياحية', 'Service visas touristiques'),
                Icon: FileCheck2,
                title: tr(lang, 'التأشيرات والفيزا', 'Visas touristiques'),
                desc: tr(
                  lang,
                  'مرافقة دقيقة لتجهيز الملف والوثائق المطلوبة بوضوح وشفافية',
                  'Assistance rigoureuse pour préparer votre dossier en toute transparence'
                ),
                cta: tr(lang, 'اطلب مرافقة تأشيرة', 'Demander un dossier visa'),
              },
            ].map((panel, idx) => (
              <RevealOnScroll key={panel.id} delay={idx * 0.08}>
                <button
                  type="button"
                  onClick={() => openServiceRequest(panel.id)}
                  className="group relative w-full text-start rounded-[2rem] overflow-hidden shadow-xl bg-[#1A0204] min-h-[410px] flex flex-col justify-end p-8 text-[#FAF5EE] cursor-pointer"
                >
                  <img
                    src={panel.image}
                    alt={panel.alt}
                    className="absolute inset-0 w-full h-full object-cover opacity-58 transition-transform duration-700 group-hover:scale-105"
                  />
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(20,2,3,0.12) 18%, rgba(20,2,3,0.92) 100%)',
                    }}
                  />
                  <div className="relative z-10 space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-white/12 border border-white/20 backdrop-blur-sm text-[#D8BE90] flex items-center justify-center">
                      <panel.Icon className="w-6 h-6" strokeWidth={1.75} />
                    </div>
                    <h3 className="font-display text-3xl font-extrabold text-[#FAF5EE]">
                      {panel.title}
                    </h3>
                    <p className="text-[15px] text-[#F2E4E6]/90 leading-relaxed">
                      {panel.desc}
                    </p>
                    <span className="inline-flex items-center gap-2 pt-2 text-[#D8BE90] font-bold group-hover:gap-3 transition-all">
                      <span>{panel.cta}</span>
                      <DirectionalArrow className="w-4 h-4" strokeWidth={2} />
                    </span>
                  </div>
                </button>
              </RevealOnScroll>
            ))}
          </div>
        </div>
      </section>

      {/* =========================================================
          7. TRAVELER EXPERIENCES & VERIFIED REVIEWS (Starts Cleanly Empty)
          ========================================================= */}
      {showReviewsSection && (
        <section id="experiences" className="bg-[#FAF6F1] py-24 lg:py-28 border-b border-[#EAE1D7]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
            <RevealOnScroll>
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="max-w-2xl space-y-3">
                  <div className="inline-flex items-center gap-3">
                    <span className="h-px w-10 bg-[#8C111C]" />
                    <p className="text-[14.5px] font-bold text-[#8C111C]">
                      {tr(lang, 'صور وفيديوهات وآراء حقيقية', 'Photos, vidéos & avis vérifiés')}
                    </p>
                  </div>
                  <h2
                    className="font-display font-extrabold text-[#1C080A] leading-tight"
                    style={{ fontSize: 'clamp(2.1rem, 4vw, 3.35rem)' }}
                  >
                    {tr(lang, 'تجارب مسافرينا مع ثريا', 'Les expériences de nos voyageurs')}
                  </h2>
                </div>

                {avgRating && (
                  <div className="bg-white border border-[#E5DACD] rounded-2xl px-6 py-4 flex items-center gap-4 shadow-xs">
                    <div className="text-center">
                      <span className="font-mono text-3xl font-bold text-[#630A13]">
                        {avgRating}
                      </span>
                      <span className="text-xs text-[#6C5356] block">/ 5</span>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-0.5" dir="ltr">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-4 h-4 ${
                              s <= Math.round(Number(avgRating))
                                ? 'fill-[#C89B45] text-[#C89B45]'
                                : 'text-[#DDD1C2]'
                            }`}
                            strokeWidth={1.75}
                          />
                        ))}
                      </div>
                      <p className="text-xs font-bold text-[#482E31]">
                        {tr(
                          lang,
                          `استناداً إلى ${reviews.length} تقييم موثق`,
                          `Basé sur ${reviews.length} avis vérifiés`
                        )}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </RevealOnScroll>

            {experiences.length === 0 && reviews.length === 0 ? (
              <div className="bg-white border border-[#E5DACD] rounded-[2rem] p-12 text-center max-w-2xl mx-auto space-y-4 shadow-xs">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-[#FDF5E6] text-[#9A712C] flex items-center justify-center">
                  <Star className="w-8 h-8" strokeWidth={1.75} />
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C080A]">
                  {tr(lang, 'ذكريات مسافرينا تُضاف قريباً', 'Les souvenirs de nos voyageurs arrivent')}
                </h3>
                <p className="text-[15.5px] text-[#6C5356] leading-relaxed">
                  {tr(
                    lang,
                    'لا نعرض أي آراء أو تقييمات غير حقيقية هنا ستُشارك صور وفيديوهات وتقييمات الزبائن الموثّقة بعد كل رحلة مكتملة',
                    'Nous ne publions que des avis authentiques. Retrouvez ici les photos, vidéos et retours vérifiés de nos voyageurs'
                  )}
                </p>
                <div className="pt-2">
                  <a
                    href={whatsappDirectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-6 py-3 min-h-[48px] rounded-xl bg-[#630A13] text-[#FAF5EE] font-bold text-sm hover:bg-[#4A070D] transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" strokeWidth={1.75} />
                    <span>{tr(lang, 'شاركنا تجربتك عبر واتساب', 'Partager votre expérience')}</span>
                  </a>
                </div>
              </div>
            ) : (
              <div className="space-y-12">
                {experiences.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {experiences.map((exp) => (
                      <button
                        key={exp.id}
                        type="button"
                        onClick={() => setActiveExp(exp)}
                        className="group relative rounded-[1.75rem] overflow-hidden shadow-lg bg-[#1A0204] text-start cursor-pointer"
                      >
                        <div className="aspect-[4/3] relative overflow-hidden">
                          {exp.mediaType === 'video' ? (
                            exp.coverUrl ? (
                              <img
                                src={exp.coverUrl}
                                alt={exp.destination}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                              />
                            ) : (
                              <video
                                src={exp.mediaUrl}
                                className="w-full h-full object-cover"
                                muted
                                playsInline
                              />
                            )
                          ) : (
                            <img
                              src={exp.mediaUrl}
                              alt={exp.destination}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                            />
                          )}
                          <div
                            className="absolute inset-0 pointer-events-none"
                            style={{
                              background:
                                'linear-gradient(180deg, transparent 40%, rgba(20,2,3,0.9) 100%)',
                            }}
                          />
                          {exp.mediaType === 'video' && (
                            <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-[#FAF5EE]/92 text-[#630A13] flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform">
                              <Play className="w-6 h-6 fill-current ms-0.5" strokeWidth={1.75} />
                            </span>
                          )}
                        </div>
                        <div className="absolute bottom-5 inset-x-5 text-[#FAF5EE]">
                          <p className="text-xs text-[#D8BE90] font-bold">
                            {exp.destination} · {REQUEST_SERVICE_LABELS[exp.serviceType as ServiceRequestType]?.[lang] || exp.serviceType}
                          </p>
                          <p className="text-sm font-medium line-clamp-2 mt-1">
                            {tr(lang, exp.captionAr, exp.captionFr || exp.captionAr)}
                          </p>
                          <p className="text-xs text-[#E8CDD0] mt-1.5">— {exp.customerName}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {reviews.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {reviews.slice(0, 9).map((rev) => (
                      <div key={rev.id} className="tv-card rounded-[1.75rem] p-6 space-y-4 flex flex-col">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-0.5" dir="ltr">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                className={`w-4 h-4 ${
                                  s <= rev.rating
                                    ? 'fill-[#C89B45] text-[#C89B45]'
                                    : 'text-[#DDD1C2]'
                                }`}
                                strokeWidth={1.75}
                              />
                            ))}
                          </div>
                          <span className="text-xs font-bold text-[#8C111C]">
                            {REQUEST_SERVICE_LABELS[rev.serviceType as ServiceRequestType]?.[lang] ||
                              rev.serviceType}
                          </span>
                        </div>
                        {rev.comment && (
                          <p className="text-[15px] text-[#3B2326] leading-relaxed flex-1">
                            “{rev.comment}”
                          </p>
                        )}
                        {rev.photoUrl && (
                          <img
                            src={rev.photoUrl}
                            alt={rev.customerName}
                            className="w-full aspect-[16/10] object-cover rounded-2xl"
                          />
                        )}
                        {rev.agencyReply && (
                          <div className="bg-[#FAF6F1] rounded-xl p-3.5 text-xs text-[#4E3538] border border-[#E5DACD]">
                            <span className="font-bold text-[#630A13] block mb-0.5">
                              {tr(lang, 'رد ثريا للأسفار', 'Réponse de THORIYA VOYAGES')}
                            </span>
                            {rev.agencyReply}
                          </div>
                        )}
                        <div className="pt-3 border-t border-[#EEE5DA] flex items-center justify-between text-xs text-[#6C5356]">
                          <span className="font-bold text-[#1C080A]">{rev.customerName}</span>
                          <span className="inline-flex items-center gap-1 text-[#175B3A] font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                            {tr(lang, 'تجربة موثقة', 'Avis vérifié')}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* =========================================================
          8. WHY CHOOSE THORIYA + PAYMENT METHODS (CCP / BaridiMob)
          ========================================================= */}
      <section className="bg-white py-24 lg:py-28 border-b border-[#EAE1D7]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <RevealOnScroll className="lg:col-span-5 space-y-4">
              <div className="inline-flex items-center gap-3">
                <span className="h-px w-10 bg-[#8C111C]" />
                <p className="text-[14.5px] font-bold text-[#8C111C]">
                  {tr(lang, 'لماذا تختار ثريا؟', 'Pourquoi choisir THORIYA ?')}
                </p>
              </div>
              <h2
                className="font-display font-extrabold text-[#1C080A] leading-tight"
                style={{ fontSize: 'clamp(2.1rem, 4vw, 3.25rem)' }}
              >
                {tr(lang, 'ثقة واضحة ومتابعة إنسانية في كل خطوة', 'Clarté, transparence et accompagnement humain')}
              </h2>
              <p className="text-[16px] text-[#6C5356] leading-relaxed">
                {tr(
                  lang,
                  'لا وعود مبالغ فيها ولا أسعار غير مؤكدة نعمل بشفافية تامة من استلام الطلب حتى عودتك سالماً',
                  'Aucune promesse exagérée : nous privilégions la clarté, la réactivité et la traçabilité de chaque dossier'
                )}
              </p>
            </RevealOnScroll>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 gap-px bg-[#EAE1D7] rounded-[1.85rem] overflow-hidden border border-[#EAE1D7]">
              {[
                {
                  num: '01',
                  icon: MessageCircle,
                  title: tr(lang, 'طلب سريع دون حساب', 'Demande sans compte'),
                  desc: tr(
                    lang,
                    'أرسل طلبك مباشرة عبر الموقع أو واتساب دون تعقيد التسجيل',
                    'Envoyez votre demande immédiatement via le site ou WhatsApp'
                  ),
                },
                {
                  num: '02',
                  icon: FileCheck2,
                  title: tr(lang, 'ملفات واضحة وموثقة', 'Dossiers organisés'),
                  desc: tr(
                    lang,
                    'نوضح لك الوثائق المطلوبة لكل رحلة أو تأشيرة بدقة وهدوء',
                    'Chaque pièce et étape est expliquée avec clarté'
                  ),
                },
                {
                  num: '03',
                  icon: Wallet,
                  title: tr(lang, 'دفع آمن ومراجع يدوياً', 'Paiements vérifiés'),
                  desc: tr(
                    lang,
                    'لا يُعتمد أي تحويل CCP أو BaridiMob إلا بعد التحقق الرسمي',
                    'Chaque virement CCP/BaridiMob est vérifié manuellement'
                  ),
                },
                {
                  num: '04',
                  icon: ShieldCheck,
                  title: tr(lang, 'بوابة متابعة للحجوزات', 'Portail client dédié'),
                  desc: tr(
                    lang,
                    'بعد تأكيد حجزك يمكنك متابعة العد التنازلي ودفعاتك من هاتفك',
                    'Suivez votre décompte, vos reçus et annonces jusqu’au départ'
                  ),
                },
              ].map((step) => (
                <div key={step.num} className="bg-[#FAF6F1] p-7 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="w-11 h-11 rounded-2xl bg-white border border-[#EAE1D7] text-[#630A13] flex items-center justify-center">
                      <step.icon className="w-5 h-5" strokeWidth={1.75} />
                    </div>
                    <span className="font-mono text-lg font-bold text-[#B8935A]">{step.num}</span>
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-display text-[1.35rem] font-extrabold text-[#1C080A]">
                      {step.title}
                    </h3>
                    <p className="text-[14.5px] text-[#6C5356] leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {(showCcp || showBaridi) && (agencySettings?.ccpAccount || agencySettings?.baridimobRip) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-[#EAE1D7]">
              {showCcp && agencySettings?.ccpAccount && (
                <div className="bg-[#FAF6F1] border border-[#E5DACD] rounded-[1.75rem] p-6 space-y-2.5">
                  <div className="flex items-center gap-2.5 text-[#630A13] font-bold">
                    <Landmark className="w-5 h-5" strokeWidth={1.75} />
                    <span>{tr(lang, 'بريد الجزائر (CCP)', 'CCP Algérie Poste')}</span>
                  </div>
                  <p className="font-mono tabular-nums text-xl font-bold text-[#1C080A]" dir="ltr">
                    {agencySettings.ccpAccount}
                    {agencySettings.ccpKey ? ` / Clé ${agencySettings.ccpKey}` : ''}
                  </p>
                  {agencySettings.ccpHolder && (
                    <p className="text-sm text-[#6C5356]">{agencySettings.ccpHolder}</p>
                  )}
                </div>
              )}
              {showBaridi && agencySettings?.baridimobRip && (
                <div className="bg-[#FAF6F1] border border-[#E5DACD] rounded-[1.75rem] p-6 space-y-2.5">
                  <div className="flex items-center gap-2.5 text-[#630A13] font-bold">
                    <Smartphone className="w-5 h-5" strokeWidth={1.75} />
                    <span>{tr(lang, 'بريدي موب (BaridiMob)', 'BaridiMob')}</span>
                  </div>
                  <p className="font-mono tabular-nums text-xl font-bold text-[#1C080A] break-all" dir="ltr">
                    {agencySettings.baridimobRip}
                  </p>
                  <p className="text-xs text-[#6C5356]">
                    {tr(
                      lang,
                      'رفع وصل التحويل لا يعني تأكيد الدفع قبل التحقق اليدوي',
                      'Le reçu est validé manuellement par notre équipe'
                    )}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* =========================================================
          9. FINAL DEEP-WINE INVITATION BAND
          ========================================================= */}
      <section className="relative overflow-hidden bg-[#140203] text-[#FAF5EE] py-24 lg:py-32">
        <img
          src={TRAVEL_MEDIA.istanbulSunset}
          alt="THORIYA VOYAGES"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-38"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(120deg, rgba(20,2,3,0.94) 0%, rgba(74,7,13,0.78) 55%, rgba(20,2,3,0.92) 100%)',
          }}
        />
        <div className="relative z-10 max-w-4xl mx-auto px-5 sm:px-8 text-center space-y-7">
          <BrandLogo className="w-20 h-20 mx-auto shadow-2xl" rounded="rounded-2xl" />
          <h2
            className="font-display font-extrabold leading-[1.15] text-[#FAF5EE]"
            style={{ fontSize: 'clamp(2.2rem, 5vw, 3.9rem)' }}
          >
            {tr(lang, 'أخبرنا بوجهتك القادمة ودع الباقي علينا', 'Parlez-nous de votre prochain voyage')}
          </h2>
          <p className="text-lg text-[#F2E4E6]/90 leading-relaxed max-w-2xl mx-auto">
            {tr(
              lang,
              'أرسل طلبك الآن دون تسجيل دخول أو تواصل معنا مباشرة عبر واتساب أو افتح بوابة الزبون لمتابعة حجزك المؤكد',
              'Envoyez votre demande sans inscription, écrivez-nous sur WhatsApp ou accédez à votre portail client'
            )}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
            <Button variant="brass" size="lg" onClick={() => openServiceRequest('umrah')}>
              <span>{tr(lang, 'اطلب خدمة الآن', 'Demander un service')}</span>
              <DirectionalArrow className="w-5 h-5" strokeWidth={2} />
            </Button>
            <a
              href={whatsappDirectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2.5 px-7 py-3.5 min-h-[54px] rounded-xl bg-[#1F7A4D] hover:bg-[#175F3B] text-white text-[15.5px] font-bold transition-colors"
            >
              <MessageCircle className="w-5 h-5" strokeWidth={1.75} />
              <span>{tr(lang, 'تواصل عبر واتساب', 'WhatsApp direct')}</span>
            </a>
            <div className="flex flex-col items-center">
              <button
                type="button"
                onClick={() => {
                  if (firebaseUser && onEnterPortal) onEnterPortal();
                  else setPortalModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-6 py-3.5 min-h-[54px] rounded-xl tv-glass-dark text-[#FAF5EE] text-[15px] font-bold hover:bg-white/15 transition-colors cursor-pointer"
              >
                {firebaseUser
                  ? tr(lang, 'بوابتي الخاصة', 'Mon portail')
                  : tr(lang, 'بوابة الزبون', 'Portail client')}
              </button>
              {!firebaseUser && (
                <p className="text-[12.5px] text-[#EAD5B0]/90 mt-2 max-w-xs text-center leading-relaxed">
                  {tr(
                    lang,
                    'مخصصة للزبائن الذين لديهم حجز مؤكد فقط — الطلب والاستفسار متاحان دون حساب',
                    'Réservé aux clients ayant une réservation confirmée — les demandes sont libres sans compte'
                  )}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================
          10. CLEAN 3-COLUMN CONTACT & SOCIAL FOOTER
          ========================================================= */}
      <footer id="contact" className="bg-[#140203] text-[#E8CDD0] border-t border-white/10">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 grid grid-cols-1 md:grid-cols-3 gap-10">
          <div className="space-y-4">
            <div className="flex items-center gap-3.5">
              <BrandLogo className="w-14 h-14" rounded="rounded-2xl" />
              <div>
                <p className="font-display text-2xl font-extrabold text-[#FAF5EE]">
                  THORIYA VOYAGES
                </p>
                <p className="text-sm text-[#D8BE90] mt-0.5 font-medium">
                  {tr(lang, 'ثريا للأسفار والسياحة', 'Agence de Voyages & Tourisme')}
                </p>
              </div>
            </div>
            <p className="text-sm text-[#E8CDD0]/80 leading-relaxed">
              {tr(
                lang,
                agencySettings?.addressAr || 'تيارت، الجزائر',
                agencySettings?.addressFr || 'Tiaret, Algérie'
              )}
            </p>
          </div>

          <div className="space-y-3 text-[15px]">
            <p className="font-bold text-[#FAF5EE]">{tr(lang, 'معلومات التواصل', 'Contact')}</p>
            {agencySettings?.phone && (
              <p className="flex items-center gap-2 font-mono text-[#D8BE90]" dir="ltr">
                <Phone className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>{agencySettings.phone}</span>
              </p>
            )}
            {(agencySettings?.workingHoursAr || agencySettings?.workingHoursFr) && (
              <p className="flex items-center gap-2 text-sm text-[#E8CDD0]/85">
                <Clock className="w-4 h-4 text-[#D8BE90] shrink-0" strokeWidth={1.75} />
                <span>
                  {tr(
                    lang,
                    agencySettings?.workingHoursAr || '',
                    agencySettings?.workingHoursFr || ''
                  )}
                </span>
              </p>
            )}
            {agencySettings?.email && (
              <p className="text-sm text-[#E8CDD0]/85" dir="ltr">
                {agencySettings.email}
              </p>
            )}
          </div>

          <div className="space-y-4">
            <p className="font-bold text-[#FAF5EE]">
              {tr(lang, 'تابعونا وتواصلوا معنا', 'Réseaux & Contact direct')}
            </p>
            <div className="flex flex-wrap gap-3">
              <a
                href={whatsappDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#1F7A4D] hover:bg-[#175F3B] text-white text-sm font-bold transition-colors"
              >
                <MessageCircle className="w-4 h-4" strokeWidth={1.75} />
                <span>{tr(lang, 'واتساب الرسمي', 'WhatsApp')}</span>
              </a>
              <a
                href={facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#1877F2] hover:bg-[#1465CE] text-white text-sm font-bold transition-colors"
              >
                <Facebook className="w-4 h-4" strokeWidth={1.75} />
                <span>{tr(lang, 'فيسبوك الرسمي', 'Facebook')}</span>
              </a>
            </div>
            <div className="pt-2 flex flex-wrap items-center gap-4 text-sm">
              <button
                type="button"
                onClick={toggleLang}
                className="text-[#FAF5EE] hover:text-[#D8BE90] font-semibold cursor-pointer"
              >
                {lang === 'ar' ? 'Passer en Français' : 'التحويل إلى العربية'}
              </button>
              <span className="text-[#E8CDD0]/60">
                © {new Date().getFullYear()} THORIYA VOYAGES
              </span>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating WhatsApp Button */}
      <a
        href={whatsappDirectUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={tr(lang, 'تواصل عبر واتساب', 'Contacter sur WhatsApp')}
        className="fixed bottom-5 end-4 sm:end-6 z-40 w-14 h-14 rounded-full bg-[#1F7A4D] hover:bg-[#175F3B] text-white flex items-center justify-center shadow-2xl hover:scale-105 active:scale-95 transition-all border border-white/20"
      >
        <MessageCircle className="w-7 h-7" strokeWidth={1.75} />
      </a>

      {/* Thoriya AI Assistant Widget */}
      <ThoriyaAssistant
        lang={lang}
        agencySettings={agencySettings}
        offers={offers}
        categories={displayCategories as any}
        faqs={assistantFaqs}
        onOpenRequest={(svc) => openServiceRequest(svc)}
      />

      {/* Service Request 3-Step Wizard Modal (No Login Required) */}
      <ServiceRequestModal
        open={requestOpen}
        onClose={() => {
          setRequestOpen(false);
          setRequestOffer(null);
        }}
        initialService={requestService}
        initialOffer={requestOffer}
        lang={lang}
        agencySettings={agencySettings}
      />

      {/* Customer Portal Login & Confirmed-Booking Activation Modal */}
      <PortalLoginModal
        open={portalModalOpen}
        onClose={() => {
          setPortalModalOpen(false);
          if (initialPortalToken) onClearPortalToken?.();
        }}
        initialInviteToken={initialPortalToken}
        whatsappUrl={whatsappDirectUrl}
        onRequestWithoutLogin={() => openServiceRequest('umrah')}
        onSuccess={() => {
          onClearPortalToken?.();
          onEnterPortal?.();
        }}
      />

      {/* Experience Media Lightbox Modal */}
      <Modal
        open={!!activeExp}
        onClose={() => setActiveExp(null)}
        title={activeExp?.destination || ''}
        subtitle={activeExp?.customerName}
        maxWidth="max-w-3xl"
      >
        {activeExp && (
          <div className="space-y-4">
            <div className="rounded-2xl overflow-hidden bg-black">
              {activeExp.mediaType === 'video' ? (
                <video
                  src={activeExp.mediaUrl}
                  poster={activeExp.coverUrl}
                  controls
                  autoPlay
                  className="w-full max-h-[65vh]"
                />
              ) : (
                <img
                  src={activeExp.mediaUrl}
                  alt={activeExp.destination}
                  className="w-full max-h-[65vh] object-contain mx-auto"
                />
              )}
            </div>
            <p className="text-[15.5px] text-[#3B2326] leading-relaxed">
              {tr(lang, activeExp.captionAr, activeExp.captionFr || activeExp.captionAr)}
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
