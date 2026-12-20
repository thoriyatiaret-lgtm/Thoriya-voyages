export const TRAVEL_MEDIA = {
  // Authentic, visually verified 1920px photographs — Makkah & Medina
  kaabaArch: '/src/assets/images/real/unsplash_kaaba_arch.jpg',        // 1920x2400 (4:5 portrait)
  kaabaTawaf: '/src/assets/images/real/unsplash_kaaba_tawaf.jpg',      // 1920x2400 (4:5 portrait)
  kaabaHajj: '/src/assets/images/real/wm_kaaba_hajj.jpg',              // 1920x1346 (landscape)
  medinaDome: '/src/assets/images/real/wm_medina_dome.jpg',            // 1920x1280 (3:2 landscape)

  // Authentic, visually verified 1920px photographs — Istanbul
  istanbulSunset: '/src/assets/images/real/wm_istanbul_blue_sunset.jpg', // 1920x1280 (3:2 crimson sunset)
  istanbulOrtakoy: '/src/assets/images/real/wm_istanbul_ortakoy.jpg',    // 1920x1280 (3:2 Bosphorus)
  istanbulHagia: '/src/assets/images/real/wm_hagia_sophia.jpg',          // 1920x1282 (3:2 Hagia Sophia)
  istanbulBlue: '/src/assets/images/real/wm_istanbul_blue_ext.jpg',      // 1920x1253 (3:2 Blue Mosque)

  // Aviation & Hospitality
  flight: '/src/assets/images/dest_luxury_flight_1797701418333.jpg',
  hotel: '/src/assets/images/dest_boutique_hotel_1797701417292.jpg',

  // Convenient aliases for existing staff/portal views (Makkah & Istanbul real photos only)
  mecca: '/src/assets/images/real/wm_kaaba_hajj.jpg',
  istanbul: '/src/assets/images/real/wm_istanbul_ortakoy.jpg',
  medina: '/src/assets/images/real/wm_medina_dome.jpg',
  djanet: '/src/assets/images/real/wm_istanbul_blue_sunset.jpg',
} as const;

export const HERO_SLIDES = [
  {
    id: 'makkah',
    image: TRAVEL_MEDIA.kaabaHajj,
    labelAr: 'مكة المكرمة',
    labelFr: 'La Mecque',
    kickerAr: 'العمرة والحج',
    kickerFr: 'Omra et Hajj',
    titleAr: 'رحلتك إلى الحرمين تبدأ بتنظيم يليق بها',
    titleFr: 'Votre voyage vers les Lieux Saints organisé avec soin',
    subtitleAr:
      'برامج العمرة والحج والرحلات الدولية وتذاكر الطيران والفنادق والتأشيرات بإشراف مباشر من تيارت',
    subtitleFr:
      'Omra et Hajj, voyages internationaux, billetterie, hôtels et visas avec suivi direct depuis Tiaret',
    objectPosition: 'object-[50%_38%]',
  },
  {
    id: 'istanbul',
    image: TRAVEL_MEDIA.istanbulSunset,
    labelAr: 'إسطنبول',
    labelFr: 'Istanbul',
    kickerAr: 'رحلات دولية',
    kickerFr: 'Voyages internationaux',
    titleAr: 'إسطنبول كما تحب أن تكتشفها',
    titleFr: 'Istanbul comme vous aimez la découvrir',
    subtitleAr:
      'برامج مختارة إلى تركيا ووجهات دولية تشمل الطيران والإقامة الفندقية والاستقبال مع متابعة دقيقة',
    subtitleFr:
      'Séjours sélectionnés en Turquie et à l’international incluant vols, hôtels et accueil personnalisé',
    objectPosition: 'object-center',
  },
  {
    id: 'ortakoy',
    image: TRAVEL_MEDIA.istanbulOrtakoy,
    labelAr: 'طلب مباشر',
    labelFr: 'Demande directe',
    kickerAr: 'مرافقة شخصية',
    kickerFr: 'Accompagnement personnalisé',
    titleAr: 'اطلب خدمتك في دقائق دون إنشاء حساب',
    titleFr: 'Envoyez votre demande en quelques instants sans compte',
    subtitleAr:
      'اختر الخدمة وأرسل التفاصيل مباشرة إلى فريق ثريا للأسفار أو عبر واتساب ونحن نقترح عليك الأنسب',
    subtitleFr:
      'Choisissez votre service et transmettez vos besoins à notre équipe ou sur WhatsApp',
    objectPosition: 'object-center',
  },
] as const;

export function getCategoryImage(categoryId?: string): string {
  switch (categoryId) {
    case 'umrah_hajj':
    case 'umrah':
    case 'hajj':
      return TRAVEL_MEDIA.medinaDome;
    case 'international':
      return TRAVEL_MEDIA.istanbulOrtakoy;
    case 'flights':
      return TRAVEL_MEDIA.flight;
    case 'hotels':
      return TRAVEL_MEDIA.hotel;
    case 'visas':
      return TRAVEL_MEDIA.istanbulHagia;
    case 'domestic':
      return TRAVEL_MEDIA.hotel;
    default:
      return TRAVEL_MEDIA.istanbulBlue;
  }
}
