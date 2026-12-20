import type { Language, ServiceRequestStatus, ServiceRequestType } from '../types/models';

export const BRAND_LOGO_PATH = '/assets/aistudio/1797613392502_33124025.jpg';

export interface OfferTemplate {
  id: string;
  templateId?: string;
  nameAr: string;
  nameFr: string;
  categoryId: string;
  destinationAr: string;
  destinationFr: string;
  defaultDurationDays: number;
  defaultSeats: number;
  roomTypes: string[];
  descriptionAr: string;
  descriptionFr: string;
  inclusionsAr: string[];
  inclusionsFr: string[];
  exclusionsAr: string[];
  exclusionsFr: string[];
  requiredDocsAr: string;
  requiredDocsFr: string;
  bookingTermsAr: string;
  bookingTermsFr: string;
}

export const DEFAULT_SERVICE_CATEGORIES = [
  {
    id: 'umrah_hajj',
    nameAr: 'العمرة والحج',
    nameFr: 'Omra & Hajj',
    descriptionAr: 'برامج عمرة وحج متكاملة بإقامة قريبة من الحرمين ومرافقة دينية وإدارية',
    descriptionFr:
      'Programmes Omra et Hajj complets avec hébergement proche des Lieux Saints et accompagnement',
    iconKey: 'moon',
    sortOrder: 1,
  },
  {
    id: 'international',
    nameAr: 'الرحلات الدولية',
    nameFr: 'Voyages Internationaux',
    descriptionAr: 'إسطنبول وتركيا ووجهات دولية مختارة مع تنظيم شامل للرحلة',
    descriptionFr:
      'Istanbul, Turquie et destinations internationales avec organisation complète',
    iconKey: 'globe',
    sortOrder: 2,
  },
  {
    id: 'domestic',
    nameAr: 'الرحلات الداخلية',
    nameFr: 'Voyages Nationaux',
    descriptionAr: 'عروض الرحلات الداخلية ستتوفر قريباً عند نشر البرامج الرسمية للوكالة',
    descriptionFr:
      'Les séjours nationaux seront publiés prochainement dès l’ouverture des programmes',
    iconKey: 'compass',
    sortOrder: 3,
  },
  {
    id: 'flights',
    nameAr: 'تذاكر الطيران',
    nameFr: 'Billetterie Aérienne',
    descriptionAr: 'طلب تذاكر ذهاب أو ذهاب وعودة لجميع الخطوط الجوية مع متابعة شخصية',
    descriptionFr:
      'Demandes de billets aller simple ou aller-retour toutes compagnies avec suivi personnalisé',
    iconKey: 'plane',
    sortOrder: 4,
  },
  {
    id: 'hotels',
    nameAr: 'حجوزات الفنادق',
    nameFr: 'Réservations Hôtelières',
    descriptionAr: 'نبحث لك عن الفندق الأنسب حسب المدينة والميزانية والمواصفات التي تفضلها',
    descriptionFr:
      'Nous recherchons l’hôtel idéal selon votre ville, budget et critères souhaités',
    iconKey: 'building',
    sortOrder: 5,
  },
  {
    id: 'visas',
    nameAr: 'التأشيرات والفيزا السياحية',
    nameFr: 'Visas & Dossiers',
    descriptionAr: 'مرافقة في تجهيز ملفات التأشيرات السياحية وتوضيح الوثائق المطلوبة',
    descriptionFr:
      'Accompagnement dans la préparation des dossiers de visas touristiques et pièces requises',
    iconKey: 'passport',
    sortOrder: 6,
  },
];

export const OFFER_TEMPLATES: OfferTemplate[] = [
  {
    id: 'tpl_umrah_classic',
    templateId: 'umrah_cinematic',
    nameAr: 'قالب عمرة ميسرة (14 يوم)',
    nameFr: 'Modèle Omra Essentielle (14 jours)',
    categoryId: 'umrah_hajj',
    destinationAr: 'مكة المكرمة والمدينة المنورة',
    destinationFr: 'La Mecque & Médine',
    defaultDurationDays: 14,
    defaultSeats: 45,
    roomTypes: ['ثنائية / Double', 'ثلاثية / Triple', 'رباعية / Quadruple'],
    descriptionAr:
      'برنامج عمرة متكامل يشمل تذكرة الطيران والتأشيرة والإقامة الفندقية والنقل بين الحرمين مع مرشد ديني مرافق',
    descriptionFr:
      'Programme Omra complet incluant vol, visa, hébergement hôtelier, transferts et accompagnement',
    inclusionsAr: ['تذكرة الطيران ذهاب وإياب', 'تأشيرة العمرة', 'النقل بالحافلات المكيفة', 'مرشد ديني مرافق'],
    inclusionsFr: ['Vol aller-retour', 'Visa Omra', 'Transferts climatisés', 'Guide accompagnateur'],
    exclusionsAr: ['المصاريف الشخصية', 'الوجبات غير المذكورة'],
    exclusionsFr: ['Dépenses personnelles', 'Repas non mentionnés'],
    requiredDocsAr: 'جواز سفر ساري المفعول لمدة 6 أشهر على الأقل وصور شمسية بخلفية بيضاء',
    requiredDocsFr: 'Passeport valide au moins 6 mois et photos d’identité sur fond blanc',
    bookingTermsAr: 'يتم تأكيد المقعد بعد التحقق من الدفعة الأولى واستلام الوثائق المطلوبة',
    bookingTermsFr: 'La place est confirmée après validation de l’acompte et réception du dossier',
  },
  {
    id: 'tpl_hajj',
    templateId: 'umrah_cinematic',
    nameAr: 'قالب برنامج الحج',
    nameFr: 'Modèle Programme Hajj',
    categoryId: 'umrah_hajj',
    destinationAr: 'مكة المكرمة والمدينة المنورة',
    destinationFr: 'La Mecque & Médine',
    defaultDurationDays: 21,
    defaultSeats: 40,
    roomTypes: ['ثنائية / Double', 'ثلاثية / Triple', 'رباعية / Quadruple'],
    descriptionAr:
      'تأطير متكامل لمناسك الحج مع سكن قريب من الحرمين ومرافقة إدارية ودينية متواصلة',
    descriptionFr:
      'Encadrement complet pour le Hajj avec hébergement sélectionné et accompagnement continu',
    inclusionsAr: ['الطيران', 'السكن في مكة والمدينة', 'النقل الرسمي', 'المرافقة الدينية'],
    inclusionsFr: ['Vols', 'Hébergement Mecque & Médine', 'Transferts', 'Accompagnement'],
    exclusionsAr: ['الهدي', 'المصاريف الشخصية'],
    exclusionsFr: ['Sacrifice (Hady)', 'Dépenses personnelles'],
    requiredDocsAr: 'جواز السفر وشهادة النجاح في القرعة والوثائق الرسمية المطلوبة للموسم',
    requiredDocsFr: 'Passeport, attestation officielle et dossier requis pour la saison',
    bookingTermsAr: 'يخضع البرنامج للوائح التنظيمية المعتمدة لكل موسم',
    bookingTermsFr: 'Soumis à la réglementation officielle de la saison en cours',
  },
  {
    id: 'tpl_istanbul',
    templateId: 'international_city',
    nameAr: 'قالب رحلة إسطنبول السياحية',
    nameFr: 'Modèle Séjour Istanbul',
    categoryId: 'international',
    destinationAr: 'إسطنبول، تركيا',
    destinationFr: 'Istanbul, Turquie',
    defaultDurationDays: 8,
    defaultSeats: 30,
    roomTypes: ['فردية / Single', 'ثنائية / Double', 'ثلاثية / Triple'],
    descriptionAr:
      'إقامة سياحية في قلب إسطنبول مع إفطار صباحي يومي واستقبال من المطار ومرافقة سياحية',
    descriptionFr:
      'Séjour au cœur d’Istanbul avec petit-déjeuner quotidien, transferts aéroport et assistance sur place',
    inclusionsAr: ['تذكرة الطيران', 'إقامة فندقية مع فطور', 'نقل المطار ذهاب وإياب', 'مرافقة سياحية'],
    inclusionsFr: ['Billet d’avion', 'Hôtel avec petit-déjeuner', 'Transferts aéroport', 'Assistance touristique'],
    exclusionsAr: ['الرحلات الاختيارية', 'التأشيرة إن لزمت', 'المصاريف الشخصية'],
    exclusionsFr: ['Excursions optionnelles', 'Visa si requis', 'Dépenses personnelles'],
    requiredDocsAr: 'جواز سفر بيومتري ساري المفعول لمدة 6 أشهر على الأقل',
    requiredDocsFr: 'Passeport biométrique valide au moins 6 mois',
    bookingTermsAr: 'الأسعار والتواريخ خاضعة للتوفر عند تأكيد الحجز',
    bookingTermsFr: 'Tarifs et dates soumis à disponibilité lors de la confirmation',
  },
  {
    id: 'tpl_domestic_generic',
    templateId: 'domestic_voyage',
    nameAr: 'قالب رحلة داخلية جديدة',
    nameFr: 'Modèle Nouveau Séjour National',
    categoryId: 'domestic',
    destinationAr: '',
    destinationFr: '',
    defaultDurationDays: 4,
    defaultSeats: 25,
    roomTypes: ['فردية / Single', 'ثنائية / Double', 'عائلية / Familiale'],
    descriptionAr: '',
    descriptionFr: '',
    inclusionsAr: ['الإقامة', 'النقل المنظم', 'المرافقة'],
    inclusionsFr: ['Hébergement', 'Transport organisé', 'Accompagnement'],
    exclusionsAr: ['المصاريف الشخصية'],
    exclusionsFr: ['Dépenses personnelles'],
    requiredDocsAr: 'بطاقة التعريف الوطنية البيومترية.',
    requiredDocsFr: 'Carte nationale d’identité biométrique.',
    bookingTermsAr: 'يرجى تحديد شروط الحجز والإلغاء قبل النشر.',
    bookingTermsFr: 'Précisez les conditions de réservation et d’annulation avant publication.',
  },
  {
    id: 'tpl_flight_pkg',
    templateId: 'international_city',
    nameAr: 'قالب باقة تذكرة طيران',
    nameFr: 'Modèle Billet d’Avion',
    categoryId: 'flights',
    destinationAr: 'وجهة دولية',
    destinationFr: 'Destination internationale',
    defaultDurationDays: 10,
    defaultSeats: 25,
    roomTypes: ['اقتصادية / Economy', 'أعمال / Business'],
    descriptionAr:
      'عرض تذاكر طيران مع أمتعة مسجلة ودعم لتغيير التواريخ حسب شروط الشركة الناقلة.',
    descriptionFr:
      'Offre billet d’avion avec bagage en soute et assistance modification selon conditions compagnie.',
    inclusionsAr: ['حقيبة مشحونة', 'حقيبة يد', 'متابعة الحجز'],
    inclusionsFr: ['Bagage en soute', 'Bagage cabine', 'Assistance réservation'],
    exclusionsAr: ['رسوم تعديل التذكرة عند الطلب'],
    exclusionsFr: ['Frais de modification éventuels'],
    requiredDocsAr: 'نسخة من جواز السفر البيومتري.',
    requiredDocsFr: 'Copie du passeport biométrique.',
    bookingTermsAr: 'يتم تأكيد السعر النهائي عند إصدار التذكرة.',
    bookingTermsFr: 'Tarif final confirmé à l’émission du billet.',
  },
  {
    id: 'tpl_hotel_stay',
    templateId: 'hotel_luxury',
    nameAr: 'قالب إقامة فندقية',
    nameFr: 'Modèle Séjour Hôtelier',
    categoryId: 'hotels',
    destinationAr: 'وجهة فندقية',
    destinationFr: 'Destination hôtelière',
    defaultDurationDays: 4,
    defaultSeats: 15,
    roomTypes: ['فردية / Single', 'ثنائية / Double', 'جناح / Suite'],
    descriptionAr: 'حجز فندقي مرن يشمل الإفطار الصباحي أو نصف إقامة حسب الاختيار.',
    descriptionFr: 'Réservation hôtelière flexible en petit-déjeuner ou demi-pension.',
    inclusionsAr: ['إقامة مريحة', 'فطور الصباح', 'متابعة التأكيد'],
    inclusionsFr: ['Hébergement confortable', 'Petit-déjeuner', 'Suivi de confirmation'],
    exclusionsAr: ['الضرائب المحلية إن وجدت'],
    exclusionsFr: ['Taxes locales éventuelles'],
    requiredDocsAr: 'وثيقة الهوية أو جواز السفر حسب الوجهة.',
    requiredDocsFr: 'Pièce d’identité ou passeport selon destination.',
    bookingTermsAr: 'يُؤكد الحجز الفندقي بعد موافقة الفندق وإتمام الدفع.',
    bookingTermsFr: 'Confirmation après accord de l’hôtel et validation du paiement.',
  },
];

export const REQUEST_SERVICE_LABELS: Record<ServiceRequestType, Record<Language, string>> = {
  umrah: { ar: 'العمرة', fr: 'Omra' },
  hajj: { ar: 'الحج', fr: 'Hajj' },
  international: { ar: 'رحلة دولية', fr: 'Voyage international' },
  domestic: { ar: 'رحلة داخلية', fr: 'Voyage national' },
  flights: { ar: 'تذاكر الطيران', fr: 'Billets d’avion' },
  hotels: { ar: 'حجوزات الفنادق', fr: 'Réservation d’hôtel' },
  visas: { ar: 'التأشيرات والفيزا', fr: 'Visas touristiques' },
  assistant_lead: { ar: 'متابعة من المساعد الذكي', fr: 'Suivi Assistant IA' },
  other: { ar: 'استفسار عام', fr: 'Demande générale' },
};

export const REQUEST_STATUS_LABELS: Record<ServiceRequestStatus, Record<Language, string>> = {
  new: { ar: 'جديد', fr: 'Nouveau' },
  reviewing: { ar: 'قيد المراجعة', fr: 'En révision' },
  contacted: { ar: 'تم التواصل', fr: 'Contacté' },
  awaiting_info: { ar: 'بانتظار معلومات', fr: 'Infos attendues' },
  quoted: { ar: 'تم تقديم عرض', fr: 'Offre envoyée' },
  awaiting_payment: { ar: 'بانتظار الدفع', fr: 'Paiement attendu' },
  confirmed: { ar: 'مؤكد', fr: 'Confirmé' },
  completed: { ar: 'مكتمل', fr: 'Terminé' },
  cancelled: { ar: 'مرفوض / ملغى', fr: 'Refusé / Annulé' },
};

export const ROLE_LABELS: Record<'admin' | 'employee' | 'customer', Record<Language, string>> = {
  admin: { ar: 'المدير العام / المالك', fr: 'Administrateur / Gérant' },
  employee: { ar: 'موظف عمليات', fr: 'Agent Opérationnel' },
  customer: { ar: 'زبون', fr: 'Client' },
};

export const BOOKING_STATUS_LABELS: Record<string, Record<Language, string>> = {
  pending: { ar: 'قيد الانتظار', fr: 'En attente' },
  confirmed: { ar: 'مؤكد', fr: 'Confirmé' },
  completed: { ar: 'مكتمل', fr: 'Terminé' },
  cancelled: { ar: 'ملغى', fr: 'Annulé' },
};

export const VERIFICATION_LABELS: Record<string, Record<Language, string>> = {
  pending: { ar: 'قيد المراجعة', fr: 'En révision' },
  approved: { ar: 'تم التحقق', fr: 'Approuvé' },
  rejected: { ar: 'مرفوض', fr: 'Rejeté' },
};

export const OFFER_STATUS_LABELS: Record<string, Record<Language, string>> = {
  draft: { ar: 'مسودة', fr: 'Brouillon' },
  published: { ar: 'منشور', fr: 'Publié' },
  archived: { ar: 'مؤرشف', fr: 'Archivé' },
};

export const LEDGER_TYPE_LABELS: Record<string, Record<Language, string>> = {
  income: { ar: 'مدخول محقق', fr: 'Recette vérifiée' },
  expense: { ar: 'مصروف', fr: 'Dépense' },
  refund: { ar: 'استرداد للزبون', fr: 'Remboursement' },
  customer_debt: { ar: 'ذمة زبون', fr: 'Créance client' },
  supplier_debt: { ar: 'دين مورد', fr: 'Dette fournisseur' },
  correction: { ar: 'قيد تصحيحي', fr: 'Écriture corrective' },
  reversal: { ar: 'قيد عكسي', fr: 'Contre-passation' },
};

export const PAYMENT_METHOD_LABELS: Record<string, Record<Language, string>> = {
  ccp: { ar: 'بريد الجزائر (CCP)', fr: 'CCP Algérie Poste' },
  baridimob: { ar: 'بريدي موب (BaridiMob)', fr: 'BaridiMob' },
  cash: { ar: 'نقداً بالوكالة', fr: 'Espèces en agence' },
  bank: { ar: 'تحويل بنكي', fr: 'Virement bancaire' },
  adjustment: { ar: 'تسوية محاسبية', fr: 'Ajustement comptable' },
};

export function tr(lang: Language, ar: string, fr: string): string {
  return lang === 'ar' ? ar : fr;
}
