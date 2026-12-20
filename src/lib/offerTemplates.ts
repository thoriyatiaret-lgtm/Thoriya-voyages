import { getCategoryImage, TRAVEL_MEDIA } from './media';
import type {
  OfferGalleryItem,
  OfferTemplateId,
  TravelOffer,
} from '../types/models';

export interface CinematicTemplateDef {
  id: OfferTemplateId;
  nameAr: string;
  nameFr: string;
  badgeAr: string;
  badgeFr: string;
  descriptionAr: string;
  descriptionFr: string;
  previewImage: string;
  swatchBg: string;
  swatchAccent: string;
  swatchText: string;
  pageBg: string;
  sectionAltBg: string;
  cardBg: string;
  cardBorder: string;
  headingText: string;
  bodyText: string;
  mutedText: string;
  accentText: string;
  accentBg: string;
  accentLine: string;
  darkBandBg: string;
  darkBandText: string;
  darkBandMuted: string;
  ctaBg: string;
  ctaText: string;
  heroScrim: string;
  isDarkTheme: boolean;
  heroAlign: 'center' | 'start';
  galleryStyle: 'arched' | 'editorial' | 'panoramic' | 'suite' | 'mosaic';
  itineraryStyle: 'spiritual' | 'chapter' | 'trail' | 'concierge' | 'route';
}

export const CINEMATIC_TEMPLATES: CinematicTemplateDef[] = [
  {
    id: 'umrah_cinematic',
    nameAr: 'قالب العمرة والحج',
    nameFr: 'Modèle Omra & Hajj',
    badgeAr: 'روحاني · تحريري',
    badgeFr: 'Spirituel · Éditorial',
    descriptionAr:
      'إيقاع هادئ ومهيب مستوحى من صفحة مكة المكرمة: خلفية عاجية دافئة، عنابي عميق، إطارات مقوّسة فاخرة وتفاصيل واضحة للمناسك والإقامة.',
    descriptionFr:
      'Rythme serein inspiré de La Mecque : ivoire chaud, bordeaux profond, cadres arqués et lecture claire des étapes.',
    previewImage: TRAVEL_MEDIA.kaabaArch,
    swatchBg: '#FAF6F1',
    swatchAccent: '#630A13',
    swatchText: '#B8935A',
    pageBg: 'bg-[#FAF6F1] text-[#1C080A]',
    sectionAltBg: 'bg-[#F2EAE0]',
    cardBg: 'bg-white',
    cardBorder: 'border-[#E5D9CA]',
    headingText: 'text-[#1C080A]',
    bodyText: 'text-[#3F292C]',
    mutedText: 'text-[#6D5357]',
    accentText: 'text-[#630A13]',
    accentBg: 'bg-[#630A13] text-[#FAF5EE]',
    accentLine: 'bg-[#B8935A]',
    darkBandBg: 'bg-[#220407] text-[#FAF5EE]',
    darkBandText: 'text-[#FAF5EE]',
    darkBandMuted: 'text-[#E8CDD0]',
    ctaBg: 'bg-[#630A13] hover:bg-[#7A0E19] text-[#FAF5EE]',
    ctaText: 'text-[#D8BE90]',
    heroScrim:
      'linear-gradient(180deg, rgba(20,2,4,0.48) 0%, rgba(20,2,4,0.28) 38%, rgba(20,2,4,0.88) 100%)',
    isDarkTheme: false,
    heroAlign: 'center',
    galleryStyle: 'arched',
    itineraryStyle: 'spiritual',
  },
  {
    id: 'international_city',
    nameAr: 'قالب المدن والرحلات الدولية',
    nameFr: 'Modèle Villes & International',
    badgeAr: 'سينمائي · داكن',
    badgeFr: 'Cinématique · Sombre',
    descriptionAr:
      'طابع ليلي فاخر مستوحى من صفحة إسطنبول: درجات النبيذي الداكن والأبسيديان مع ذهب مطفأ ومعرض صور واسع.',
    descriptionFr:
      'Atmosphère nocturne raffinée inspirée d’Istanbul : obsidienne bordeaux, or satiné et galerie éditoriale large.',
    previewImage: TRAVEL_MEDIA.istanbulSunset,
    swatchBg: '#140203',
    swatchAccent: '#D8BE90',
    swatchText: '#630A13',
    pageBg: 'bg-[#140203] text-[#FAF5EE]',
    sectionAltBg: 'bg-[#1E0508]',
    cardBg: 'bg-[#21070A]',
    cardBorder: 'border-[#D8BE90]/18',
    headingText: 'text-[#FAF5EE]',
    bodyText: 'text-[#EEDFE1]',
    mutedText: 'text-[#C9B0B4]',
    accentText: 'text-[#D8BE90]',
    accentBg: 'bg-[#D8BE90] text-[#1C080A]',
    accentLine: 'bg-[#D8BE90]',
    darkBandBg: 'bg-[#0D0102] text-[#FAF5EE]',
    darkBandText: 'text-[#FAF5EE]',
    darkBandMuted: 'text-[#DEC8CC]',
    ctaBg: 'bg-[#D8BE90] hover:bg-[#E4CFA7] text-[#1C080A]',
    ctaText: 'text-[#D8BE90]',
    heroScrim:
      'linear-gradient(180deg, rgba(16,2,3,0.52) 0%, rgba(16,2,3,0.22) 35%, rgba(20,2,3,0.95) 100%)',
    isDarkTheme: true,
    heroAlign: 'start',
    galleryStyle: 'editorial',
    itineraryStyle: 'chapter',
  },
  {
    id: 'nature_adventure',
    nameAr: 'قالب الرحلات الطبيعية والاستكشافية',
    nameFr: 'Modèle Nature & Découverte',
    badgeAr: 'بانورامي · استكشافي',
    badgeFr: 'Panoramique · Aventure',
    descriptionAr:
      'مساحات مفتوحة وإحساس بالاتساع والهدوء: ألوان ورق طبيعي وأخضر غابي داكن مع خط مسار يومي واضح للرحلة.',
    descriptionFr:
      'Grands espaces lumineux : teintes pierre et vert forêt profond avec itinéraire quotidien en fil conducteur.',
    previewImage: TRAVEL_MEDIA.istanbulOrtakoy,
    swatchBg: '#F4F1EA',
    swatchAccent: '#1F3328',
    swatchText: '#630A13',
    pageBg: 'bg-[#F4F1EA] text-[#18211C]',
    sectionAltBg: 'bg-[#E9E4D8]',
    cardBg: 'bg-[#FCFBF7]',
    cardBorder: 'border-[#D5CFC2]',
    headingText: 'text-[#18211C]',
    bodyText: 'text-[#313D36]',
    mutedText: 'text-[#5A675F]',
    accentText: 'text-[#630A13]',
    accentBg: 'bg-[#1F3328] text-[#F4F1EA]',
    accentLine: 'bg-[#8C6D3F]',
    darkBandBg: 'bg-[#192820] text-[#F6F3EC]',
    darkBandText: 'text-[#F6F3EC]',
    darkBandMuted: 'text-[#CED7D1]',
    ctaBg: 'bg-[#630A13] hover:bg-[#7A0E19] text-[#FAF5EE]',
    ctaText: 'text-[#C8A86E]',
    heroScrim:
      'linear-gradient(180deg, rgba(16,24,19,0.48) 0%, rgba(16,24,19,0.22) 40%, rgba(25,40,32,0.92) 100%)',
    isDarkTheme: false,
    heroAlign: 'start',
    galleryStyle: 'panoramic',
    itineraryStyle: 'trail',
  },
  {
    id: 'hotel_luxury',
    nameAr: 'قالب العروض الفندقية',
    nameFr: 'Modèle Séjours Hôteliers',
    badgeAr: 'بوتيك · ضيافة',
    badgeFr: 'Boutique · Hôtellerie',
    descriptionAr:
      'أسلوب فنادق البوتيك الفاخرة: خلفية ألاباستر ناصعة، خطوط نحاسية دقيقة، وإبراز أنيق لخيارات الغرف والأسعار.',
    descriptionFr:
      'Esprit hôtel boutique : fond albâtre épuré, filets laiton fins et mise en scène soignée des chambres et tarifs.',
    previewImage: TRAVEL_MEDIA.hotel,
    swatchBg: '#FCFBF8',
    swatchAccent: '#B8935A',
    swatchText: '#231315',
    pageBg: 'bg-[#FCFBF8] text-[#231315]',
    sectionAltBg: 'bg-[#F4EFE6]',
    cardBg: 'bg-white',
    cardBorder: 'border-[#E6DBC8]',
    headingText: 'text-[#231315]',
    bodyText: 'text-[#463134]',
    mutedText: 'text-[#745F62]',
    accentText: 'text-[#8C6A2E]',
    accentBg: 'bg-[#231315] text-[#FAF5EE]',
    accentLine: 'bg-[#B8935A]',
    darkBandBg: 'bg-[#231315] text-[#FAF5EE]',
    darkBandText: 'text-[#FAF5EE]',
    darkBandMuted: 'text-[#E3D5CC]',
    ctaBg: 'bg-[#630A13] hover:bg-[#7A0E19] text-[#FAF5EE]',
    ctaText: 'text-[#C89B45]',
    heroScrim:
      'linear-gradient(180deg, rgba(28,15,17,0.44) 0%, rgba(28,15,17,0.24) 42%, rgba(28,15,17,0.88) 100%)',
    isDarkTheme: false,
    heroAlign: 'center',
    galleryStyle: 'suite',
    itineraryStyle: 'concierge',
  },
  {
    id: 'domestic_voyage',
    nameAr: 'قالب الرحلات الداخلية',
    nameFr: 'Modèle Voyages Nationaux',
    badgeAr: 'دافئ · عائلي',
    badgeFr: 'Chaleureux · Groupe',
    descriptionAr:
      'تصميم مشرق ومرحّب للرحلات الداخلية داخل الجزائر مع تركيز واضح على المحطات والمسار وخيارات المجموعات.',
    descriptionFr:
      'Présentation chaleureuse et lumineuse pour les séjours nationaux en Algérie avec focus sur le parcours.',
    previewImage: TRAVEL_MEDIA.flight,
    swatchBg: '#FAF4EC',
    swatchAccent: '#5B0B14',
    swatchText: '#B68A4C',
    pageBg: 'bg-[#FAF4EC] text-[#1F0B0D]',
    sectionAltBg: 'bg-[#F1E6D9]',
    cardBg: 'bg-[#FFFDFA]',
    cardBorder: 'border-[#E5D3C1]',
    headingText: 'text-[#3A080E]',
    bodyText: 'text-[#4B312E]',
    mutedText: 'text-[#765A54]',
    accentText: 'text-[#630A13]',
    accentBg: 'bg-[#5B0B14] text-[#FAF5EE]',
    accentLine: 'bg-[#B68A4C]',
    darkBandBg: 'bg-[#34060B] text-[#FAF5EE]',
    darkBandText: 'text-[#FAF5EE]',
    darkBandMuted: 'text-[#EBD6D2]',
    ctaBg: 'bg-[#630A13] hover:bg-[#7A0E19] text-[#FAF5EE]',
    ctaText: 'text-[#DFBE87]',
    heroScrim:
      'linear-gradient(180deg, rgba(40,6,10,0.45) 0%, rgba(40,6,10,0.25) 42%, rgba(40,6,10,0.88) 100%)',
    isDarkTheme: false,
    heroAlign: 'start',
    galleryStyle: 'mosaic',
    itineraryStyle: 'route',
  },
];

export function resolveOfferTemplateId(offer: Partial<TravelOffer>): OfferTemplateId {
  const raw = (offer.templateId || '').trim();
  if (CINEMATIC_TEMPLATES.some((t) => t.id === raw)) {
    return raw as OfferTemplateId;
  }
  switch (offer.categoryId) {
    case 'umrah_hajj':
    case 'umrah':
    case 'hajj':
      return 'umrah_cinematic';
    case 'international':
      return 'international_city';
    case 'hotels':
      return 'hotel_luxury';
    case 'domestic':
      return 'domestic_voyage';
    default:
      return 'international_city';
  }
}

export function getOfferTemplateDef(templateId?: string, categoryId?: string): CinematicTemplateDef {
  const resolved = resolveOfferTemplateId({ templateId, categoryId });
  return CINEMATIC_TEMPLATES.find((t) => t.id === resolved) || CINEMATIC_TEMPLATES[0];
}

export function getOfferHeroImage(offer: Partial<TravelOffer>): string {
  const candidate =
    offer.heroImageUrl?.trim() ||
    offer.gallery?.find((g) => g?.url?.trim())?.url?.trim() ||
    offer.imageUrl?.trim();
  if (candidate) return candidate;
  return getCategoryImage(offer.categoryId);
}

/**
 * Returns ONLY unique non-empty image URLs provided on the offer.
 * Never duplicates one image across multiple gallery slots.
 */
export function getOfferUniqueGallery(offer: Partial<TravelOffer>): OfferGalleryItem[] {
  const seen = new Set<string>();
  const result: OfferGalleryItem[] = [];

  const pushUnique = (item: OfferGalleryItem | null | undefined) => {
    const cleanUrl = item?.url?.trim();
    if (!cleanUrl || seen.has(cleanUrl)) return;
    seen.add(cleanUrl);
    result.push({
      url: cleanUrl,
      captionAr: item?.captionAr?.trim() || '',
      captionFr: item?.captionFr?.trim() || '',
    });
  };

  if (offer.heroImageUrl?.trim()) {
    pushUnique({ url: offer.heroImageUrl.trim(), captionAr: offer.titleAr, captionFr: offer.titleFr });
  }
  if (Array.isArray(offer.gallery)) {
    for (const item of offer.gallery) {
      pushUnique(item);
    }
  }
  if (offer.imageUrl?.trim()) {
    pushUnique({ url: offer.imageUrl.trim(), captionAr: offer.titleAr, captionFr: offer.titleFr });
  }

  return result;
}

export function computeOfferDurationDays(departureDate?: string, returnDate?: string): number | null {
  if (!departureDate || !returnDate) return null;
  const start = Date.parse(departureDate);
  const end = Date.parse(returnDate);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return Math.max(1, Math.round((end - start) / 86400000) + 1);
}

export function parseEmbedVideo(rawUrl?: string): { kind: 'iframe' | 'video'; src: string } | null {
  const url = (rawUrl || '').trim();
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

    // YouTube
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) {
        return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${v}` };
      }
      const embedMatch = parsed.pathname.match(/^\/(embed|shorts)\/([a-zA-Z0-9_-]{6,20})/);
      if (embedMatch) {
        return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${embedMatch[2]}` };
      }
    }
    if (host === 'youtu.be') {
      const id = parsed.pathname.replace(/^\//, '').split('/')[0];
      if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${id}` };
      }
    }

    // Vimeo
    if (host === 'vimeo.com') {
      const id = parsed.pathname.replace(/^\//, '').split('/')[0];
      if (id && /^\d{5,15}$/.test(id)) {
        return { kind: 'iframe', src: `https://player.vimeo.com/video/${id}` };
      }
    }

    // Direct video URL
    if (/\.(mp4|webm|ogg|mov)(\?|$)/i.test(url)) {
      return { kind: 'video', src: url };
    }

    return null;
  } catch {
    return null;
  }
}

export function getOfferLowestPrice(offer: TravelOffer): number {
  const validOptionPrices = (offer.roomOptions || [])
    .map((r) => Number(r.priceDzd))
    .filter((n) => Number.isFinite(n) && n > 0);
  if (validOptionPrices.length > 0) {
    return Math.min(...validOptionPrices);
  }
  return Number(offer.priceDzd) || 0;
}
