import React, { useMemo, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  MessageCircle,
  Search,
  Star,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { logActivity } from '../../lib/activity';
import {
  buildRequestWhatsAppMessage,
  buildReviewUrl,
  buildWhatsAppUrl,
} from '../../lib/contact';
import { db, formatDzd, generateSafeId, handleFirestoreError, OperationType } from '../../lib/firebase';
import { REQUEST_SERVICE_LABELS, REQUEST_STATUS_LABELS, tr } from '../../lib/i18n';
import { TRAVEL_MEDIA } from '../../lib/media';
import type {
  AgencySettings,
  ServiceRequest,
  ServiceRequestEvent,
  ServiceRequestStatus,
  ServiceRequestType,
} from '../../types/models';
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

const SERVICE_FILTERS: { id: string; labelAr: string; labelFr: string }[] = [
  { id: 'all', labelAr: 'الكل', labelFr: 'Tous' },
  { id: 'umrah_hajj', labelAr: 'العمرة والحج', labelFr: 'Omra & Hajj' },
  { id: 'international', labelAr: 'دولي', labelFr: 'International' },
  { id: 'domestic', labelAr: 'داخلي', labelFr: 'National' },
  { id: 'flights', labelAr: 'الطيران', labelFr: 'Vols' },
  { id: 'hotels', labelAr: 'الفنادق', labelFr: 'Hôtels' },
  { id: 'visas', labelAr: 'التأشيرات', labelFr: 'Visas' },
  { id: 'assistant_lead', labelAr: 'المساعد الذكي', labelFr: 'Assistant IA' },
];

const ALL_STATUSES: ServiceRequestStatus[] = [
  'new',
  'reviewing',
  'contacted',
  'awaiting_info',
  'quoted',
  'awaiting_payment',
  'confirmed',
  'completed',
  'cancelled',
];

function statusTone(status: ServiceRequestStatus): 'success' | 'warning' | 'danger' | 'neutral' {
  if (status === 'confirmed' || status === 'completed') return 'success';
  if (status === 'cancelled') return 'danger';
  if (['new', 'awaiting_info', 'awaiting_payment'].includes(status)) return 'warning';
  return 'neutral';
}

export function RequestsView({
  requests,
  agencySettings,
}: {
  requests: ServiceRequest[];
  agencySettings: AgencySettings | null;
}) {
  const { lang, profile } = useAuth();
  const [filterCat, setFilterCat] = useState('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<ServiceRequest | null>(null);
  const [events, setEvents] = useState<ServiceRequestEvent[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  // Detail form state
  const [status, setStatus] = useState<ServiceRequestStatus>('new');
  const [staffNotes, setStaffNotes] = useState('');
  const [quoteSummary, setQuoteSummary] = useState('');
  const [quotePriceDzd, setQuotePriceDzd] = useState('');
  const [suggestedHotel, setSuggestedHotel] = useState('');
  const [suggestedHotelImage, setSuggestedHotelImage] = useState('');
  const [requiredDocs, setRequiredDocs] = useState('');
  const [nextSteps, setNextSteps] = useState('');
  const [saving, setSaving] = useState(false);
  const [generatedReviewLink, setGeneratedReviewLink] = useState<string | null>(null);

  const openRequest = (req: ServiceRequest) => {
    setSelected(req);
    setStatus(req.status);
    setStaffNotes(req.staffNotes || '');
    setQuoteSummary(req.quoteSummary || '');
    setQuotePriceDzd(req.quotePriceDzd ? String(req.quotePriceDzd) : '');
    setSuggestedHotel(req.suggestedHotel || '');
    setSuggestedHotelImage(req.suggestedHotelImage || '');
    setRequiredDocs(req.requiredDocs || '');
    setNextSteps(req.nextSteps || '');
    setGeneratedReviewLink(req.reviewTokenId ? buildReviewUrl(req.reviewTokenId) : null);

    onSnapshot(
      query(
        collection(db, 'serviceRequests', req.id, 'events'),
        orderBy('createdAt', 'desc'),
        limit(30)
      ),
      (snap) => {
        setEvents(snap.docs.map((d) => d.data() as ServiceRequestEvent));
      },
      () => setEvents([])
    );
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (filterCat === 'umrah_hajj') {
        if (r.serviceType !== 'umrah' && r.serviceType !== 'hajj') return false;
      } else if (filterCat === 'assistant_lead') {
        if (r.source !== 'assistant_widget' && r.serviceType !== 'assistant_lead') return false;
      } else if (filterCat !== 'all' && r.serviceType !== filterCat) {
        return false;
      }
      if (!q) return true;
      return (
        r.fullName.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        r.requestRef.toLowerCase().includes(q) ||
        (r.destination || '').toLowerCase().includes(q)
      );
    });
  }, [requests, filterCat, search]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !profile) return;
    setSaving(true);
    setFeedback(null);
    try {
      const updates: Record<string, unknown> = {
        status,
        assignedToUid: profile.uid,
        assignedToName: profile.displayName.slice(0, 120),
        staffNotes: staffNotes.trim().slice(0, 2000),
        quoteSummary: quoteSummary.trim().slice(0, 2000),
        requiredDocs: requiredDocs.trim().slice(0, 1500),
        nextSteps: nextSteps.trim().slice(0, 1500),
        suggestedHotel: suggestedHotel.trim().slice(0, 180),
        suggestedHotelImage: suggestedHotelImage.trim().slice(0, 1000),
        updatedAt: serverTimestamp(),
      };
      const numericPrice = Number(quotePriceDzd);
      if (Number.isFinite(numericPrice) && numericPrice >= 0 && quotePriceDzd.trim()) {
        updates.quotePriceDzd = numericPrice;
      }

      await updateDoc(doc(db, 'serviceRequests', selected.id), updates);

      const evId = generateSafeId('ev');
      await setDoc(doc(db, 'serviceRequests', selected.id, 'events', evId), {
        id: evId,
        requestId: selected.id,
        action: 'update',
        note: `تحديث الحالة إلى "${REQUEST_STATUS_LABELS[status].ar}"${staffNotes.trim() ? ` — ${staffNotes.trim().slice(0, 200)}` : ''}`.slice(0, 600),
        actorUid: profile.uid,
        actorName: profile.displayName.slice(0, 120),
        createdAt: serverTimestamp(),
      });

      await logActivity(
        profile,
        'update_request',
        'serviceRequests',
        selected.id,
        `تم تحديث الطلب ${selected.requestRef} (${REQUEST_STATUS_LABELS[status].ar})`,
        `Demande ${selected.requestRef} mise à jour (${REQUEST_STATUS_LABELS[status].fr})`
      );

      setSelected({ ...selected, ...(updates as Partial<ServiceRequest>) });
      setFeedback({
        type: 'success',
        msg: tr(lang, 'تم حفظ التعديلات وتحديث سجل الطلب.', 'Demande mise à jour avec succès.'),
      });
    } catch (err) {
      setFeedback({ type: 'error', msg: err instanceof Error ? err.message : String(err) });
      handleFirestoreError(err, OperationType.UPDATE, `serviceRequests/${selected.id}`);
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateReviewToken = async () => {
    if (!selected || !profile) return;
    try {
      const tokenId = `tok_${generateSafeId('rev')}`.slice(0, 48);
      await setDoc(doc(db, 'reviewTokens', tokenId), {
        id: tokenId,
        sourceType: 'request',
        sourceId: selected.id,
        sourceRef: selected.requestRef,
        serviceType: selected.serviceType,
        customerName: selected.fullName.slice(0, 140),
        used: false,
        createdBy: profile.uid,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'serviceRequests', selected.id), {
        reviewTokenId: tokenId,
        updatedAt: serverTimestamp(),
      });
      const url = buildReviewUrl(tokenId);
      setGeneratedReviewLink(url);
      setSelected({ ...selected, reviewTokenId: tokenId });
      setFeedback({
        type: 'success',
        msg: tr(lang, 'تم إنشاء رابط تقييم خاص ومرتبط بهذا الطلب.', 'Lien d’évaluation unique généré.'),
      });
    } catch (err) {
      setFeedback({ type: 'error', msg: err instanceof Error ? err.message : String(err) });
    }
  };

  const newCount = requests.filter((r) => r.status === 'new').length;

  return (
    <div className="space-y-8">
      <LuxuryBanner
        image={TRAVEL_MEDIA.istanbul}
        kicker={tr(lang, 'إدارة الطلبات الواردة', 'Demandes clients')}
        title={tr(lang, 'صندوق الطلبات (طيران، فنادق، تأشيرات، عمرة ورحلات)', 'Centralisation des demandes')}
        subtitle={tr(
          lang,
          `${newCount} طلب جديد بانتظار المراجعة والتواصل المباشر عبر الهاتف أو واتساب.`,
          `${newCount} nouvelle(s) demande(s) en attente de traitement.`
        )}
      />

      {feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.msg}
          onClose={() => setFeedback(null)}
        />
      )}

      {/* Filter & Search Bar */}
      <div className="tv-card rounded-3xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {SERVICE_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterCat(f.id)}
              className={`px-4 py-2 rounded-xl text-[13.5px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                filterCat === f.id
                  ? 'bg-[#630A13] text-[#FAF5EE] shadow-sm'
                  : 'bg-[#F6F0E8] text-[#482E31] hover:bg-[#EAE1D7]'
              }`}
            >
              {tr(lang, f.labelAr, f.labelFr)}
            </button>
          ))}
        </div>
        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-[#6C5356] absolute top-1/2 -translate-y-1/2 start-3.5" />
          <input
            className={`${inputClass} ps-10 py-2.5 text-sm`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tr(lang, 'بحث بالاسم أو الهاتف أو المرجع...', 'Nom, téléphone ou référence...')}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={tr(lang, 'لا توجد طلبات مطابقة حالياً', 'Aucune demande correspondante')}
          description={tr(
            lang,
            'عند إرسال أي زبون لطلب من الموقع العام أو المساعد الذكي سيظهر هنا فوراً دون الحاجة لتسجيل حساب.',
            'Toutes les demandes envoyées depuis le site ou l’assistant apparaîtront ici en temps réel.'
          )}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filtered.map((req) => (
            <div
              key={req.id}
              className="tv-card rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-[#8C111C]/40 transition-colors"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-xs font-bold text-[#630A13] bg-[#F6ECEE] px-2.5 py-1 rounded-lg">
                    {req.requestRef}
                  </span>
                  <span className="text-xs font-semibold text-[#7A591E] bg-[#FDF5E6] px-2.5 py-1 rounded-lg">
                    {REQUEST_SERVICE_LABELS[req.serviceType as ServiceRequestType]?.[lang] ||
                      req.serviceType}
                  </span>
                  <StatusText
                    label={REQUEST_STATUS_LABELS[req.status]?.[lang] || req.status}
                    tone={statusTone(req.status)}
                  />
                </div>
                <h3 className="font-display text-2xl font-bold text-[#1C080A]">
                  {req.fullName}
                </h3>
                <p className="text-sm text-[#6C5356] flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="font-mono text-[#4A070D]" dir="ltr">
                    {req.phone}
                  </span>
                  {(req.destination || req.country) && (
                    <span>{req.destination || req.country}</span>
                  )}
                  {(req.departureDate || req.checkInDate) && (
                    <span className="font-mono">{req.departureDate || req.checkInDate}</span>
                  )}
                  {req.quotePriceDzd ? (
                    <span className="font-mono font-bold text-[#175B3A]">
                      {formatDzd(req.quotePriceDzd, lang)}
                    </span>
                  ) : null}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={buildWhatsAppUrl(
                    req.phone,
                    `${tr(lang, 'مرحباً', 'Bonjour')} ${req.fullName}، ${tr(lang, `بخصوص طلبك رقم ${req.requestRef} لدى وكالة ثريا للأسفار:`, `concernant votre demande ${req.requestRef} chez THORIYA VOYAGES :`)}\n${req.quoteSummary || ''}`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#E7F4EC] text-[#175B3A] hover:bg-[#D5ECDE] text-sm font-semibold transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{tr(lang, 'واتساب الزبون', 'WhatsApp')}</span>
                </a>
                <Button size="sm" onClick={() => openRequest(req)}>
                  {tr(lang, 'مراجعة وتحديث', 'Ouvrir')}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Request Detail Modal */}
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.fullName} (${selected.requestRef})` : ''}
        subtitle={
          selected
            ? REQUEST_SERVICE_LABELS[selected.serviceType as ServiceRequestType]?.[lang]
            : undefined
        }
        maxWidth="max-w-3xl"
      >
        {selected && (
          <div className="space-y-6">
            {/* Customer Submitted Details */}
            <div className="bg-[#F9F5F0] border border-[#E5DACD] rounded-2xl p-5 space-y-2 text-sm">
              <p className="font-bold text-[#4A070D] mb-2">
                {tr(lang, 'تفاصيل الطلب كما أرسلها الزبون:', 'Détails transmis par le client :')}
              </p>
              <pre className="whitespace-pre-wrap font-sans text-[#3B2326] leading-relaxed">
                {buildRequestWhatsAppMessage(selected, lang)}
              </pre>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label={tr(lang, 'حالة الطلب', 'Statut')}>
                  <select
                    className={inputClass}
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ServiceRequestStatus)}
                  >
                    {ALL_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {REQUEST_STATUS_LABELS[st][lang]}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={tr(lang, 'السعر المقترح (د.ج)', 'Tarif proposé (DZD)')}>
                  <input
                    type="number"
                    min="0"
                    className={inputClass}
                    value={quotePriceDzd}
                    onChange={(e) => setQuotePriceDzd(e.target.value)}
                    placeholder="0"
                  />
                </Field>
              </div>

              {(selected.serviceType === 'hotels' || selected.serviceType === 'international') && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label={tr(lang, 'الفندق المقترح', 'Hôtel proposé')}>
                    <input
                      className={inputClass}
                      value={suggestedHotel}
                      onChange={(e) => setSuggestedHotel(e.target.value)}
                      placeholder={tr(lang, 'اسم الفندق المقترح للزبون', 'Nom de l’établissement')}
                    />
                  </Field>
                  <Field label={tr(lang, 'رابط صورة الفندق (اختياري)', 'Image hôtel (optionnel)')}>
                    <input
                      className={inputClass}
                      dir="ltr"
                      value={suggestedHotelImage}
                      onChange={(e) => setSuggestedHotelImage(e.target.value)}
                      placeholder="https://..."
                    />
                  </Field>
                </div>
              )}

              <Field label={tr(lang, 'ملخص العرض / الاقتراح للزبون', 'Proposition / Devis')}>
                <textarea
                  className={`${inputClass} min-h-[85px]`}
                  value={quoteSummary}
                  onChange={(e) => setQuoteSummary(e.target.value)}
                  placeholder={tr(
                    lang,
                    'اكتب خيارات الرحلات أو الفندق أو تفاصيل السعر لإرسالها للزبون عبر واتساب...',
                    'Détails de l’offre à envoyer sur WhatsApp...'
                  )}
                />
              </Field>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label={tr(lang, 'الوثائق المطلوبة', 'Documents requis')}>
                  <textarea
                    className={`${inputClass} min-h-[75px]`}
                    value={requiredDocs}
                    onChange={(e) => setRequiredDocs(e.target.value)}
                  />
                </Field>
                <Field label={tr(lang, 'الخطوات القادمة / ملاحظة للزبون', 'Prochaines étapes')}>
                  <textarea
                    className={`${inputClass} min-h-[75px]`}
                    value={nextSteps}
                    onChange={(e) => setNextSteps(e.target.value)}
                  />
                </Field>
              </div>

              <Field label={tr(lang, 'ملاحظات الموظف الداخلية', 'Notes internes équipe')}>
                <textarea
                  className={`${inputClass} min-h-[75px]`}
                  value={staffNotes}
                  onChange={(e) => setStaffNotes(e.target.value)}
                />
              </Field>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EAE1D7]">
                <div className="flex flex-wrap gap-2">
                  <a
                    href={buildWhatsAppUrl(
                      selected.phone,
                      [
                        `${tr(lang, 'مرحباً', 'Bonjour')} ${selected.fullName}،`,
                        `${tr(lang, `بخصوص طلبك رقم ${selected.requestRef}:`, `Suite à votre demande ${selected.requestRef} :`)}`,
                        quoteSummary ? `${quoteSummary}` : '',
                        quotePriceDzd ? `${tr(lang, 'السعر المقترح:', 'Tarif proposé :')} ${formatDzd(Number(quotePriceDzd), lang)}` : '',
                        suggestedHotel ? `${tr(lang, 'الفندق المقترح:', 'Hôtel proposé :')} ${suggestedHotel}` : '',
                        requiredDocs ? `${tr(lang, 'الوثائق المطلوبة:', 'Documents requis :')} ${requiredDocs}` : '',
                        nextSteps ? `${tr(lang, 'الخطوات التالية:', 'Prochaines étapes :')} ${nextSteps}` : '',
                        agencySettings?.agencyName || 'THORIYA VOYAGES',
                      ]
                        .filter(Boolean)
                        .join('\n')
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1F7A4D] text-white text-sm font-semibold hover:bg-[#175F3B] transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{tr(lang, 'إرسال العرض عبر واتساب', 'Envoyer via WhatsApp')}</span>
                  </a>

                  {!generatedReviewLink ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleGenerateReviewToken()}
                    >
                      <Star className="w-4 h-4 text-[#C89B45]" />
                      <span>{tr(lang, 'إنشاء رابط تقييم', 'Lien d’avis')}</span>
                    </Button>
                  ) : (
                    <a
                      href={buildWhatsAppUrl(
                        selected.phone,
                        tr(
                          lang,
                          `شكراً لتعاملك مع THORIYA VOYAGES! يسعدنا تقييم تجربتك عبر هذا الرابط الخاص:\n${generatedReviewLink}`,
                          `Merci d’avoir voyagé avec THORIYA VOYAGES ! Partagez votre avis via ce lien unique :\n${generatedReviewLink}`
                        )
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FDF5E6] border border-[#E6D1AA] text-[#7A591E] text-sm font-semibold"
                    >
                      <Star className="w-4 h-4 fill-[#C89B45] text-[#C89B45]" />
                      <span>{tr(lang, 'إرسال رابط التقييم', 'Envoyer lien avis')}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>

                <Button type="submit" disabled={saving}>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{saving ? tr(lang, 'جارٍ الحفظ...', 'Enregistrement...') : tr(lang, 'حفظ التحديث', 'Enregistrer')}</span>
                </Button>
              </div>
            </form>

            {events.length > 0 && (
              <div className="border-t border-[#EAE1D7] pt-5 space-y-2.5">
                <p className="text-sm font-bold text-[#1C080A]">
                  {tr(lang, 'سجل التعديلات والمتابعة', 'Historique')}
                </p>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {events.map((ev) => (
                    <div key={ev.id} className="text-xs bg-[#F9F5F0] rounded-xl p-3 flex justify-between gap-3">
                      <span className="text-[#3B2326]">{ev.note}</span>
                      <span className="text-[#6C5356] shrink-0">{ev.actorName}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
