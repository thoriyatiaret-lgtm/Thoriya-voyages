import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  Clock,
  MessageCircle,
  Send,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import { db, generateSafeId } from '../lib/firebase';
import { buildWhatsAppUrl, isAgencyCurrentlyOpen } from '../lib/contact';
import { REQUEST_SERVICE_LABELS, tr } from '../lib/i18n';
import type {
  AgencySettings,
  AssistantFaq,
  Language,
  ServiceCategory,
  ServiceRequestType,
  TravelOffer,
} from '../types/models';
import { LUXE_EASE } from './ui/MotionPrimitives';
import { BrandLogo, inputClass } from './ui/Primitives';

interface ChatMsg {
  role: 'user' | 'assistant';
  text: string;
}

export function ThoriyaAssistant({
  lang,
  agencySettings,
  offers,
  categories,
  faqs,
  onOpenRequest,
}: {
  lang: Language;
  agencySettings: AgencySettings | null;
  offers: TravelOffer[];
  categories: ServiceCategory[];
  faqs: AssistantFaq[];
  onOpenRequest: (service: ServiceRequestType) => void;
}) {
  const enabled = agencySettings?.assistantEnabled !== false;
  const isOpenNow = useMemo(() => isAgencyCurrentlyOpen(agencySettings), [agencySettings]);

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Off-hours / follow-up lead form
  const [showLeadForm, setShowLeadForm] = useState(false);
  const [leadName, setLeadName] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadService, setLeadService] = useState<ServiceRequestType>('umrah');
  const [leadSaving, setLeadSaving] = useState(false);
  const [leadSavedRef, setLeadSavedRef] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open || messages.length > 0) return;
    const customWelcome = tr(
      lang,
      agencySettings?.assistantWelcomeAr || '',
      agencySettings?.assistantWelcomeFr || ''
    );
    const defaultWelcome = isOpenNow
      ? tr(
          lang,
          'مرحباً بك في ثريا للأسفار! أنا مساعد ثريا الذكي. أسعد بمساعدتك بالعربية أو الدارجة الجزائرية أو الفرنسية حول العمرة، إسطنبول، الطيران، الفنادق أو التأشيرات.',
          'Bienvenue chez THORIYA VOYAGES ! Je suis l’assistant intelligent. Je peux vous répondre en arabe, darja ou français sur l’Omra, Istanbul, les vols, hôtels et visas.'
        )
      : tr(
          lang,
          'مرحباً بك في ثريا للأسفار! الوكالة مغلقة حالياً خارج أوقات العمل، لكنني متاح طوال اليوم للإجابة عن استفساراتك ومساعدتك في اختيار الخدمة وتجهيز طلبك ليتواصل معك الفريق في أقرب وقت.',
          'Bienvenue chez THORIYA VOYAGES ! L’agence est actuellement fermée, mais je suis disponible 24h/24 pour vous renseigner et préparer votre demande pour notre équipe.'
        );
    setMessages([{ role: 'assistant', text: customWelcome || defaultWelcome }]);
  }, [open, messages.length, lang, agencySettings, isOpenNow]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, showLeadForm]);

  if (!enabled) return null;

  const quickPrompts =
    lang === 'ar'
      ? [
          'ما هي عروض العمرة المتاحة حالياً؟',
          'كيف أطلب تذكرة طيران؟',
          'كيف تعمل خدمة حجز الفنادق؟',
          'ما هي شروط وطلب التأشيرات؟',
          'أوقات عمل الوكالة وطريقة التواصل',
        ]
      : [
          'Quelles sont les offres Omra disponibles ?',
          'Comment demander un billet d’avion ?',
          'Comment fonctionne la demande d’hôtel ?',
          'Comment préparer un dossier visa ?',
          'Horaires et contact de l’agence',
        ];

  const sendMessage = async (textOverride?: string) => {
    const clean = (textOverride ?? input).trim();
    if (!clean || loading) return;
    setErrorMsg(null);
    const nextHistory = [...messages, { role: 'user' as const, text: clean }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const response = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          history: messages.slice(-8),
          context: {
            agencyName: agencySettings?.agencyName || 'THORIYA VOYAGES',
            city: agencySettings?.city || 'Tiaret',
            addressAr: agencySettings?.addressAr || '',
            addressFr: agencySettings?.addressFr || '',
            phone: agencySettings?.phone || '',
            whatsapp: agencySettings?.whatsapp || '',
            facebookUrl: agencySettings?.facebookUrl || '',
            workingHoursAr: agencySettings?.workingHoursAr || '',
            workingHoursFr: agencySettings?.workingHoursFr || '',
            isOpen: isOpenNow,
            ccpEnabled: agencySettings?.ccpEnabled !== false,
            baridimobEnabled: agencySettings?.baridimobEnabled !== false,
            assistantInfoAr: agencySettings?.assistantInfoAr || '',
            assistantInfoFr: agencySettings?.assistantInfoFr || '',
            categories: categories.map((c) => ({
              nameAr: c.nameAr,
              nameFr: c.nameFr,
              descriptionAr: c.descriptionAr || '',
            })),
            offers: offers.slice(0, 20).map((o) => ({
              titleAr: o.titleAr,
              titleFr: o.titleFr,
              destinationAr: o.destinationAr,
              destinationFr: o.destinationFr,
              departureDate: o.departureDate,
              returnDate: o.returnDate,
              priceDzd: o.priceDzd,
              availableSeats: o.availableSeats,
              inclusionsAr: o.inclusionsAr || [],
              requiredDocsAr: o.requiredDocsAr || '',
            })),
            faqs: faqs.map((f) => ({
              questionAr: f.questionAr,
              questionFr: f.questionFr,
              answerAr: f.answerAr,
              answerFr: f.answerFr,
            })),
          },
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.reply) {
        if (data?.error === 'GEMINI_KEY_MISSING') {
          setErrorMsg(
            tr(
              lang,
              'خدمة المساعد الذكي قيد التفعيل حالياً. يمكنك التواصل معنا مباشرة عبر واتساب أو نموذج الطلب.',
              'L’assistant est en cours d’activation. Vous pouvez nous joindre via WhatsApp ou le formulaire.'
            )
          );
        } else {
          setErrorMsg(
            tr(
              lang,
              'تعذر الوصول إلى المساعد الآن. يرجى المحاولة بعد قليل أو استخدام واتساب.',
              'Impossible de joindre l’assistant pour le moment. Essayez plus tard ou passez par WhatsApp.'
            )
          );
        }
        return;
      }

      setMessages((prev) => [...prev, { role: 'assistant', text: data.reply }]);
    } catch {
      setErrorMsg(
        tr(
          lang,
          'انقطع الاتصال بالمساعد مؤقتاً. يمكنك مراسلتنا مباشرة عبر واتساب.',
          'Connexion temporairement interrompue. Écrivez-nous directement sur WhatsApp.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const conversationSummary = messages
    .slice(-8)
    .map((m) => `${m.role === 'user' ? (lang === 'ar' ? 'الزبون' : 'Client') : 'ثريا'}: ${m.text}`)
    .join('\n')
    .slice(0, 1800);

  const handleSaveLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadName.trim() || leadPhone.replace(/[^\d+]/g, '').length < 8) return;
    setLeadSaving(true);
    const id = generateSafeId('req');
    const ref = `TH-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    try {
      await setDoc(doc(db, 'serviceRequests', id), {
        id,
        requestRef: ref,
        serviceType: leadService,
        fullName: leadName.trim().slice(0, 140),
        phone: leadPhone.trim().slice(0, 40),
        assistantSummary: conversationSummary || 'طلب متابعة من المساعد الذكي',
        source: 'assistant_widget',
        status: 'new',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setLeadSavedRef(ref);
      setLeadName('');
      setLeadPhone('');
    } catch (err) {
      console.error('Assistant lead save error:', err);
      setErrorMsg(
        tr(lang, 'تعذر حفظ بيانات المتابعة. استخدم زر واتساب مباشرة.', 'Erreur d’enregistrement. Utilisez WhatsApp.')
      );
    } finally {
      setLeadSaving(false);
    }
  };

  const whatsappSummaryUrl = buildWhatsAppUrl(
    agencySettings?.whatsapp || agencySettings?.phone,
    `${tr(lang, 'مرحباً وكالة THORIYA VOYAGES، هذا ملخص محادثتي مع مساعد ثريا الذكي:', 'Bonjour THORIYA VOYAGES, voici le résumé de mon échange avec l’assistant :')}\n\n${conversationSummary}`
  );

  return (
    <>
      {/* Floating Assistant Trigger — stacked cleanly above WhatsApp button */}
      <div className="fixed bottom-24 end-4 sm:end-6 z-40">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={tr(lang, 'فتح مساعد ثريا الذكي', 'Ouvrir l’assistant THORIYA')}
          className="group relative flex items-center gap-2.5 h-14 px-4 sm:px-5 rounded-full bg-gradient-to-l from-[#630A13] to-[#4A070D] text-[#FAF5EE] border border-[#D8BE90]/45 shadow-2xl hover:scale-[1.03] active:scale-[0.98] transition-all cursor-pointer"
        >
          <Sparkles className="w-5 h-5 text-[#D8BE90]" />
          <span className="hidden sm:inline text-[14.5px] font-semibold whitespace-nowrap">
            {tr(lang, 'مساعد ثريا الذكي', 'Assistant THORIYA')}
          </span>
          <span
            className={`absolute -top-0.5 -end-0.5 w-3.5 h-3.5 rounded-full border-2 border-[#4A070D] ${
              isOpenNow ? 'bg-[#2BB673]' : 'bg-[#D8BE90]'
            }`}
          />
        </button>
      </div>

      {/* Chat Panel */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.96 }}
            transition={{ duration: 0.26, ease: LUXE_EASE }}
            className="fixed bottom-4 inset-x-3 sm:inset-x-auto sm:end-6 sm:bottom-24 z-50 sm:w-[410px] max-h-[82vh] h-[610px] bg-white border border-[#E5DACD] rounded-[1.75rem] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-4 bg-gradient-to-l from-[#4A070D] to-[#2A0407] text-[#FAF5EE] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <BrandLogo className="w-10 h-10" rounded="rounded-xl" />
                <div className="min-w-0">
                  <p className="font-display text-lg font-bold leading-tight truncate">
                    {tr(lang, 'مساعد ثريا الذكي', 'Assistant THORIYA')}
                  </p>
                  <p className="text-[12px] text-[#D8BE90] inline-flex items-center gap-1.5 mt-0.5">
                    <Clock className="w-3 h-3" />
                    <span>
                      {isOpenNow
                        ? tr(lang, 'الوكالة مفتوحة · متاح 24/7', 'Agence ouverte · 24h/24')
                        : tr(lang, 'خارج أوقات العمل · متاح للمساعدة', 'Hors horaires · Assistant 24h/24')}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#FAF5EE]/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Service Shortcuts */}
            <div className="px-4 py-2.5 bg-[#F9F5F0] border-b border-[#EAE1D7] flex items-center gap-1.5 overflow-x-auto shrink-0">
              {(['flights', 'hotels', 'visas', 'umrah'] as ServiceRequestType[]).map((svc) => (
                <button
                  key={svc}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenRequest(svc);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white border border-[#E2D6C8] text-[12px] font-semibold text-[#4A070D] hover:bg-[#630A13] hover:text-white hover:border-[#630A13] transition-colors whitespace-nowrap cursor-pointer"
                >
                  {REQUEST_SERVICE_LABELS[svc][lang]}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowLeadForm((v) => !v)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FDF5E6] border border-[#E2C996] text-[12px] font-semibold text-[#7A591E] whitespace-nowrap cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{tr(lang, 'اطلب معاودة الاتصال', 'Être rappelé')}</span>
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-[#FFFCFA]">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] px-4 py-3 rounded-2xl text-[14px] leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-[#630A13] text-[#FAF5EE] rounded-ee-sm'
                        : 'bg-[#F5EEE6] text-[#1C080A] border border-[#E7DCCF] rounded-es-sm'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <div className="bg-[#F5EEE6] border border-[#E7DCCF] px-4 py-3 rounded-2xl text-sm text-[#6C5356] animate-pulse">
                    {tr(lang, 'جارٍ التفكير...', 'Rédaction en cours...')}
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="p-3 rounded-xl bg-[#FDF2F2] border border-[#E5B8BC] text-[13px] text-[#7D1720]">
                  {errorMsg}
                </div>
              )}

              {/* Quick prompts on initial view */}
              {messages.length <= 1 && !loading && (
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {quickPrompts.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendMessage(q)}
                      className="text-start px-3 py-1.5 rounded-xl bg-white border border-[#E2D6C8] text-[12.5px] font-medium text-[#482E31] hover:border-[#8C111C] hover:text-[#630A13] transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}

              {/* Inline callback / follow-up lead form */}
              {showLeadForm && (
                <div className="mt-3 p-4 rounded-2xl bg-[#F9F5F0] border border-[#E2D6C8] space-y-3">
                  {leadSavedRef ? (
                    <div className="text-center space-y-2 py-1">
                      <p className="text-sm font-bold text-[#175B3A]">
                        {tr(lang, `تم تسجيل طلب المتابعة (${leadSavedRef})`, `Demande enregistrée (${leadSavedRef})`)}
                      </p>
                      <p className="text-xs text-[#6C5356]">
                        {tr(lang, 'سيتواصل معك فريق الوكالة في أقرب وقت.', 'Notre équipe vous recontactera rapidement.')}
                      </p>
                    </div>
                  ) : (
                    <form onSubmit={handleSaveLead} className="space-y-2.5">
                      <p className="text-xs font-bold text-[#4A070D]">
                        {tr(lang, 'اترك بياناتك ليتواصل معك فريقنا:', 'Laissez vos coordonnées pour un rappel :')}
                      </p>
                      <input
                        className={`${inputClass} py-2 text-sm`}
                        value={leadName}
                        onChange={(e) => setLeadName(e.target.value)}
                        placeholder={tr(lang, 'الاسم الكامل', 'Nom complet')}
                        required
                      />
                      <input
                        className={`${inputClass} py-2 text-sm`}
                        dir="ltr"
                        type="tel"
                        value={leadPhone}
                        onChange={(e) => setLeadPhone(e.target.value)}
                        placeholder="0550 00 00 00"
                        required
                      />
                      <select
                        className={`${inputClass} py-2 text-sm`}
                        value={leadService}
                        onChange={(e) => setLeadService(e.target.value as ServiceRequestType)}
                      >
                        <option value="umrah">{tr(lang, 'العمرة', 'Omra')}</option>
                        <option value="hajj">{tr(lang, 'الحج', 'Hajj')}</option>
                        <option value="international">{tr(lang, 'رحلة دولية', 'Voyage international')}</option>
                        <option value="flights">{tr(lang, 'تذاكر الطيران', 'Billets d’avion')}</option>
                        <option value="hotels">{tr(lang, 'فندق', 'Hôtel')}</option>
                        <option value="visas">{tr(lang, 'تأشيرة / فيزا', 'Visa')}</option>
                        <option value="domestic">{tr(lang, 'رحلة داخلية', 'Voyage national')}</option>
                      </select>
                      <button
                        type="submit"
                        disabled={leadSaving}
                        className="w-full py-2.5 rounded-xl bg-[#630A13] text-white text-sm font-semibold hover:bg-[#4A070D] transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {leadSaving ? tr(lang, 'جارٍ الحفظ...', 'Enregistrement...') : tr(lang, 'حفظ طلب المتابعة', 'Enregistrer la demande')}
                      </button>
                    </form>
                  )}
                </div>
              )}
              <div ref={endRef} />
            </div>

            {/* Footer: Input + WhatsApp Summary */}
            <div className="p-3 border-t border-[#EAE1D7] bg-white space-y-2 shrink-0">
              {messages.length > 1 && (
                <a
                  href={whatsappSummaryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-2 rounded-xl bg-[#E7F4EC] text-[#175B3A] hover:bg-[#D5ECDE] text-[12.5px] font-semibold transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{tr(lang, 'إرسال ملخص المحادثة عبر واتساب', 'Envoyer le résumé sur WhatsApp')}</span>
                </a>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessage();
                }}
                className="flex items-center gap-2"
              >
                <input
                  className="flex-1 px-4 py-2.5 rounded-xl bg-[#F9F5F0] border border-[#E2D6C8] text-[14px] text-[#1C080A] focus:outline-none focus:border-[#8C111C]"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={tr(lang, 'اكتب سؤالك بالعربية أو الدارجة أو الفرنسية...', 'Posez votre question (AR / Darja / FR)...')}
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  className="w-11 h-11 rounded-xl bg-[#630A13] text-white flex items-center justify-center hover:bg-[#4A070D] transition-colors cursor-pointer disabled:opacity-40 shrink-0"
                  aria-label="Send"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
