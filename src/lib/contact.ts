import type { AgencySettings, Language, ServiceRequest } from '../types/models';
import { REQUEST_SERVICE_LABELS } from './i18n';

export const OFFICIAL_FACEBOOK_URL =
  'https://www.facebook.com/profile.php?id=61570589737103';

export function normalizeWhatsAppNumber(raw?: string): string {
  if (!raw) return '';
  let digits = raw.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  if (digits.startsWith('00')) digits = digits.slice(2);
  // Convert Algerian local 05/06/07xxxxxxxx to international 213...
  if (/^0[567]\d{8}$/.test(digits)) {
    digits = '213' + digits.slice(1);
  }
  return digits.replace(/[^\d]/g, '');
}

export function buildWhatsAppUrl(phoneRaw: string | undefined, message: string): string {
  const digits = normalizeWhatsAppNumber(phoneRaw);
  const encoded = encodeURIComponent(message);
  if (digits) {
    return `https://wa.me/${digits}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

export function isSafeExternalUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isAgencyCurrentlyOpen(settings?: AgencySettings | null): boolean {
  try {
    const now = new Date();
    // Format current day & time in Algeria timezone (Africa/Algiers)
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Algiers',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);

    const dayMap: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };

    const wd = parts.find((p) => p.type === 'weekday')?.value || 'Sun';
    const hh = Number(parts.find((p) => p.type === 'hour')?.value || 0);
    const mm = Number(parts.find((p) => p.type === 'minute')?.value || 0);
    const dayNum = dayMap[wd] ?? 0;

    const workingDays =
      settings?.workingDays && settings.workingDays.length > 0
        ? settings.workingDays
        : [0, 1, 2, 3, 4, 6]; // Sun–Thu + Sat default for Algeria

    if (!workingDays.includes(dayNum)) return false;

    const openStr = settings?.openTime || '09:00';
    const closeStr = settings?.closeTime || '17:30';
    const [oh, om] = openStr.split(':').map(Number);
    const [ch, cm] = closeStr.split(':').map(Number);

    const currentMins = hh * 60 + mm;
    const openMins = (oh || 9) * 60 + (om || 0);
    const closeMins = (ch || 17) * 60 + (cm || 30);

    return currentMins >= openMins && currentMins <= closeMins;
  } catch {
    return true;
  }
}

export function buildRequestWhatsAppMessage(
  req: Partial<ServiceRequest>,
  lang: Language
): string {
  const serviceLabel =
    (req.serviceType && REQUEST_SERVICE_LABELS[req.serviceType]?.[lang]) ||
    req.serviceType ||
    (lang === 'ar' ? 'طلب خدمة' : 'Demande de service');

  const lines: string[] = [];
  if (lang === 'ar') {
    lines.push(`مرحباً وكالة THORIYA VOYAGES`);
    lines.push(`أود متابعة طلبي الجديد:`);
    if (req.requestRef) lines.push(`• الرقم المرجعي: ${req.requestRef}`);
    lines.push(`• نوع الخدمة: ${serviceLabel}`);
    if (req.fullName) lines.push(`• الاسم الكامل: ${req.fullName}`);
    if (req.phone) lines.push(`• رقم الهاتف: ${req.phone}`);
    if (req.offerTitle) lines.push(`• العرض المطلوب: ${req.offerTitle}`);
    if (req.city) lines.push(`• المدينة: ${req.city}`);
    if (req.country) lines.push(`• البلد: ${req.country}`);
    if (req.serviceType === 'flights') {
      if (req.departureCity) lines.push(`• مدينة/مطار الانطلاق: ${req.departureCity}`);
      if (req.destination) lines.push(`• الوجهة: ${req.destination}`);
      lines.push(
        `• نوع التذكرة: ${req.tripDirection === 'one_way' ? 'ذهاب فقط' : 'ذهاب وعودة'}`
      );
      if (req.departureDate) lines.push(`• تاريخ الذهاب: ${req.departureDate}`);
      if (req.tripDirection === 'round_trip' && req.returnDate)
        lines.push(`• تاريخ العودة: ${req.returnDate}`);
      lines.push(
        `• شركة الطيران: ${
          req.letAgencyChooseAirline
            ? 'أترك الاختيار للوكالة'
            : req.preferredAirline || 'غير محددة'
        }`
      );
      lines.push(
        `• المسافرون: بالغين ${req.adults ?? 1} | أطفال ${req.children ?? 0} | رضع ${req.infants ?? 0}`
      );
      lines.push(
        `• الدرجة: ${
          req.cabinClass === 'business'
            ? 'الأعمال'
            : req.cabinClass === 'agency_choice'
              ? 'اقتراح الوكالة'
              : 'الاقتصادية'
        }`
      );
      if (req.budgetAmount) lines.push(`• الميزانية التقريبية: ${req.budgetAmount}`);
    }
    if (req.serviceType === 'hotels') {
      if (req.hotelArea) lines.push(`• المدينة/المنطقة: ${req.hotelArea}`);
      if (req.checkInDate) lines.push(`• الوصول: ${req.checkInDate}`);
      if (req.checkOutDate) lines.push(`• المغادرة: ${req.checkOutDate}`);
      if (req.roomsCount) lines.push(`• عدد الغرف: ${req.roomsCount}`);
      if (req.guestsCount) lines.push(`• عدد الأشخاص: ${req.guestsCount}`);
      if (req.hotelTier) lines.push(`• مستوى الفندق: ${req.hotelTier}`);
      lines.push(
        `• الفندق: ${
          req.letAgencyChooseHotel
            ? 'أريد من الوكالة اقتراح الفندق'
            : req.specificHotelName || 'غير محدد'
        }`
      );
      if (req.budgetAmount) {
        lines.push(
          `• الميزانية: ${req.budgetAmount} (${
            req.budgetScope === 'per_night' ? 'لليلة' : 'للإقامة كاملة'
          })`
        );
      }
    }
    if (req.serviceType === 'visas') {
      if (req.nationality) lines.push(`• الجنسية: ${req.nationality}`);
      if (req.destination) lines.push(`• البلد المقصود: ${req.destination}`);
      if (req.visaType) lines.push(`• نوع التأشيرة: ${req.visaType}`);
      if (req.travelersCount) lines.push(`• عدد المسافرين: ${req.travelersCount}`);
      if (req.departureDate) lines.push(`• تاريخ السفر المتوقع: ${req.departureDate}`);
      lines.push(`• جواز سفر ساري: ${req.hasPassport ? 'نعم' : 'لا / قيد الاستخراج'}`);
    }
    if (['umrah', 'hajj', 'international', 'domestic'].includes(req.serviceType || '')) {
      if (req.travelersCount) lines.push(`• عدد المسافرين: ${req.travelersCount}`);
      if (req.departureDate) lines.push(`• التاريخ المفضل: ${req.departureDate}`);
      if (req.roomPreference) lines.push(`• نوع الغرفة المفضل: ${req.roomPreference}`);
    }
    if (req.assistantSummary) lines.push(`• ملخص المحادثة: ${req.assistantSummary}`);
    if (req.notes) lines.push(`• ملاحظات إضافية: ${req.notes}`);
  } else {
    lines.push(`Bonjour THORIYA VOYAGES,`);
    lines.push(`Je souhaite suivre ma nouvelle demande :`);
    if (req.requestRef) lines.push(`• Référence : ${req.requestRef}`);
    lines.push(`• Service : ${serviceLabel}`);
    if (req.fullName) lines.push(`• Nom complet : ${req.fullName}`);
    if (req.phone) lines.push(`• Téléphone : ${req.phone}`);
    if (req.offerTitle) lines.push(`• Offre : ${req.offerTitle}`);
    if (req.city) lines.push(`• Ville : ${req.city}`);
    if (req.country) lines.push(`• Pays : ${req.country}`);
    if (req.destination) lines.push(`• Destination : ${req.destination}`);
    if (req.departureDate) lines.push(`• Date souhaitée : ${req.departureDate}`);
    if (req.returnDate) lines.push(`• Date retour : ${req.returnDate}`);
    if (req.travelersCount) lines.push(`• Voyageurs : ${req.travelersCount}`);
    if (req.budgetAmount) lines.push(`• Budget : ${req.budgetAmount}`);
    if (req.assistantSummary) lines.push(`• Résumé : ${req.assistantSummary}`);
    if (req.notes) lines.push(`• Notes : ${req.notes}`);
  }

  return lines.join('\n');
}

export function buildReviewUrl(tokenId: string): string {
  if (typeof window === 'undefined') return `?review=${encodeURIComponent(tokenId)}`;
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('review', tokenId);
  return url.toString();
}

export function buildPortalInviteUrl(tokenId: string): string {
  if (typeof window === 'undefined') return `?portal=${encodeURIComponent(tokenId)}`;
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('portal', tokenId);
  return url.toString();
}

export function buildOfferUrl(offerId: string): string {
  if (typeof window === 'undefined') return `?offer=${encodeURIComponent(offerId)}`;
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('offer', offerId);
  return url.toString();
}
