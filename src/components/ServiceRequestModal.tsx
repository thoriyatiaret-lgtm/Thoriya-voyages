import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Check,
  CheckCircle2,
  FileCheck2,
  Globe2,
  Landmark,
  Map,
  MessageCircle,
  MoonStar,
  PlaneTakeoff,
  ShieldAlert,
} from 'lucide-react';
import { db, generateSafeId, todayIso } from '../lib/firebase';
import {
  buildRequestWhatsAppMessage,
  buildWhatsAppUrl,
} from '../lib/contact';
import { REQUEST_SERVICE_LABELS, tr } from '../lib/i18n';
import type {
  AgencySettings,
  Language,
  ServiceRequest,
  ServiceRequestType,
  TravelOffer,
} from '../types/models';
import { LUXE_EASE } from './ui/MotionPrimitives';
import { Button, FeedbackBanner, Field, inputClass, Modal } from './ui/Primitives';

const SERVICE_OPTIONS: {
  id: ServiceRequestType;
  labelAr: string;
  labelFr: string;
  descAr: string;
  descFr: string;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}[] = [
  {
    id: 'umrah',
    labelAr: 'العمرة',
    labelFr: 'Omra',
    descAr: 'برامج منظمة قرب الحرمين',
    descFr: 'Programmes près des Lieux Saints',
    Icon: MoonStar,
  },
  {
    id: 'hajj',
    labelAr: 'الحج',
    labelFr: 'Hajj',
    descAr: 'مرافقة موسم الحج الرسمي',
    descFr: 'Encadrement officiel du Hajj',
    Icon: Landmark,
  },
  {
    id: 'international',
    labelAr: 'رحلة دولية',
    labelFr: 'International',
    descAr: 'إسطنبول ووجهات خارجية',
    descFr: 'Istanbul et destinations mondiales',
    Icon: Globe2,
  },
  {
    id: 'domestic',
    labelAr: 'رحلة داخلية',
    labelFr: 'National',
    descAr: 'طلبات سياحية داخل الجزائر',
    descFr: 'Demandes de séjours en Algérie',
    Icon: Map,
  },
  {
    id: 'flights',
    labelAr: 'تذاكر الطيران',
    labelFr: 'Vols',
    descAr: 'ذهاب أو ذهاب وعودة',
    descFr: 'Aller simple ou aller-retour',
    Icon: PlaneTakeoff,
  },
  {
    id: 'hotels',
    labelAr: 'حجوزات الفنادق',
    labelFr: 'Hôtels',
    descAr: 'إقامة حسب المدينة والميزانية',
    descFr: 'Hébergement selon votre budget',
    Icon: BedDouble,
  },
  {
    id: 'visas',
    labelAr: 'التأشيرات والفيزا',
    labelFr: 'Visas',
    descAr: 'تحضير الملف والوثائق',
    descFr: 'Préparation complète du dossier',
    Icon: FileCheck2,
  },
];

type WizardStep = 1 | 2 | 3;

export function ServiceRequestModal({
  open,
  onClose,
  initialService = 'umrah',
  initialOffer = null,
  initialRoomPreference = '',
  lang,
  agencySettings,
}: {
  open: boolean;
  onClose: () => void;
  initialService?: ServiceRequestType;
  initialOffer?: TravelOffer | null;
  initialRoomPreference?: string;
  lang: Language;
  agencySettings: AgencySettings | null;
}) {
  const reduced = useReducedMotion();
  const [step, setStep] = useState<WizardStep>(1);
  const [serviceType, setServiceType] = useState<ServiceRequestType>(initialService);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedRequest, setSubmittedRequest] = useState<Partial<ServiceRequest> | null>(null);

  // Common fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [notes, setNotes] = useState('');

  // Flights
  const [departureCity, setDepartureCity] = useState('');
  const [destination, setDestination] = useState('');
  const [tripDirection, setTripDirection] = useState<'one_way' | 'round_trip'>('round_trip');
  const [departureDate, setDepartureDate] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [preferredAirline, setPreferredAirline] = useState('');
  const [letAgencyChooseAirline, setLetAgencyChooseAirline] = useState(true);
  const [adults, setAdults] = useState('1');
  const [children, setChildren] = useState('0');
  const [infants, setInfants] = useState('0');
  const [cabinClass, setCabinClass] = useState<'economy' | 'business' | 'agency_choice'>('economy');

  // Hotels
  const [hotelArea, setHotelArea] = useState('');
  const [checkInDate, setCheckInDate] = useState('');
  const [checkOutDate, setCheckOutDate] = useState('');
  const [roomsCount, setRoomsCount] = useState('1');
  const [guestsCount, setGuestsCount] = useState('2');
  const [hotelTier, setHotelTier] = useState('4 نجوم');
  const [budgetScope, setBudgetScope] = useState<'per_night' | 'total_stay'>('per_night');
  const [budgetAmount, setBudgetAmount] = useState('');
  const [specificHotelName, setSpecificHotelName] = useState('');
  const [letAgencyChooseHotel, setLetAgencyChooseHotel] = useState(true);

  // Visas
  const [nationality, setNationality] = useState(lang === 'ar' ? 'جزائرية' : 'Algérienne');
  const [visaType, setVisaType] = useState('سياحية / Touristique');
  const [hasPassport, setHasPassport] = useState(true);

  // General trip
  const [travelersCount, setTravelersCount] = useState('1');
  const [roomPreference, setRoomPreference] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setSubmittedRequest(null);
    if (initialOffer) {
      if (initialOffer.categoryId === 'umrah_hajj') setServiceType('umrah');
      else if (initialOffer.categoryId === 'international') setServiceType('international');
      else if (initialOffer.categoryId === 'domestic') setServiceType('domestic');
      else if (initialOffer.categoryId === 'flights') setServiceType('flights');
      else if (initialOffer.categoryId === 'hotels') setServiceType('hotels');
      else if (initialOffer.categoryId === 'visas') setServiceType('visas');
      else setServiceType(initialService);
      const resolvedDest = tr(lang, initialOffer.destinationAr, initialOffer.destinationFr);
      setDestination(resolvedDest);
      setDepartureDate(initialOffer.departureDate || '');
      setReturnDate(initialOffer.returnDate || '');
      if (initialOffer.categoryId === 'hotels') {
        setCountry(resolvedDest);
        setCheckInDate(initialOffer.departureDate || '');
        setCheckOutDate(initialOffer.returnDate || '');
        const hotelLabel = tr(
          lang,
          initialOffer.hotelNameAr || '',
          initialOffer.hotelNameFr || initialOffer.hotelNameAr || ''
        );
        if (hotelLabel) {
          setSpecificHotelName(hotelLabel);
          setLetAgencyChooseHotel(false);
        }
      }
      setRoomPreference(initialRoomPreference || '');
      setStep(2);
    } else {
      setServiceType(initialService);
      setRoomPreference(initialRoomPreference || '');
      setStep(1);
    }
  }, [open, initialService, initialOffer, initialRoomPreference, lang]);

  const handleClose = () => {
    setSubmittedRequest(null);
    setErrorMsg(null);
    onClose();
  };

  const ForwardArrow = lang === 'ar' ? ArrowLeft : ArrowRight;
  const BackArrow = lang === 'ar' ? ArrowRight : ArrowLeft;

  const selectedServiceMeta =
    SERVICE_OPTIONS.find((s) => s.id === serviceType) || SERVICE_OPTIONS[0];
  const SelectedIcon = selectedServiceMeta.Icon;

  const validateDetailsStep = (): boolean => {
    setErrorMsg(null);
    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();

    if (!cleanName || cleanPhone.replace(/[^\d+]/g, '').length < 8) {
      setErrorMsg(
        tr(
          lang,
          'يرجى إدخال الاسم الكامل ورقم هاتف صحيح للتواصل',
          'Veuillez saisir votre nom complet et un numéro de téléphone valide'
        )
      );
      return false;
    }

    if (serviceType === 'flights') {
      if (!departureCity.trim() || !destination.trim() || !departureDate) {
        setErrorMsg(
          tr(
            lang,
            'يرجى تحديد مطار أو مدينة الانطلاق والوجهة وتاريخ الذهاب',
            'Veuillez indiquer la ville de départ, la destination et la date'
          )
        );
        return false;
      }
      if (tripDirection === 'round_trip' && !returnDate) {
        setErrorMsg(
          tr(
            lang,
            'يرجى تحديد تاريخ العودة لتذكرة الذهاب وعودة',
            'Veuillez choisir une date de retour pour un billet aller-retour'
          )
        );
        return false;
      }
    }

    if (serviceType === 'hotels' && (!country.trim() || !checkInDate || !checkOutDate)) {
      setErrorMsg(
        tr(
          lang,
          'يرجى تحديد البلد وتاريخي الوصول والمغادرة',
          'Veuillez indiquer le pays ainsi que les dates d’arrivée et de départ'
        )
      );
      return false;
    }

    if (serviceType === 'visas' && (!nationality.trim() || !destination.trim())) {
      setErrorMsg(
        tr(
          lang,
          'يرجى تحديد الجنسية والبلد المطلوب السفر إليه',
          'Veuillez indiquer votre nationalité et le pays de destination'
        )
      );
      return false;
    }

    return true;
  };

  const goToReview = () => {
    if (validateDetailsStep()) {
      setStep(3);
    }
  };

  const handleSubmit = async () => {
    if (!validateDetailsStep()) {
      setStep(2);
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    const id = generateSafeId('req');
    const year = new Date().getFullYear();
    const requestRef = `TH-${year}-${Math.floor(1000 + Math.random() * 9000)}`;

    const payload: Record<string, unknown> = {
      id,
      requestRef,
      serviceType,
      fullName: fullName.trim().slice(0, 140),
      phone: phone.trim().slice(0, 40),
      status: 'new',
      source: initialOffer ? 'offer_modal' : 'website_form',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (city.trim()) payload.city = city.trim().slice(0, 100);
    if (country.trim()) payload.country = country.trim().slice(0, 100);
    if (notes.trim()) payload.notes = notes.trim().slice(0, 2000);
    if (initialOffer) {
      payload.offerId = initialOffer.id.slice(0, 128);
      payload.offerTitle = tr(lang, initialOffer.titleAr, initialOffer.titleFr).slice(0, 180);
    }

    if (serviceType === 'flights') {
      payload.departureCity = departureCity.trim().slice(0, 120);
      payload.destination = destination.trim().slice(0, 140);
      payload.tripDirection = tripDirection;
      payload.departureDate = departureDate.slice(0, 25);
      if (tripDirection === 'round_trip' && returnDate) {
        payload.returnDate = returnDate.slice(0, 25);
      }
      payload.letAgencyChooseAirline = letAgencyChooseAirline;
      if (!letAgencyChooseAirline && preferredAirline.trim()) {
        payload.preferredAirline = preferredAirline.trim().slice(0, 100);
      }
      payload.adults = Math.max(0, Math.min(50, Number(adults) || 1));
      payload.children = Math.max(0, Math.min(50, Number(children) || 0));
      payload.infants = Math.max(0, Math.min(20, Number(infants) || 0));
      payload.cabinClass = cabinClass;
      if (budgetAmount.trim()) payload.budgetAmount = budgetAmount.trim().slice(0, 80);
    } else if (serviceType === 'hotels') {
      if (hotelArea.trim()) payload.hotelArea = hotelArea.trim().slice(0, 140);
      payload.checkInDate = checkInDate.slice(0, 25);
      payload.checkOutDate = checkOutDate.slice(0, 25);
      payload.roomsCount = Math.max(1, Math.min(50, Number(roomsCount) || 1));
      payload.guestsCount = Math.max(1, Math.min(100, Number(guestsCount) || 2));
      payload.adults = Math.max(0, Math.min(50, Number(adults) || 1));
      payload.children = Math.max(0, Math.min(50, Number(children) || 0));
      if (hotelTier.trim()) payload.hotelTier = hotelTier.trim().slice(0, 60);
      payload.budgetScope = budgetScope;
      if (budgetAmount.trim()) payload.budgetAmount = budgetAmount.trim().slice(0, 80);
      payload.letAgencyChooseHotel = letAgencyChooseHotel;
      if (!letAgencyChooseHotel && specificHotelName.trim()) {
        payload.specificHotelName = specificHotelName.trim().slice(0, 140);
      }
    } else if (serviceType === 'visas') {
      payload.nationality = nationality.trim().slice(0, 80);
      payload.destination = destination.trim().slice(0, 140);
      payload.visaType = visaType.trim().slice(0, 80);
      payload.travelersCount = Math.max(1, Math.min(100, Number(travelersCount) || 1));
      if (departureDate) payload.departureDate = departureDate.slice(0, 25);
      payload.hasPassport = hasPassport;
    } else {
      payload.travelersCount = Math.max(1, Math.min(100, Number(travelersCount) || 1));
      if (destination.trim()) payload.destination = destination.trim().slice(0, 140);
      if (departureDate) payload.departureDate = departureDate.slice(0, 25);
      if (returnDate) payload.returnDate = returnDate.slice(0, 25);
      if (roomPreference.trim()) payload.roomPreference = roomPreference.trim().slice(0, 80);
    }

    try {
      await setDoc(doc(db, 'serviceRequests', id), payload);
      setSubmittedRequest(payload as Partial<ServiceRequest>);
    } catch (err) {
      console.error('Failed to save service request:', err);
      setErrorMsg(
        tr(
          lang,
          'تعذر حفظ الطلب حالياً يرجى المحاولة مرة أخرى أو إرسال التفاصيل مباشرة عبر واتساب',
          'Impossible d’enregistrer la demande actuellement. Réessayez ou envoyez-la via WhatsApp'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappMessage = submittedRequest
    ? buildRequestWhatsAppMessage(submittedRequest, lang)
    : '';
  const whatsappUrl = buildWhatsAppUrl(
    agencySettings?.whatsapp || agencySettings?.phone,
    whatsappMessage
  );

  // Formatted summary lines for Step 3 pre-submission review
  const summaryItems: { label: string; value: string; ltr?: boolean }[] = [
    {
      label: tr(lang, 'الخدمة المطلوبة', 'Service'),
      value: tr(lang, selectedServiceMeta.labelAr, selectedServiceMeta.labelFr),
    },
    { label: tr(lang, 'الاسم الكامل', 'Nom complet'), value: fullName },
    { label: tr(lang, 'رقم الهاتف', 'Téléphone'), value: phone, ltr: true },
  ];

  if (initialOffer) {
    summaryItems.push({
      label: tr(lang, 'العرض المختار', 'Offre'),
      value: tr(lang, initialOffer.titleAr, initialOffer.titleFr),
    });
  }

  if (serviceType === 'flights') {
    summaryItems.push(
      {
        label: tr(lang, 'المسار', 'Trajet'),
        value: `${departureCity} ← ${destination}`,
      },
      {
        label: tr(lang, 'نوع التذكرة', 'Type'),
        value:
          tripDirection === 'round_trip'
            ? tr(lang, 'ذهاب وعودة', 'Aller-retour')
            : tr(lang, 'ذهاب فقط', 'Aller simple'),
      },
      {
        label: tr(lang, 'تاريخ الذهاب', 'Départ'),
        value: departureDate,
        ltr: true,
      }
    );
    if (tripDirection === 'round_trip' && returnDate) {
      summaryItems.push({
        label: tr(lang, 'تاريخ العودة', 'Retour'),
        value: returnDate,
        ltr: true,
      });
    }
    summaryItems.push({
      label: tr(lang, 'المسافرون', 'Passagers'),
      value: tr(
        lang,
        `${adults} بالغ · ${children} طفل · ${infants} رضيع`,
        `${adults} ad. · ${children} enf. · ${infants} bb.`
      ),
    });
    summaryItems.push({
      label: tr(lang, 'الدرجة', 'Classe'),
      value:
        cabinClass === 'economy'
          ? tr(lang, 'الاقتصادية', 'Économique')
          : cabinClass === 'business'
            ? tr(lang, 'الأعمال', 'Affaires')
            : tr(lang, 'اقتراح الوكالة', 'Suggestion agence'),
    });
    if (!letAgencyChooseAirline && preferredAirline.trim()) {
      summaryItems.push({
        label: tr(lang, 'الشركة المفضلة', 'Compagnie'),
        value: preferredAirline,
      });
    }
  } else if (serviceType === 'hotels') {
    summaryItems.push(
      {
        label: tr(lang, 'الموقع', 'Destination'),
        value: hotelArea ? `${country} — ${hotelArea}` : country,
      },
      {
        label: tr(lang, 'تاريخ الإقامة', 'Séjour'),
        value: `${checkInDate} → ${checkOutDate}`,
        ltr: true,
      },
      {
        label: tr(lang, 'الغرف والأشخاص', 'Chambres & personnes'),
        value: tr(
          lang,
          `${roomsCount} غرفة · ${guestsCount} أشخاص`,
          `${roomsCount} ch. · ${guestsCount} pers.`
        ),
      },
      {
        label: tr(lang, 'مستوى الفندق', 'Catégorie'),
        value: hotelTier,
      }
    );
    if (budgetAmount.trim()) {
      summaryItems.push({
        label: tr(lang, 'الميزانية', 'Budget'),
        value: `${budgetAmount} (${
          budgetScope === 'per_night'
            ? tr(lang, 'لليلة', 'par nuit')
            : tr(lang, 'للإقامة كاملة', 'total')
        })`,
      });
    }
    if (!letAgencyChooseHotel && specificHotelName.trim()) {
      summaryItems.push({
        label: tr(lang, 'الفندق المفضل', 'Hôtel souhaité'),
        value: specificHotelName,
      });
    }
  } else if (serviceType === 'visas') {
    summaryItems.push(
      { label: tr(lang, 'الجنسية', 'Nationalité'), value: nationality },
      { label: tr(lang, 'بلد الوجهة', 'Destination'), value: destination },
      { label: tr(lang, 'نوع التأشيرة', 'Type de visa'), value: visaType },
      {
        label: tr(lang, 'عدد المسافرين', 'Voyageurs'),
        value: travelersCount,
      },
      {
        label: tr(lang, 'جواز سفر ساري', 'Passeport valide'),
        value: hasPassport ? tr(lang, 'نعم', 'Oui') : tr(lang, 'لا', 'Non'),
      }
    );
    if (departureDate) {
      summaryItems.push({
        label: tr(lang, 'تاريخ السفر المتوقع', 'Date souhaitée'),
        value: departureDate,
        ltr: true,
      });
    }
  } else {
    if (city.trim()) {
      summaryItems.push({ label: tr(lang, 'الولاية / المدينة', 'Ville'), value: city });
    }
    if (destination.trim()) {
      summaryItems.push({ label: tr(lang, 'الوجهة', 'Destination'), value: destination });
    }
    summaryItems.push({
      label: tr(lang, 'عدد المسافرين', 'Voyageurs'),
      value: travelersCount,
    });
    if (departureDate) {
      summaryItems.push({
        label: tr(lang, 'تاريخ السفر المفضل', 'Date souhaitée'),
        value: departureDate,
        ltr: true,
      });
    }
    if (roomPreference.trim()) {
      summaryItems.push({
        label: tr(lang, 'نوع الغرفة', 'Chambre'),
        value: roomPreference,
      });
    }
  }

  const wizardSteps: { num: WizardStep; label: string }[] = [
    { num: 1, label: tr(lang, 'اختر الخدمة', 'Service') },
    { num: 2, label: tr(lang, 'التفاصيل والبيانات', 'Détails') },
    { num: 3, label: tr(lang, 'مراجعة وإرسال', 'Validation') },
  ];

  const stepMotion = {
    initial: reduced ? false : { opacity: 0, x: lang === 'ar' ? -14 : 14 },
    animate: { opacity: 1, x: 0 },
    exit: reduced ? undefined : { opacity: 0, x: lang === 'ar' ? 14 : -14 },
    transition: { duration: reduced ? 0 : 0.24, ease: LUXE_EASE },
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={
        submittedRequest
          ? tr(lang, 'تم استلام طلبك بنجاح', 'Demande reçue avec succès')
          : tr(lang, 'تقديم طلب خدمة', 'Demander un service')
      }
      subtitle={
        submittedRequest
          ? tr(
              lang,
              `الرقم المرجعي: ${submittedRequest.requestRef}`,
              `Référence : ${submittedRequest.requestRef}`
            )
          : tr(
              lang,
              'لا يشترط إنشاء حساب أو بريد إلكتروني — ثلاث خطوات واضحة فقط',
              'Aucun compte requis — trois étapes simples et rapides'
            )
      }
      maxWidth="max-w-3xl"
    >
      {submittedRequest ? (
        <div className="space-y-6 text-center py-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#ECFDF5] text-[#175B3A] flex items-center justify-center">
            <CheckCircle2 className="w-9 h-9" strokeWidth={1.75} />
          </div>

          <div className="space-y-2.5 max-w-xl mx-auto">
            <h4 className="font-display text-3xl font-extrabold text-[#1C080A]">
              {tr(
                lang,
                `شكراً لك يا ${submittedRequest.fullName}`,
                `Merci ${submittedRequest.fullName}`
              )}
            </h4>
            <p className="text-[15.5px] text-[#482E31] leading-relaxed">
              {tr(
                lang,
                'تم تسجيل طلبك في نظام ثريا للأسفار وسيراجعه فريقنا للتواصل معك بأدق الخيارات والأسعار الحالية إرسال الطلب لا يُعد حجزاً مؤكداً بعد',
                'Votre demande a bien été enregistrée. Un conseiller vous recontactera avec les meilleures options confirmées'
              )}
            </p>
          </div>

          <div className="bg-[#FAF6F1] border border-[#E5DACD] rounded-2xl p-5 max-w-md mx-auto space-y-2.5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#6C5356] font-semibold">
                {tr(lang, 'الرقم المرجعي', 'Référence')}
              </span>
              <span className="font-mono font-bold text-[#630A13] text-base">
                {submittedRequest.requestRef}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#6C5356] font-semibold">
                {tr(lang, 'الخدمة المطلوبة', 'Service')}
              </span>
              <span className="font-bold text-[#1C080A]">
                {submittedRequest.serviceType &&
                  REQUEST_SERVICE_LABELS[submittedRequest.serviceType]?.[lang]}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#6C5356] font-semibold">
                {tr(lang, 'رقم الهاتف', 'Téléphone')}
              </span>
              <span className="font-mono text-[#1C080A]" dir="ltr">
                {submittedRequest.phone}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 min-h-[54px] rounded-xl bg-[#1F7A4D] hover:bg-[#175F3B] text-white font-bold text-[15.5px] shadow-lg transition-colors"
            >
              <MessageCircle className="w-5 h-5" strokeWidth={1.75} />
              <span>{tr(lang, 'إرسال الطلب عبر واتساب', 'Envoyer via WhatsApp')}</span>
            </a>
            <Button variant="secondary" size="lg" onClick={handleClose} className="w-full sm:w-auto">
              {tr(lang, 'العودة إلى الموقع', 'Retour au site')}
            </Button>
          </div>
          <p className="text-xs text-[#6C5356]">
            {tr(
              lang,
              'يفتح زر واتساب المحادثة برسالة جاهزة دون إعادة كتابة بياناتك',
              'Le bouton WhatsApp ouvre la discussion avec un message pré-rempli'
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* 3-Step Visual Progress Bar */}
          <div className="grid grid-cols-3 gap-2 sm:gap-4 pb-5 border-b border-[#EAE1D7]">
            {wizardSteps.map((ws) => {
              const isDone = step > ws.num;
              const isCurrent = step === ws.num;
              return (
                <button
                  key={ws.num}
                  type="button"
                  onClick={() => {
                    if (ws.num < step) {
                      setErrorMsg(null);
                      setStep(ws.num);
                    }
                  }}
                  disabled={ws.num > step}
                  className={`flex flex-col sm:flex-row items-center gap-2 sm:gap-3 text-center sm:text-start transition-colors ${
                    ws.num < step ? 'cursor-pointer' : 'cursor-default'
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-xl font-mono text-sm font-bold flex items-center justify-center shrink-0 transition-all ${
                      isDone
                        ? 'bg-[#175B3A] text-white'
                        : isCurrent
                          ? 'bg-[#630A13] text-[#FAF5EE] shadow-md'
                          : 'bg-[#F3ECE3] text-[#8E7679]'
                    }`}
                  >
                    {isDone ? <Check className="w-4 h-4" strokeWidth={2.5} /> : ws.num}
                  </span>
                  <span
                    className={`text-[12.5px] sm:text-[14px] font-bold leading-tight ${
                      isCurrent
                        ? 'text-[#630A13]'
                        : isDone
                          ? 'text-[#1C080A]'
                          : 'text-[#8E7679]'
                    }`}
                  >
                    {ws.label}
                  </span>
                </button>
              );
            })}
          </div>

          {initialOffer && (
            <div className="bg-[#FDF8EE] border border-[#E6D1AA] rounded-2xl p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#8A672A]">
                  {tr(lang, 'العرض المختار', 'Offre sélectionnée')}
                </p>
                <p className="font-bold text-[#1C080A] mt-0.5 truncate">
                  {tr(lang, initialOffer.titleAr, initialOffer.titleFr)}
                </p>
              </div>
              <span className="font-mono text-xs font-bold text-[#630A13] bg-white px-3 py-1.5 rounded-lg border border-[#E6D1AA] shrink-0">
                {initialOffer.departureDate}
              </span>
            </div>
          )}

          {errorMsg && (
            <FeedbackBanner type="error" message={errorMsg} onClose={() => setErrorMsg(null)} />
          )}

          <AnimatePresence mode="wait">
            {/* =====================================
                STEP 1: CHOOSE SERVICE
                ===================================== */}
            {step === 1 && (
              <motion.div key="step-1" {...stepMotion} className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {SERVICE_OPTIONS.map(({ id, labelAr, labelFr, descAr, descFr, Icon }) => {
                    const active = serviceType === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setServiceType(id);
                          setErrorMsg(null);
                          setStep(2);
                        }}
                        className={`text-start rounded-2xl p-4 sm:p-5 border flex items-center gap-4 transition-all cursor-pointer group ${
                          active
                            ? 'bg-[#630A13] border-[#630A13] text-[#FAF5EE] shadow-lg'
                            : 'bg-[#FAF6F1] border-[#E5DACD] text-[#1C080A] hover:bg-white hover:border-[#8C111C]/50'
                        }`}
                      >
                        <div
                          className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                            active
                              ? 'bg-white/15 text-[#EAD5B0]'
                              : 'bg-white border border-[#EAE1D7] text-[#630A13] group-hover:bg-[#630A13] group-hover:text-[#FAF5EE]'
                          }`}
                        >
                          <Icon className="w-6 h-6" strokeWidth={1.75} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-display text-lg font-extrabold leading-tight">
                            {tr(lang, labelAr, labelFr)}
                          </p>
                          <p
                            className={`text-xs mt-1 leading-snug ${
                              active ? 'text-[#F2E4E6]/85' : 'text-[#6C5356]'
                            }`}
                          >
                            {tr(lang, descAr, descFr)}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#EAE1D7]">
                  <Button type="button" variant="secondary" onClick={handleClose}>
                    {tr(lang, 'إلغاء', 'Annuler')}
                  </Button>
                  <Button type="button" size="lg" onClick={() => setStep(2)}>
                    <span>{tr(lang, 'متابعة التفاصيل', 'Continuer')}</span>
                    <ForwardArrow className="w-5 h-5" strokeWidth={2} />
                  </Button>
                </div>
              </motion.div>
            )}

            {/* =====================================
                STEP 2: DETAILS & CONTACT INFO
                ===================================== */}
            {step === 2 && (
              <motion.div key="step-2" {...stepMotion} className="space-y-5">
                <div className="flex items-center justify-between gap-3 bg-[#FAF6F1] border border-[#E5DACD] rounded-2xl px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#630A13] text-[#EAD5B0] flex items-center justify-center shrink-0">
                      <SelectedIcon className="w-5 h-5" strokeWidth={1.75} />
                    </div>
                    <div>
                      <p className="text-[11.5px] font-semibold text-[#6C5356]">
                        {tr(lang, 'الخدمة المختارة', 'Service sélectionné')}
                      </p>
                      <p className="font-display font-extrabold text-[#1C080A] leading-none mt-0.5">
                        {tr(lang, selectedServiceMeta.labelAr, selectedServiceMeta.labelFr)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-xs font-bold text-[#630A13] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    {tr(lang, 'تغيير الخدمة', 'Changer')}
                  </button>
                </div>

                {/* Shared Contact Fields */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label={tr(lang, 'الاسم الكامل', 'Nom complet')} required>
                    <input
                      className={inputClass}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={tr(lang, 'مثال: محمد بن علي', 'Ex: Mohamed Benali')}
                    />
                  </Field>
                  <Field label={tr(lang, 'رقم الهاتف (واتساب)', 'Téléphone (WhatsApp)')} required>
                    <input
                      className={inputClass}
                      dir="ltr"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0550 00 00 00"
                    />
                  </Field>
                </div>

                {/* Flights Fields */}
                {serviceType === 'flights' && (
                  <div className="space-y-4 border-t border-[#EAE1D7] pt-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field label={tr(lang, 'مطار أو مدينة الانطلاق', 'Ville de départ')} required>
                        <input
                          className={inputClass}
                          value={departureCity}
                          onChange={(e) => setDepartureCity(e.target.value)}
                          placeholder={tr(lang, 'الجزائر / وهران / تيارت', 'Alger / Oran')}
                        />
                      </Field>
                      <Field label={tr(lang, 'الوجهة والبلد', 'Destination')} required>
                        <input
                          className={inputClass}
                          value={destination}
                          onChange={(e) => setDestination(e.target.value)}
                          placeholder={tr(lang, 'مثال: إسطنبول، تركيا', 'Ex: Istanbul, Turquie')}
                        />
                      </Field>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <Field label={tr(lang, 'نوع التذكرة', 'Type de billet')} required>
                        <select
                          className={inputClass}
                          value={tripDirection}
                          onChange={(e) =>
                            setTripDirection(e.target.value as 'one_way' | 'round_trip')
                          }
                        >
                          <option value="round_trip">{tr(lang, 'ذهاب وعودة', 'Aller-retour')}</option>
                          <option value="one_way">{tr(lang, 'ذهاب فقط', 'Aller simple')}</option>
                        </select>
                      </Field>
                      <Field label={tr(lang, 'تاريخ الذهاب', 'Date de départ')} required>
                        <input
                          type="date"
                          min={todayIso()}
                          className={inputClass}
                          value={departureDate}
                          onChange={(e) => setDepartureDate(e.target.value)}
                        />
                      </Field>
                      {tripDirection === 'round_trip' && (
                        <Field label={tr(lang, 'تاريخ العودة', 'Date de retour')} required>
                          <input
                            type="date"
                            min={departureDate || todayIso()}
                            className={inputClass}
                            value={returnDate}
                            onChange={(e) => setReturnDate(e.target.value)}
                          />
                        </Field>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <Field label={tr(lang, 'البالغون', 'Adultes')}>
                        <input
                          type="number"
                          min="1"
                          max="30"
                          className={inputClass}
                          value={adults}
                          onChange={(e) => setAdults(e.target.value)}
                        />
                      </Field>
                      <Field label={tr(lang, 'الأطفال', 'Enfants')}>
                        <input
                          type="number"
                          min="0"
                          max="20"
                          className={inputClass}
                          value={children}
                          onChange={(e) => setChildren(e.target.value)}
                        />
                      </Field>
                      <Field label={tr(lang, 'الرضع', 'Bébés')}>
                        <input
                          type="number"
                          min="0"
                          max="10"
                          className={inputClass}
                          value={infants}
                          onChange={(e) => setInfants(e.target.value)}
                        />
                      </Field>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field label={tr(lang, 'درجة السفر', 'Classe de voyage')}>
                        <select
                          className={inputClass}
                          value={cabinClass}
                          onChange={(e) =>
                            setCabinClass(e.target.value as 'economy' | 'business' | 'agency_choice')
                          }
                        >
                          <option value="economy">{tr(lang, 'الدرجة الاقتصادية', 'Économique')}</option>
                          <option value="business">{tr(lang, 'درجة الأعمال', 'Affaires')}</option>
                          <option value="agency_choice">{tr(lang, 'اقتراح الوكالة', 'Suggestion agence')}</option>
                        </select>
                      </Field>
                      <Field label={tr(lang, 'الميزانية التقريبية (اختياري)', 'Budget (optionnel)')}>
                        <input
                          className={inputClass}
                          value={budgetAmount}
                          onChange={(e) => setBudgetAmount(e.target.value)}
                          placeholder={tr(lang, 'مثال: 65,000 د.ج', 'Ex: 65 000 DA')}
                        />
                      </Field>
                    </div>

                    <div className="space-y-2.5">
                      <label className="inline-flex items-center gap-2.5 text-sm font-semibold text-[#1C080A] cursor-pointer">
                        <input
                          type="checkbox"
                          className="w-4 h-4 accent-[#630A13]"
                          checked={letAgencyChooseAirline}
                          onChange={(e) => setLetAgencyChooseAirline(e.target.checked)}
                        />
                        <span>
                          {tr(
                            lang,
                            'أترك اختيار شركة الطيران للوكالة حسب السعر والتوقيت الأنسب',
                            'Laisser l’agence choisir la meilleure compagnie'
                          )}
                        </span>
                      </label>
                      {!letAgencyChooseAirline && (
                        <input
                          className={inputClass}
                          value={preferredAirline}
                          onChange={(e) => setPreferredAirline(e.target.value)}
                          placeholder={tr(lang, 'شركة الطيران المفضلة', 'Compagnie souhaitée')}
                        />
                      )}
                    </div>
                  </div>
                )}

                {/* Hotels Fields */}
                {serviceType === 'hotels' && (
                  <div className="space-y-4 border-t border-[#EAE1D7] pt-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field label={tr(lang, 'البلد المطلوب للإقامة', 'Pays souhaité')} required>
                        <input
                          className={inputClass}
                          value={country}
                          onChange={(e) => setCountry(e.target.value)}
                          placeholder={tr(lang, 'مثال: تركيا / الجزائر', 'Ex: Turquie / Algérie')}
                        />
                      </Field>
                      <Field label={tr(lang, 'المدينة أو المنطقة المفضلة', 'Ville ou quartier')}>
                        <input
                          className={inputClass}
                          value={hotelArea}
                          onChange={(e) => setHotelArea(e.target.value)}
                          placeholder={tr(lang, 'مثال: السلطان أحمد / تقسيم', 'Ex: Sultanahmet / Taksim')}
                        />
                      </Field>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field label={tr(lang, 'تاريخ الوصول', 'Date d’arrivée')} required>
                        <input
                          type="date"
                          min={todayIso()}
                          className={inputClass}
                          value={checkInDate}
                          onChange={(e) => setCheckInDate(e.target.value)}
                        />
                      </Field>
                      <Field label={tr(lang, 'تاريخ المغادرة', 'Date de départ')} required>
                        <input
                          type="date"
                          min={checkInDate || todayIso()}
                          className={inputClass}
                          value={checkOutDate}
                          onChange={(e) => setCheckOutDate(e.target.value)}
                        />
                      </Field>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <Field label={tr(lang, 'الغرف', 'Chambres')}>
                        <input
                          type="number"
                          min="1"
                          max="30"
                          className={inputClass}
                          value={roomsCount}
                          onChange={(e) => setRoomsCount(e.target.value)}
                        />
                      </Field>
                      <Field label={tr(lang, 'الأشخاص', 'Personnes')}>
                        <input
                          type="number"
                          min="1"
                          max="60"
                          className={inputClass}
                          value={guestsCount}
                          onChange={(e) => setGuestsCount(e.target.value)}
                        />
                      </Field>
                      <Field label={tr(lang, 'البالغون', 'Adultes')}>
                        <input
                          type="number"
                          min="1"
                          max="40"
                          className={inputClass}
                          value={adults}
                          onChange={(e) => setAdults(e.target.value)}
                        />
                      </Field>
                      <Field label={tr(lang, 'الأطفال', 'Enfants')}>
                        <input
                          type="number"
                          min="0"
                          max="20"
                          className={inputClass}
                          value={children}
                          onChange={(e) => setChildren(e.target.value)}
                        />
                      </Field>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <Field label={tr(lang, 'مستوى الفندق', 'Catégorie')}>
                        <select
                          className={inputClass}
                          value={hotelTier}
                          onChange={(e) => setHotelTier(e.target.value)}
                        >
                          <option value="اقتصادي / 3 نجوم">{tr(lang, 'اقتصادي / 3 نجوم', 'Économique / 3★')}</option>
                          <option value="4 نجوم">{tr(lang, '4 نجوم', '4★')}</option>
                          <option value="5 نجوم / فاخر">{tr(lang, '5 نجوم / فاخر', '5★ Luxe')}</option>
                          <option value="اقتراح الوكالة">{tr(lang, 'اقتراح الوكالة', 'Suggestion agence')}</option>
                        </select>
                      </Field>
                      <Field label={tr(lang, 'الميزانية التقريبية', 'Budget')}>
                        <input
                          className={inputClass}
                          value={budgetAmount}
                          onChange={(e) => setBudgetAmount(e.target.value)}
                          placeholder={tr(lang, 'مثال: 15,000 د.ج', 'Ex: 15 000 DA')}
                        />
                      </Field>
                      <Field label={tr(lang, 'نطاق الميزانية', 'Base')}>
                        <select
                          className={inputClass}
                          value={budgetScope}
                          onChange={(e) =>
                            setBudgetScope(e.target.value as 'per_night' | 'total_stay')
                          }
                        >
                          <option value="per_night">{tr(lang, 'لليلة الواحدة', 'Par nuit')}</option>
                          <option value="total_stay">{tr(lang, 'للإقامة كاملة', 'Séjour complet')}</option>
                        </select>
                      </Field>
                    </div>

                    <div className="space-y-2.5">
                      <label className="inline-flex items-center gap-2.5 text-sm font-semibold text-[#1C080A] cursor-pointer">
                        <input
                          type="checkbox"
                          className="w-4 h-4 accent-[#630A13]"
                          checked={letAgencyChooseHotel}
                          onChange={(e) => setLetAgencyChooseHotel(e.target.checked)}
                        />
                        <span>
                          {tr(
                            lang,
                            'أترك للوكالة البحث عن الفندق الأنسب واقتراحه',
                            'Laisser l’agence proposer l’hôtel le plus adapté'
                          )}
                        </span>
                      </label>
                      {!letAgencyChooseHotel && (
                        <input
                          className={inputClass}
                          value={specificHotelName}
                          onChange={(e) => setSpecificHotelName(e.target.value)}
                          placeholder={tr(lang, 'اسم الفندق المطلوب', 'Nom de l’hôtel souhaité')}
                        />
                      )}
                    </div>
                  </div>
                )}

                {/* Visas Fields */}
                {serviceType === 'visas' && (
                  <div className="space-y-4 border-t border-[#EAE1D7] pt-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field label={tr(lang, 'الجنسية', 'Nationalité')} required>
                        <input
                          className={inputClass}
                          value={nationality}
                          onChange={(e) => setNationality(e.target.value)}
                        />
                      </Field>
                      <Field label={tr(lang, 'البلد المراد السفر إليه', 'Pays de destination')} required>
                        <input
                          className={inputClass}
                          value={destination}
                          onChange={(e) => setDestination(e.target.value)}
                          placeholder={tr(lang, 'مثال: تركيا / شنغن / الإمارات', 'Ex: Turquie / Schengen / Émirats')}
                        />
                      </Field>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <Field label={tr(lang, 'نوع التأشيرة', 'Type de visa')}>
                        <select
                          className={inputClass}
                          value={visaType}
                          onChange={(e) => setVisaType(e.target.value)}
                        >
                          <option value="سياحية / Touristique">{tr(lang, 'تأشيرة سياحية', 'Touristique')}</option>
                          <option value="عائلية / Familiale">{tr(lang, 'زيارة عائلية', 'Visite familiale')}</option>
                          <option value="أعمال / Affaires">{tr(lang, 'أعمال / مؤتمرات', 'Affaires')}</option>
                          <option value="عمرة / Omra">{tr(lang, 'تأشيرة عمرة', 'Visa Omra')}</option>
                          <option value="أخرى / Autre">{tr(lang, 'نوع آخر', 'Autre')}</option>
                        </select>
                      </Field>
                      <Field label={tr(lang, 'عدد المسافرين', 'Voyageurs')}>
                        <input
                          type="number"
                          min="1"
                          max="40"
                          className={inputClass}
                          value={travelersCount}
                          onChange={(e) => setTravelersCount(e.target.value)}
                        />
                      </Field>
                      <Field label={tr(lang, 'تاريخ السفر المتوقع', 'Date souhaitée')}>
                        <input
                          type="date"
                          min={todayIso()}
                          className={inputClass}
                          value={departureDate}
                          onChange={(e) => setDepartureDate(e.target.value)}
                        />
                      </Field>
                    </div>

                    <label className="inline-flex items-center gap-2.5 text-sm font-semibold text-[#1C080A] cursor-pointer">
                      <input
                        type="checkbox"
                        className="w-4 h-4 accent-[#630A13]"
                        checked={hasPassport}
                        onChange={(e) => setHasPassport(e.target.checked)}
                      />
                      <span>
                        {tr(
                          lang,
                          'أمتلك جواز سفر بيومتري ساري المفعول',
                          'Je dispose déjà d’un passeport biométrique valide'
                        )}
                      </span>
                    </label>
                  </div>
                )}

                {/* General Trips (Umrah, Hajj, International, Domestic) */}
                {['umrah', 'hajj', 'international', 'domestic', 'other'].includes(serviceType) && (
                  <div className="space-y-4 border-t border-[#EAE1D7] pt-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field label={tr(lang, 'المدينة / الولاية', 'Ville / Wilaya')}>
                        <input
                          className={inputClass}
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder={tr(lang, 'مثال: تيارت', 'Ex: Tiaret')}
                        />
                      </Field>
                      <Field label={tr(lang, 'الوجهة المطلوبة', 'Destination souhaitée')}>
                        <input
                          className={inputClass}
                          value={destination}
                          onChange={(e) => setDestination(e.target.value)}
                          placeholder={
                            serviceType === 'umrah' || serviceType === 'hajj'
                              ? tr(lang, 'مكة المكرمة والمدينة المنورة', 'La Mecque & Médine')
                              : serviceType === 'international'
                                ? tr(lang, 'مثال: إسطنبول، تركيا', 'Ex: Istanbul, Turquie')
                                : tr(lang, 'اكتب الوجهة التي تبحث عنها', 'Précisez la destination')
                          }
                        />
                      </Field>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <Field label={tr(lang, 'عدد المسافرين', 'Voyageurs')}>
                        <input
                          type="number"
                          min="1"
                          max="60"
                          className={inputClass}
                          value={travelersCount}
                          onChange={(e) => setTravelersCount(e.target.value)}
                        />
                      </Field>
                      <Field label={tr(lang, 'تاريخ السفر المفضل', 'Date souhaitée')}>
                        <input
                          type="date"
                          min={todayIso()}
                          className={inputClass}
                          value={departureDate}
                          onChange={(e) => setDepartureDate(e.target.value)}
                        />
                      </Field>
                      <Field label={tr(lang, 'نوع الغرفة المفضل', 'Chambre')}>
                        <select
                          className={inputClass}
                          value={roomPreference}
                          onChange={(e) => setRoomPreference(e.target.value)}
                        >
                          <option value="">{tr(lang, 'غير محدد بعد', 'À préciser')}</option>
                          {(() => {
                            const standardValues = [
                              'فردية / Single',
                              'ثنائية / Double',
                              'ثلاثية / Triple',
                              'رباعية / Quadruple',
                            ];
                            const offerRoomLabels = (initialOffer?.roomOptions || [])
                              .map((opt) => tr(lang, opt.nameAr, opt.nameFr || opt.nameAr).trim())
                              .filter(Boolean);
                            const uniqueCustom = Array.from(
                              new Set(
                                [
                                  ...offerRoomLabels,
                                  initialRoomPreference?.trim() || '',
                                  roomPreference.trim(),
                                ].filter((v) => v && !standardValues.includes(v))
                              )
                            );
                            return uniqueCustom.map((val) => (
                              <option key={val} value={val}>
                                {val}
                              </option>
                            ));
                          })()}
                          <option value="فردية / Single">{tr(lang, 'فردية', 'Single')}</option>
                          <option value="ثنائية / Double">{tr(lang, 'ثنائية', 'Double')}</option>
                          <option value="ثلاثية / Triple">{tr(lang, 'ثلاثية', 'Triple')}</option>
                          <option value="رباعية / Quadruple">{tr(lang, 'رباعية', 'Quadruple')}</option>
                        </select>
                      </Field>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EAE1D7]">
                  <Button type="button" variant="secondary" onClick={() => setStep(1)}>
                    <BackArrow className="w-4 h-4" strokeWidth={2} />
                    <span>{tr(lang, 'رجوع', 'Retour')}</span>
                  </Button>
                  <Button type="button" size="lg" onClick={goToReview}>
                    <span>{tr(lang, 'مراجعة الطلب', 'Vérifier la demande')}</span>
                    <ForwardArrow className="w-5 h-5" strokeWidth={2} />
                  </Button>
                </div>
              </motion.div>
            )}

            {/* =====================================
                STEP 3: SUMMARY & SUBMISSION
                ===================================== */}
            {step === 3 && (
              <motion.div key="step-3" {...stepMotion} className="space-y-6">
                <div className="bg-[#FAF6F1] border border-[#E5DACD] rounded-[1.5rem] p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E5DACD]">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#630A13] text-[#EAD5B0] flex items-center justify-center">
                        <SelectedIcon className="w-5 h-5" strokeWidth={1.75} />
                      </div>
                      <h4 className="font-display text-xl font-extrabold text-[#1C080A]">
                        {tr(lang, 'ملخص طلبك قبل الإرسال', 'Résumé de votre demande')}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="text-xs font-bold text-[#630A13] hover:underline cursor-pointer"
                    >
                      {tr(lang, 'تعديل', 'Modifier')}
                    </button>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5 text-sm">
                    {summaryItems.map((item, idx) => (
                      <div key={idx} className="space-y-0.5">
                        <dt className="text-xs font-semibold text-[#6C5356]">{item.label}</dt>
                        <dd
                          className={`font-bold text-[#1C080A] ${item.ltr ? 'font-mono' : ''}`}
                          dir={item.ltr ? 'ltr' : undefined}
                        >
                          {item.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <Field label={tr(lang, 'ملاحظات إضافية (اختياري)', 'Notes complémentaires (optionnel)')}>
                  <textarea
                    className={`${inputClass} min-h-[96px] resize-y`}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={tr(
                      lang,
                      'أي طلبات خاصة، أعمار الأطفال، مرونة في التواريخ...',
                      'Précisions utiles, âge des enfants, flexibilité sur les dates...'
                    )}
                  />
                </Field>

                <p className="text-xs text-[#5A4245] flex items-start gap-2.5 bg-[#FDF8EE] border border-[#E6D1AA] p-3.5 rounded-xl leading-relaxed">
                  <ShieldAlert className="w-4 h-4 text-[#8C111C] shrink-0 mt-0.5" strokeWidth={1.75} />
                  <span>
                    {tr(
                      lang,
                      'إرسال هذا الطلب لا يُعد حجزاً مؤكداً الأسعار والتوفر النهائي يُثبت بعد تواصل موظف الوكالة معك مباشرة',
                      'L’envoi de cette demande ne constitue pas une réservation définitive ; les tarifs et disponibilités sont confirmés par notre équipe'
                    )}
                  </span>
                </p>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EAE1D7]">
                  <Button type="button" variant="secondary" onClick={() => setStep(2)}>
                    <BackArrow className="w-4 h-4" strokeWidth={2} />
                    <span>{tr(lang, 'تعديل البيانات', 'Modifier')}</span>
                  </Button>
                  <Button
                    type="button"
                    size="lg"
                    onClick={() => void handleSubmit()}
                    disabled={submitting}
                  >
                    {submitting
                      ? tr(lang, 'جارٍ إرسال الطلب', 'Envoi en cours')
                      : tr(lang, 'تأكيد وإرسال الطلب', 'Confirmer et envoyer')}
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </Modal>
  );
}
