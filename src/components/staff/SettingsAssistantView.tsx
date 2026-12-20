import React, { useEffect, useState } from 'react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { Plus, Save, ShieldAlert, Sparkles, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { logActivity } from '../../lib/activity';
import { OFFICIAL_FACEBOOK_URL } from '../../lib/contact';
import { db, generateSafeId, handleFirestoreError, OperationType } from '../../lib/firebase';
import { tr } from '../../lib/i18n';
import { TRAVEL_MEDIA } from '../../lib/media';
import type { AgencySettings, AssistantFaq } from '../../types/models';
import { LuxuryBanner } from '../ui/MotionPrimitives';
import { Button, FeedbackBanner, Field, inputClass } from '../ui/Primitives';

const DAY_LABELS = [
  { id: 0, ar: 'الأحد', fr: 'Dim' },
  { id: 1, ar: 'الاثنين', fr: 'Lun' },
  { id: 2, ar: 'الثلاثاء', fr: 'Mar' },
  { id: 3, ar: 'الأربعاء', fr: 'Mer' },
  { id: 4, ar: 'الخميس', fr: 'Jeu' },
  { id: 5, ar: 'الجمعة', fr: 'Ven' },
  { id: 6, ar: 'السبت', fr: 'Sam' },
];

export function SettingsAssistantView({
  agencySettings,
  faqs,
}: {
  agencySettings: AgencySettings | null;
  faqs: AssistantFaq[];
}) {
  const { lang, profile, isAdmin } = useAuth();
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const [agencyName, setAgencyName] = useState('THORIYA VOYAGES');
  const [city, setCity] = useState('Tiaret');
  const [addressAr, setAddressAr] = useState('تيارت، الجزائر');
  const [addressFr, setAddressFr] = useState('Tiaret, Algérie');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [facebookUrl, setFacebookUrl] = useState(OFFICIAL_FACEBOOK_URL);
  const [email, setEmail] = useState('');
  const [workingHoursAr, setWorkingHoursAr] = useState('السبت - الخميس: 09:00 إلى 17:30');
  const [workingHoursFr, setWorkingHoursFr] = useState('Samedi - Jeudi : 09h00 à 17h30');
  const [openTime, setOpenTime] = useState('09:00');
  const [closeTime, setCloseTime] = useState('17:30');
  const [workingDays, setWorkingDays] = useState<number[]>([0, 1, 2, 3, 4, 6]);

  const [ccpAccount, setCcpAccount] = useState('');
  const [ccpKey, setCcpKey] = useState('');
  const [ccpHolder, setCcpHolder] = useState('');
  const [ccpEnabled, setCcpEnabled] = useState(true);
  const [baridimobRip, setBaridimobRip] = useState('');
  const [baridimobEnabled, setBaridimobEnabled] = useState(true);

  const [assistantEnabled, setAssistantEnabled] = useState(true);
  const [assistantWelcomeAr, setAssistantWelcomeAr] = useState('');
  const [assistantWelcomeFr, setAssistantWelcomeFr] = useState('');
  const [assistantInfoAr, setAssistantInfoAr] = useState('');
  const [assistantInfoFr, setAssistantInfoFr] = useState('');
  const [reviewsEnabled, setReviewsEnabled] = useState(true);

  // FAQ form
  const [qAr, setQAr] = useState('');
  const [qFr, setQFr] = useState('');
  const [aAr, setAAr] = useState('');
  const [aFr, setAFr] = useState('');
  const [savingFaq, setSavingFaq] = useState(false);

  useEffect(() => {
    if (!agencySettings) return;
    setAgencyName(agencySettings.agencyName || 'THORIYA VOYAGES');
    setCity(agencySettings.city || 'Tiaret');
    setAddressAr(agencySettings.addressAr || '');
    setAddressFr(agencySettings.addressFr || '');
    setPhone(agencySettings.phone || '');
    setWhatsapp(agencySettings.whatsapp || '');
    setFacebookUrl(agencySettings.facebookUrl || OFFICIAL_FACEBOOK_URL);
    setEmail(agencySettings.email || '');
    setWorkingHoursAr(agencySettings.workingHoursAr || 'السبت - الخميس: 09:00 إلى 17:30');
    setWorkingHoursFr(agencySettings.workingHoursFr || 'Samedi - Jeudi : 09h00 à 17h30');
    setOpenTime(agencySettings.openTime || '09:00');
    setCloseTime(agencySettings.closeTime || '17:30');
    if (agencySettings.workingDays && agencySettings.workingDays.length > 0) {
      setWorkingDays(agencySettings.workingDays);
    }
    setCcpAccount(agencySettings.ccpAccount || '');
    setCcpKey(agencySettings.ccpKey || '');
    setCcpHolder(agencySettings.ccpHolder || '');
    setCcpEnabled(agencySettings.ccpEnabled !== false);
    setBaridimobRip(agencySettings.baridimobRip || '');
    setBaridimobEnabled(agencySettings.baridimobEnabled !== false);
    setAssistantEnabled(agencySettings.assistantEnabled !== false);
    setAssistantWelcomeAr(agencySettings.assistantWelcomeAr || '');
    setAssistantWelcomeFr(agencySettings.assistantWelcomeFr || '');
    setAssistantInfoAr(agencySettings.assistantInfoAr || '');
    setAssistantInfoFr(agencySettings.assistantInfoFr || '');
    setReviewsEnabled(agencySettings.reviewsEnabled !== false);
  }, [agencySettings]);

  if (!isAdmin) {
    return (
      <div className="tv-card rounded-3xl p-10 text-center space-y-4">
        <ShieldAlert className="w-10 h-10 text-[#8C111C] mx-auto" />
        <h3 className="font-display text-2xl font-bold text-[#1C080A]">
          {tr(lang, 'إعدادات خاصة بالمدير العام فقط', 'Accès réservé à l’administrateur')}
        </h3>
        <p className="text-sm text-[#6C5356]">
          {tr(
            lang,
            'حسابات الموظفين لا تملك صلاحية تعديل إعدادات الوكالة أو حسابات الدفع أو إعدادات المساعد الذكي.',
            'Les comptes employés ne peuvent pas modifier les paramètres sensibles de l’agence.'
          )}
        </p>
      </div>
    );
  }

  const toggleDay = (dayId: number) => {
    setWorkingDays((prev) =>
      prev.includes(dayId) ? prev.filter((d) => d !== dayId) : [...prev, dayId]
    );
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setFeedback(null);
    try {
      await setDoc(
        doc(db, 'settings', 'agency'),
        {
          agencyName: agencyName.trim().slice(0, 120) || 'THORIYA VOYAGES',
          city: city.trim().slice(0, 80),
          addressAr: addressAr.trim().slice(0, 250),
          addressFr: addressFr.trim().slice(0, 250),
          phone: phone.trim().slice(0, 40),
          whatsapp: whatsapp.trim().slice(0, 40),
          facebookUrl: facebookUrl.trim().slice(0, 300),
          email: email.trim().slice(0, 160),
          workingHoursAr: workingHoursAr.trim().slice(0, 250),
          workingHoursFr: workingHoursFr.trim().slice(0, 250),
          openTime,
          closeTime,
          workingDays,
          ccpAccount: ccpAccount.trim().slice(0, 60),
          ccpKey: ccpKey.trim().slice(0, 10),
          ccpHolder: ccpHolder.trim().slice(0, 120),
          ccpEnabled,
          baridimobRip: baridimobRip.trim().slice(0, 60),
          baridimobEnabled,
          assistantEnabled,
          assistantWelcomeAr: assistantWelcomeAr.trim().slice(0, 500),
          assistantWelcomeFr: assistantWelcomeFr.trim().slice(0, 500),
          assistantInfoAr: assistantInfoAr.trim().slice(0, 2000),
          assistantInfoFr: assistantInfoFr.trim().slice(0, 2000),
          reviewsEnabled,
          updatedBy: profile.uid,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await logActivity(
        profile,
        'update_settings',
        'settings',
        'agency',
        'تم تحديث إعدادات الوكالة والمساعد الذكي',
        'Paramètres de l’agence et de l’assistant mis à jour'
      );
      setFeedback({
        type: 'success',
        msg: tr(lang, 'تم حفظ جميع إعدادات الوكالة والمساعد الذكي بنجاح.', 'Paramètres enregistrés avec succès.'),
      });
    } catch (err) {
      setFeedback({ type: 'error', msg: err instanceof Error ? err.message : String(err) });
      handleFirestoreError(err, OperationType.WRITE, 'settings/agency');
    } finally {
      setSaving(false);
    }
  };

  const handleAddFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !qAr.trim() || !aAr.trim()) return;
    setSavingFaq(true);
    try {
      const id = generateSafeId('faq');
      await setDoc(doc(db, 'assistantFaqs', id), {
        id,
        questionAr: qAr.trim().slice(0, 300),
        questionFr: qFr.trim().slice(0, 300),
        answerAr: aAr.trim().slice(0, 1500),
        answerFr: aFr.trim().slice(0, 1500),
        sortOrder: faqs.length + 1,
        active: true,
        createdBy: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setQAr('');
      setQFr('');
      setAAr('');
      setAFr('');
      setFeedback({ type: 'success', msg: tr(lang, 'تمت إضافة السؤال الشائع للمساعد.', 'FAQ ajoutée.') });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'assistantFaqs');
    } finally {
      setSavingFaq(false);
    }
  };

  return (
    <div className="space-y-8">
      <LuxuryBanner
        image={TRAVEL_MEDIA.istanbulSunset}
        kicker={tr(lang, 'إدارة المنصة بالكامل', 'Administration')}
        title={tr(lang, 'إعدادات الوكالة والمساعد الذكي', 'Paramètres & Assistant IA')}
        subtitle={tr(
          lang,
          'تحكم في رقم واتساب، فيسبوك، أوقات العمل، حسابات CCP/BaridiMob، وإعدادات مساعد ثريا الذكي دون تعديل الكود.',
          'Configurez WhatsApp, Facebook, horaires, paiements et assistant IA sans toucher au code.'
        )}
      />

      {feedback && (
        <FeedbackBanner type={feedback.type} message={feedback.msg} onClose={() => setFeedback(null)} />
      )}

      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* General Contact & Social */}
        <div className="tv-card rounded-3xl p-6 sm:p-8 space-y-5">
          <h3 className="font-display text-2xl font-bold text-[#1C080A]">
            {tr(lang, 'الهوية وقنوات التواصل الرسمية', 'Identité & Contact')}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Field label={tr(lang, 'اسم الوكالة', 'Nom de l’agence')}>
              <input className={inputClass} value={agencyName} onChange={(e) => setAgencyName(e.target.value)} />
            </Field>
            <Field label={tr(lang, 'رقم الهاتف الرسمي', 'Téléphone')}>
              <input className={inputClass} dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0550..." />
            </Field>
            <Field label={tr(lang, 'رقم واتساب الرسمي', 'WhatsApp officiel')}>
              <input className={inputClass} dir="ltr" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="+213550..." />
            </Field>
            <Field label={tr(lang, 'رابط صفحة فيسبوك', 'Page Facebook')}>
              <input className={inputClass} dir="ltr" value={facebookUrl} onChange={(e) => setFacebookUrl(e.target.value)} />
            </Field>
            <Field label={tr(lang, 'البريد الإلكتروني الرسمي', 'Email officiel')}>
              <input className={inputClass} dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label={tr(lang, 'المدينة', 'Ville')}>
              <input className={inputClass} value={city} onChange={(e) => setCity(e.target.value)} />
            </Field>
            <Field label={tr(lang, 'العنوان بالعربية', 'Adresse (AR)')}>
              <input className={inputClass} value={addressAr} onChange={(e) => setAddressAr(e.target.value)} />
            </Field>
            <Field label={tr(lang, 'العنوان بالفرنسية', 'Adresse (FR)')}>
              <input className={inputClass} value={addressFr} onChange={(e) => setAddressFr(e.target.value)} />
            </Field>
          </div>
        </div>

        {/* Working Hours */}
        <div className="tv-card rounded-3xl p-6 sm:p-8 space-y-5">
          <h3 className="font-display text-2xl font-bold text-[#1C080A]">
            {tr(lang, 'أوقات العمل (تؤثر على رسالة المساعد الذكي)', 'Horaires d’ouverture')}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Field label={tr(lang, 'بداية الدوام', 'Ouverture')}>
              <input type="time" className={inputClass} value={openTime} onChange={(e) => setOpenTime(e.target.value)} />
            </Field>
            <Field label={tr(lang, 'نهاية الدوام', 'Fermeture')}>
              <input type="time" className={inputClass} value={closeTime} onChange={(e) => setCloseTime(e.target.value)} />
            </Field>
            <Field label={tr(lang, 'النص المعروض (AR)', 'Texte horaires (AR)')}>
              <input className={inputClass} value={workingHoursAr} onChange={(e) => setWorkingHoursAr(e.target.value)} />
            </Field>
            <Field label={tr(lang, 'النص المعروض (FR)', 'Texte horaires (FR)')}>
              <input className={inputClass} value={workingHoursFr} onChange={(e) => setWorkingHoursFr(e.target.value)} />
            </Field>
          </div>
          <div className="flex flex-wrap gap-2">
            {DAY_LABELS.map((d) => {
              const active = workingDays.includes(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => toggleDay(d.id)}
                  className={`px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer ${
                    active ? 'bg-[#630A13] text-white' : 'bg-[#F6F0E8] text-[#482E31]'
                  }`}
                >
                  {tr(lang, d.ar, d.fr)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Payments */}
        <div className="tv-card rounded-3xl p-6 sm:p-8 space-y-5">
          <h3 className="font-display text-2xl font-bold text-[#1C080A]">
            {tr(lang, 'وسائل الدفع (CCP و BaridiMob)', 'Moyens de paiement')}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Field label="CCP">
              <input className={inputClass} dir="ltr" value={ccpAccount} onChange={(e) => setCcpAccount(e.target.value)} />
            </Field>
            <Field label="Clé">
              <input className={inputClass} dir="ltr" value={ccpKey} onChange={(e) => setCcpKey(e.target.value)} />
            </Field>
            <Field label={tr(lang, 'صاحب الحساب', 'Titulaire')}>
              <input className={inputClass} value={ccpHolder} onChange={(e) => setCcpHolder(e.target.value)} />
            </Field>
            <Field label="BaridiMob RIP">
              <input className={inputClass} dir="ltr" value={baridimobRip} onChange={(e) => setBaridimobRip(e.target.value)} />
            </Field>
          </div>
          <div className="flex flex-wrap gap-6 text-sm font-semibold">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={ccpEnabled} onChange={(e) => setCcpEnabled(e.target.checked)} />
              {tr(lang, 'تفعيل الدفع عبر CCP', 'Activer CCP')}
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={baridimobEnabled} onChange={(e) => setBaridimobEnabled(e.target.checked)} />
              {tr(lang, 'تفعيل الدفع عبر BaridiMob', 'Activer BaridiMob')}
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={reviewsEnabled} onChange={(e) => setReviewsEnabled(e.target.checked)} />
              {tr(lang, 'إظهار قسم تجارب وتقييمات المسافرين', 'Afficher la section expériences & avis')}
            </label>
          </div>
        </div>

        {/* AI Assistant Settings */}
        <div className="tv-card rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-6 h-6 text-[#9A712C]" />
              <h3 className="font-display text-2xl font-bold text-[#1C080A]">
                {tr(lang, 'إعدادات مساعد ثريا الذكي', 'Paramètres de l’assistant IA')}
              </h3>
            </div>
            <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer">
              <input type="checkbox" checked={assistantEnabled} onChange={(e) => setAssistantEnabled(e.target.checked)} />
              {tr(lang, 'تفعيل المساعد في الموقع', 'Activer l’assistant')}
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={tr(lang, 'رسالة الترحيب (AR)', 'Message d’accueil (AR)')}>
              <textarea className={`${inputClass} min-h-[80px]`} value={assistantWelcomeAr} onChange={(e) => setAssistantWelcomeAr(e.target.value)} />
            </Field>
            <Field label={tr(lang, 'رسالة الترحيب (FR)', 'Message d’accueil (FR)')}>
              <textarea className={`${inputClass} min-h-[80px]`} value={assistantWelcomeFr} onChange={(e) => setAssistantWelcomeFr(e.target.value)} />
            </Field>
            <Field label={tr(lang, 'معلومات رسمية إضافية يعتمد عليها المساعد (AR)', 'Infos officielles pour l’IA (AR)')}>
              <textarea className={`${inputClass} min-h-[95px]`} value={assistantInfoAr} onChange={(e) => setAssistantInfoAr(e.target.value)} />
            </Field>
            <Field label={tr(lang, 'معلومات رسمية إضافية (FR)', 'Infos officielles pour l’IA (FR)')}>
              <textarea className={`${inputClass} min-h-[95px]`} value={assistantInfoFr} onChange={(e) => setAssistantInfoFr(e.target.value)} />
            </Field>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" size="lg" disabled={saving}>
              <Save className="w-4 h-4" />
              <span>{saving ? tr(lang, 'جارٍ الحفظ...', 'Enregistrement...') : tr(lang, 'حفظ جميع الإعدادات', 'Enregistrer les paramètres')}</span>
            </Button>
          </div>
        </div>
      </form>

      {/* Assistant FAQs CRUD */}
      <div className="tv-card rounded-3xl p-6 sm:p-8 space-y-6">
        <h3 className="font-display text-2xl font-bold text-[#1C080A]">
          {tr(lang, 'الأسئلة الشائعة الرسمية للمساعد الذكي', 'Questions fréquentes (FAQ)')}
        </h3>

        <form onSubmit={handleAddFaq} className="bg-[#F9F5F0] rounded-2xl p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={tr(lang, 'السؤال بالعربية', 'Question (AR)')} required>
              <input className={inputClass} value={qAr} onChange={(e) => setQAr(e.target.value)} required />
            </Field>
            <Field label={tr(lang, 'السؤال بالفرنسية (اختياري)', 'Question (FR)')}>
              <input className={inputClass} value={qFr} onChange={(e) => setQFr(e.target.value)} />
            </Field>
            <Field label={tr(lang, 'الإجابة الرسمية (AR)', 'Réponse (AR)')} required>
              <textarea className={`${inputClass} min-h-[75px]`} value={aAr} onChange={(e) => setAAr(e.target.value)} required />
            </Field>
            <Field label={tr(lang, 'الإجابة الرسمية (FR)', 'Réponse (FR)')}>
              <textarea className={`${inputClass} min-h-[75px]`} value={aFr} onChange={(e) => setAFr(e.target.value)} />
            </Field>
          </div>
          <Button type="submit" size="sm" disabled={savingFaq}>
            <Plus className="w-4 h-4" />
            <span>{tr(lang, 'إضافة سؤال وإجابة', 'Ajouter FAQ')}</span>
          </Button>
        </form>

        <div className="space-y-3">
          {faqs.map((f) => (
            <div key={f.id} className="border border-[#E5DACD] rounded-2xl p-4 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="font-bold text-[#1C080A]">{f.questionAr}</p>
                <p className="text-sm text-[#6C5356]">{f.answerAr}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void updateDoc(doc(db, 'assistantFaqs', f.id), { active: !f.active, updatedAt: serverTimestamp() })}
                  className="text-xs px-3 py-1 rounded-lg bg-[#F6F0E8] font-semibold cursor-pointer"
                >
                  {f.active ? tr(lang, 'مفعل', 'Actif') : tr(lang, 'معطل', 'Inactif')}
                </button>
                <button
                  type="button"
                  onClick={() => void deleteDoc(doc(db, 'assistantFaqs', f.id))}
                  className="p-1.5 rounded-lg text-[#8C111C] hover:bg-[#FDF2F2] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
