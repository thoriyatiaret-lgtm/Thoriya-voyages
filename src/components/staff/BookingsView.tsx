import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  CalendarCheck2,
  CheckCircle2,
  Copy,
  History,
  KeyRound,
  MessageCircle,
  Plus,
  Search,
  Star,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { createNotification, logActivity } from '../../lib/activity';
import { buildPortalInviteUrl, buildReviewUrl, buildWhatsAppUrl } from '../../lib/contact';
import {
  db,
  formatDzd,
  generateSafeId,
  handleFirestoreError,
  OperationType,
  todayIso,
} from '../../lib/firebase';
import { BOOKING_STATUS_LABELS, tr } from '../../lib/i18n';
import type {
  Booking,
  BookingHistoryEvent,
  BookingStatus,
  Customer,
  TravelOffer,
} from '../../types/models';
import {
  Button,
  EmptyState,
  FeedbackBanner,
  Field,
  inputClass,
  Modal,
  StatusText,
} from '../ui/Primitives';

export function BookingsView({
  bookings,
  customers,
  offers,
}: {
  bookings: Booking[];
  customers: Customer[];
  offers: TravelOffer[];
}) {
  const { lang, profile, isAdmin } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [historyBooking, setHistoryBooking] = useState<Booking | null>(null);
  const [historyEvents, setHistoryEvents] = useState<BookingHistoryEvent[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [reviewLinks, setReviewLinks] = useState<Record<string, string>>({});
  const [generatingReviewId, setGeneratingReviewId] = useState<string | null>(null);
  const [portalLinks, setPortalLinks] = useState<Record<string, { url: string; token: string }>>({});
  const [generatingPortalId, setGeneratingPortalId] = useState<string | null>(null);

  const [customerId, setCustomerId] = useState('');
  const [offerId, setOfferId] = useState('');
  const [travelDate, setTravelDate] = useState(todayIso());
  const [returnDate, setReturnDate] = useState(todayIso());
  const [travelerCount, setTravelerCount] = useState('1');
  const [roomType, setRoomType] = useState('');
  const [totalAmount, setTotalAmount] = useState('0');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!historyBooking) return;
    const q = query(
      collection(db, 'bookings', historyBooking.id, 'history'),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    return onSnapshot(
      q,
      (snap) => setHistoryEvents(snap.docs.map((d) => d.data() as BookingHistoryEvent)),
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `bookings/${historyBooking.id}/history`)
    );
  }, [historyBooking]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.bookingRef.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        (b.destination || '').toLowerCase().includes(q)
      );
    });
  }, [bookings, searchTerm, statusFilter]);

  const openCreate = () => {
    const firstCust = customers[0];
    const firstOffer = offers.find((o) => o.status !== 'archived') || offers[0];
    setCustomerId(firstCust?.id || '');
    setOfferId(firstOffer?.id || '');
    setTravelDate(firstOffer?.departureDate || todayIso());
    setReturnDate(firstOffer?.returnDate || todayIso());
    setTravelerCount('1');
    setRoomType(firstOffer?.roomTypes?.[0] || 'Double');
    setTotalAmount(firstOffer ? String(firstOffer.priceDzd) : '0');
    setNotes('');
    setModalOpen(true);
  };

  const handleOfferChange = (nextOfferId: string) => {
    setOfferId(nextOfferId);
    const offer = offers.find((o) => o.id === nextOfferId);
    if (offer) {
      setTravelDate(offer.departureDate);
      setReturnDate(offer.returnDate);
      setRoomType(offer.roomTypes[0] || '');
      const count = Math.max(1, Number(travelerCount) || 1);
      setTotalAmount(String(offer.priceDzd * count));
    }
  };

  const handleTravelersChange = (nextCountStr: string) => {
    setTravelerCount(nextCountStr);
    const offer = offers.find((o) => o.id === offerId);
    if (offer) {
      const count = Math.max(1, Number(nextCountStr) || 1);
      setTotalAmount(String(offer.priceDzd * count));
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const customer = customers.find((c) => c.id === customerId);
    const offer = offers.find((o) => o.id === offerId);
    if (!customer) {
      setFeedback({
        type: 'error',
        msg: tr(lang, 'يرجى اختيار زبون مسجل أولاً.', 'Veuillez sélectionner un client.'),
      });
      return;
    }

    const id = generateSafeId('bkg');
    const eventId = generateSafeId('ev');
    const bookingRef = `TV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const parsedTotal = Math.max(0, Number(totalAmount) || 0);
    const parsedCount = Math.min(50, Math.max(1, Number(travelerCount) || 1));

    setSaving(true);
    setFeedback(null);
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'bookings', id), {
        id,
        bookingRef,
        customerId: customer.id,
        customerUserId: customer.userId || '',
        customerName: customer.fullName.slice(0, 140),
        offerId: offer?.id || 'custom',
        offerTitleAr: (offer?.titleAr || 'حجز مخصص').slice(0, 180),
        offerTitleFr: (offer?.titleFr || 'Réservation sur mesure').slice(0, 180),
        destination: (offer ? tr(lang, offer.destinationAr, offer.destinationFr) : '').slice(0, 140),
        categoryId: (offer?.categoryId || 'custom').slice(0, 80),
        travelDate,
        returnDate,
        travelerCount: parsedCount,
        roomType: roomType.slice(0, 60),
        totalAmount: parsedTotal,
        paidAmount: 0,
        remainingBalance: parsedTotal,
        status: 'pending',
        notes: notes.trim().slice(0, 1000),
        createdBy: profile.uid,
        updatedBy: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'bookings', id, 'history', eventId), {
        id: eventId,
        bookingId: id,
        action: 'created',
        noteAr: `تم إنشاء الحجز ${bookingRef} للزبون ${customer.fullName}`,
        noteFr: `Réservation ${bookingRef} créée pour ${customer.fullName}`,
        actorUid: profile.uid,
        actorName: profile.displayName.slice(0, 120),
        createdAt: serverTimestamp(),
      });

      if (offer) {
        const nextRegistered = Math.min(5000, Math.max(0, (offer.registeredCount || 0) + parsedCount));
        const nextAvailable = Math.min(offer.totalSeats, Math.max(0, offer.availableSeats - parsedCount));
        batch.update(doc(db, 'offers', offer.id), {
          registeredCount: nextRegistered,
          availableSeats: nextAvailable,
          updatedBy: profile.uid,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();

      if (customer.userId) {
        await createNotification({
          recipientRole: 'customer',
          recipientUid: customer.userId,
          type: 'booking',
          titleAr: `تم تسجيل حجز جديد ${bookingRef}`,
          titleFr: `Nouvelle réservation ${bookingRef}`,
          bodyAr: 'يمكنك متابعة حالة حجزك ورفع وصل الدفع عبر بوابتك الخاصة.',
          bodyFr: 'Suivez votre réservation et déposez votre reçu dans votre portail.',
          linkTab: 'bookings',
          createdBy: profile.uid,
        });
      }

      await logActivity(
        profile,
        'create_booking',
        'bookings',
        id,
        `إنشاء حجز ${bookingRef} للزبون ${customer.fullName}`,
        `Réservation ${bookingRef} créée pour ${customer.fullName}`
      );

      setModalOpen(false);
      setFeedback({
        type: 'success',
        msg: tr(lang, `تم إنشاء الحجز بنجاح (${bookingRef}).`, `Réservation créée (${bookingRef}).`),
      });
    } catch (err) {
      setFeedback({ type: 'error', msg: err instanceof Error ? err.message : String(err) });
      handleFirestoreError(err, OperationType.CREATE, `bookings/${id}`);
    } finally {
      setSaving(false);
    }
  };

  const updateBookingStatus = async (b: Booking, nextStatus: BookingStatus) => {
    if (!profile) return;
    const isTerminal = b.status === 'completed' || b.status === 'cancelled';
    if (isTerminal && !isAdmin) {
      setFeedback({
        type: 'error',
        msg: tr(lang, 'الحجز مغلق. فقط المدير يمكنه تعديل حالته.', 'Réservation clôturée.'),
      });
      return;
    }

    const eventId = generateSafeId('ev');
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'bookings', b.id), {
        status: nextStatus,
        updatedBy: profile.uid,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'bookings', b.id, 'history', eventId), {
        id: eventId,
        bookingId: b.id,
        action: `status_${nextStatus}`,
        noteAr: `تغيير الحالة إلى: ${BOOKING_STATUS_LABELS[nextStatus].ar}`,
        noteFr: `Statut changé en : ${BOOKING_STATUS_LABELS[nextStatus].fr}`,
        actorUid: profile.uid,
        actorName: profile.displayName.slice(0, 120),
        createdAt: serverTimestamp(),
      });
      const linkedOffer = offers.find((o) => o.id === b.offerId);
      const countDelta =
        b.status !== 'cancelled' && nextStatus === 'cancelled'
          ? -Math.max(1, Number(b.travelerCount) || 1)
          : b.status === 'cancelled' && nextStatus !== 'cancelled'
            ? Math.max(1, Number(b.travelerCount) || 1)
            : 0;
      if (linkedOffer && countDelta !== 0) {
        const nextRegistered = Math.min(
          5000,
          Math.max(0, (linkedOffer.registeredCount || 0) + countDelta)
        );
        const nextAvailable = Math.min(
          linkedOffer.totalSeats,
          Math.max(0, linkedOffer.availableSeats - countDelta)
        );
        batch.update(doc(db, 'offers', linkedOffer.id), {
          registeredCount: nextRegistered,
          availableSeats: nextAvailable,
          updatedBy: profile.uid,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();

      if (b.customerUserId) {
        await createNotification({
          recipientRole: 'customer',
          recipientUid: b.customerUserId,
          type: 'booking',
          titleAr: `تحديث حالة الحجز ${b.bookingRef}`,
          titleFr: `Mise à jour réservation ${b.bookingRef}`,
          bodyAr: `الحالة الجديدة: ${BOOKING_STATUS_LABELS[nextStatus].ar}`,
          bodyFr: `Nouveau statut : ${BOOKING_STATUS_LABELS[nextStatus].fr}`,
          linkTab: 'bookings',
          createdBy: profile.uid,
        });
      }

      await logActivity(
        profile,
        `booking_${nextStatus}`,
        'bookings',
        b.id,
        `تحديث حالة الحجز ${b.bookingRef} إلى ${BOOKING_STATUS_LABELS[nextStatus].ar}`,
        `Réservation ${b.bookingRef} → ${BOOKING_STATUS_LABELS[nextStatus].fr}`
      );
      setFeedback({
        type: 'success',
        msg: tr(lang, 'تم تحديث حالة الحجز.', 'Statut mis à jour.'),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `bookings/${b.id}`);
    }
  };

  const handleGenerateReviewLink = async (b: Booking) => {
    if (!profile) return;
    setGeneratingReviewId(b.id);
    setFeedback(null);
    try {
      const tokenId = `tok_${generateSafeId('rev')}`.slice(0, 48);
      await setDoc(doc(db, 'reviewTokens', tokenId), {
        id: tokenId,
        sourceType: 'booking',
        sourceId: b.id,
        sourceRef: b.bookingRef.slice(0, 50),
        serviceType: (b.categoryId || 'other').slice(0, 60),
        customerName: b.customerName.slice(0, 140),
        used: false,
        createdBy: profile.uid,
        createdAt: serverTimestamp(),
      });
      const url = buildReviewUrl(tokenId);
      setReviewLinks((prev) => ({ ...prev, [b.id]: url }));
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(url);
        } catch {
          // Clipboard permission may be restricted inside iframe
        }
      }
      await logActivity(
        profile,
        'create_review_token',
        'bookings',
        b.id,
        `إنشاء رابط تقييم خاص للحجز ${b.bookingRef}`,
        `Lien d’évaluation généré pour ${b.bookingRef}`
      );
      setFeedback({
        type: 'success',
        msg: tr(
          lang,
          'تم إنشاء رابط تقييم أحادي الاستخدام. يمكنك إرساله مباشرة عبر واتساب أو نسخه.',
          'Lien d’évaluation unique généré. Envoyez-le via WhatsApp ou copiez-le.'
        ),
      });
    } catch (err) {
      setFeedback({ type: 'error', msg: err instanceof Error ? err.message : String(err) });
      handleFirestoreError(err, OperationType.CREATE, 'reviewTokens');
    } finally {
      setGeneratingReviewId(null);
    }
  };

  const handleGeneratePortalInvite = async (b: Booking) => {
    if (!profile) return;
    setGeneratingPortalId(b.id);
    setFeedback(null);
    try {
      const cust = customers.find((c) => c.id === b.customerId);
      const tokenId = `pinv_${generateSafeId('pt')}`.slice(0, 48);
      await setDoc(doc(db, 'portalInvites', tokenId), {
        id: tokenId,
        customerId: b.customerId,
        bookingId: b.id,
        bookingRef: b.bookingRef.slice(0, 50),
        customerName: b.customerName.slice(0, 140),
        customerPhone: (cust?.phone || '').slice(0, 40),
        customerEmail: (cust?.email || '').trim().toLowerCase().slice(0, 200),
        destination: (b.destination || tr(lang, b.offerTitleAr || '', b.offerTitleFr || '')).slice(0, 140),
        travelDate: (b.travelDate || '').slice(0, 25),
        used: false,
        createdBy: profile.uid,
        createdAt: serverTimestamp(),
      });
      const url = buildPortalInviteUrl(tokenId);
      setPortalLinks((prev) => ({ ...prev, [b.id]: { url, token: tokenId } }));
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(url);
        } catch {
          // Clipboard permission may be restricted inside iframe
        }
      }
      await logActivity(
        profile,
        'create_portal_invite',
        'bookings',
        b.id,
        `إنشاء رابط تفعيل بوابة الزبون للحجز ${b.bookingRef}`,
        `Lien d’activation du portail généré pour ${b.bookingRef}`
      );
      setFeedback({
        type: 'success',
        msg: tr(
          lang,
          'تم إنشاء رابط تفعيل خاص لبوابة الزبون (صالح لمرة واحدة) — أرسله له عبر واتساب أو انسخه',
          'Lien d’activation privé généré (usage unique). Envoyez-le sur WhatsApp ou copiez-le'
        ),
      });
    } catch (err) {
      setFeedback({ type: 'error', msg: err instanceof Error ? err.message : String(err) });
      handleFirestoreError(err, OperationType.CREATE, 'portalInvites');
    } finally {
      setGeneratingPortalId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
          <div className="relative w-full sm:w-80">
            <Search className="w-5 h-5 text-[#6C5356] absolute start-4 top-1/2 -translate-y-1/2" />
            <input
              className={`${inputClass} ps-12 bg-white`}
              placeholder={tr(lang, 'بحث بالمرجع أو الزبون...', 'Réf, client...')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'pending', 'confirmed', 'completed', 'cancelled'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3.5 py-2 text-[13.5px] font-semibold rounded-xl cursor-pointer transition-all ${
                  statusFilter === st
                    ? 'bg-[#630A13] text-[#FAF5EE] shadow-sm'
                    : 'bg-white border border-[#E8DFD5] text-[#482E31] hover:bg-[#F5EFE8]'
                }`}
              >
                {st === 'all' ? tr(lang, 'الكل', 'Tous') : BOOKING_STATUS_LABELS[st][lang]}
              </button>
            ))}
          </div>
        </div>

        <Button size="lg" onClick={openCreate}>
          <Plus className="w-5 h-5" />
          {tr(lang, 'حجز جديد', 'Nouvelle réservation')}
        </Button>
      </div>

      {feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.msg}
          onClose={() => setFeedback(null)}
        />
      )}

      {filtered.length === 0 ? (
        <EmptyState
          icon={CalendarCheck2}
          title={tr(lang, 'لا توجد حجوزات مسجلة', 'Aucune réservation')}
          description={tr(
            lang,
            'أنشئ حجزاً جديداً بربط زبون بعرض سياحي. لا تُحتسب أي دفعة قبل اعتماد وصلها رسمياً.',
            'Créez une réservation en associant un client à une offre.'
          )}
          actionLabel={tr(lang, 'إنشاء أول حجز', 'Créer une réservation')}
          onAction={openCreate}
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {filtered.map((b) => {
            const pct =
              b.totalAmount > 0 ? Math.min(100, Math.round((b.paidAmount / b.totalAmount) * 100)) : 0;
            const locked = (b.status === 'completed' || b.status === 'cancelled') && !isAdmin;

            return (
              <div key={b.id} className="tv-card rounded-3xl p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-mono text-xs text-[#6C5356]">{b.bookingRef}</p>
                    <h3 className="font-display text-2xl font-bold text-[#1C080A] mt-0.5">
                      {b.customerName}
                    </h3>
                    <p className="text-[14.5px] text-[#482E31] mt-1">
                      {b.destination || tr(lang, b.offerTitleAr || '', b.offerTitleFr || '')} ·{' '}
                      <span className="font-mono">{b.travelDate}</span> · {b.travelerCount}{' '}
                      {tr(lang, 'مسافر', 'pax')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {locked ? (
                      <StatusText
                        tone={b.status === 'completed' ? 'success' : 'danger'}
                        label={BOOKING_STATUS_LABELS[b.status][lang]}
                      />
                    ) : (
                      <select
                        className="text-[13.5px] font-semibold bg-[#F9F5F0] border border-[#D9CCC0] rounded-xl px-3.5 py-2 text-[#1C080A] focus:outline-none focus:border-[#630A13]"
                        value={b.status}
                        onChange={(e) =>
                          void updateBookingStatus(b, e.target.value as BookingStatus)
                        }
                      >
                        <option value="pending">{BOOKING_STATUS_LABELS.pending[lang]}</option>
                        <option value="confirmed">{BOOKING_STATUS_LABELS.confirmed[lang]}</option>
                        <option value="completed">{BOOKING_STATUS_LABELS.completed[lang]}</option>
                        <option value="cancelled">{BOOKING_STATUS_LABELS.cancelled[lang]}</option>
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={() => setHistoryBooking(b)}
                      className="w-10 h-10 rounded-xl bg-[#F5EFE8] text-[#482E31] hover:bg-[#EAE1D7] flex items-center justify-center cursor-pointer"
                      title={tr(lang, 'سجل الحجز', 'Historique')}
                    >
                      <History className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Elegant Payment Progress Bar */}
                <div className="space-y-2.5 bg-[#F9F5F0] rounded-2xl p-4">
                  <div className="flex items-center justify-between text-[13.5px]">
                    <span className="text-[#6C5356] font-medium">
                      {tr(lang, 'تقدم السداد', 'Progression du paiement')}
                    </span>
                    <span className="font-mono font-semibold text-[#1C080A]">{pct}%</span>
                  </div>
                  <div className="h-2.5 bg-[#EAE1D7] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#630A13] to-[#B8935A] transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1 text-[13.5px] font-mono tabular-nums">
                    <div>
                      <span className="block text-[11.5px] text-[#6C5356] font-sans">
                        {tr(lang, 'الإجمالي', 'Total')}
                      </span>
                      <span className="font-semibold text-[#1C080A]">
                        {formatDzd(b.totalAmount, lang)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11.5px] text-[#6C5356] font-sans">
                        {tr(lang, 'المدفوع', 'Payé')}
                      </span>
                      <span className="font-semibold text-[#14532D]">
                        {formatDzd(b.paidAmount, lang)}
                      </span>
                    </div>
                    <div className="text-end">
                      <span className="block text-[11.5px] text-[#6C5356] font-sans">
                        {tr(lang, 'المتبقي', 'Reste')}
                      </span>
                      <span className="font-semibold text-[#630A13]">
                        {formatDzd(b.remainingBalance, lang)}
                      </span>
                    </div>
                  </div>
                </div>

                {(b.status === 'confirmed' || b.status === 'completed') && (() => {
                  const custPhone = customers.find((c) => c.id === b.customerId)?.phone || '';
                  const portalEntry = portalLinks[b.id];
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#EAE1D7]">
                      {b.customerUserId ? (
                        <span className="text-xs font-semibold text-[#175B3A] inline-flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                          {tr(lang, 'بوابة الزبون مفعّلة لهذا الحجز', 'Portail client activé')}
                        </span>
                      ) : (
                        <>
                          <span className="text-xs font-medium text-[#6C5356] inline-flex items-center gap-1.5">
                            <KeyRound className="w-3.5 h-3.5 text-[#630A13]" strokeWidth={1.75} />
                            {tr(lang, 'دخول خاص إلى بوابة الزبون', 'Accès privé au portail client')}
                          </span>
                          {!portalEntry ? (
                            <button
                              type="button"
                              disabled={generatingPortalId === b.id}
                              onClick={() => void handleGeneratePortalInvite(b)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F6ECEE] border border-[#E2C7CB] text-[#630A13] hover:bg-[#EFE0E3] text-xs font-semibold cursor-pointer transition-colors disabled:opacity-60"
                            >
                              <KeyRound className="w-3.5 h-3.5" strokeWidth={1.75} />
                              <span>
                                {generatingPortalId === b.id
                                  ? tr(lang, 'جارٍ الإنشاء', 'Génération')
                                  : tr(lang, 'إنشاء رابط التفعيل', 'Générer lien d’accès')}
                              </span>
                            </button>
                          ) : (
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  void navigator.clipboard?.writeText(portalEntry.url);
                                  setFeedback({
                                    type: 'success',
                                    msg: tr(lang, 'تم نسخ رابط التفعيل', 'Lien d’accès copié'),
                                  });
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F5EFE8] text-[#482E31] hover:bg-[#EAE1D7] text-xs font-semibold cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                                <span>{tr(lang, 'نسخ الرابط', 'Copier')}</span>
                              </button>
                              <a
                                href={buildWhatsAppUrl(
                                  custPhone,
                                  tr(
                                    lang,
                                    `مرحباً ${b.customerName}\nتم تأكيد حجزك في THORIYA VOYAGES (${b.bookingRef})\n\nيمكنك الآن تفعيل بوابتك الخاصة لمتابعة حالة الملف، الدفعات، الوثائق والعداد التنازلي للرحلة عبر هذا الرابط الخاص (استخدم بريدك الإلكتروني الشخصي وليس بريد الوكالة واختر كلمة مرور خاصة بك):\n${portalEntry.url}`,
                                    `Bonjour ${b.customerName},\nVotre réservation THORIYA VOYAGES (${b.bookingRef}) est confirmée.\n\nActivez votre portail privé (paiements, documents, mises à jour et compte à rebours) via ce lien personnel avec votre e-mail personnel :\n${portalEntry.url}`
                                  )
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#E7F4EC] text-[#175B3A] hover:bg-[#D5ECDE] text-xs font-semibold transition-colors"
                              >
                                <MessageCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                                <span>{tr(lang, 'إرسال عبر واتساب', 'WhatsApp')}</span>
                              </a>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })()}

                {b.status === 'completed' && (() => {
                  const custPhone = customers.find((c) => c.id === b.customerId)?.phone || '';
                  const link = reviewLinks[b.id];
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#EAE1D7]">
                      <span className="text-xs font-medium text-[#6C5356] inline-flex items-center gap-1.5">
                        <Star className="w-3.5 h-3.5 text-[#C89B45]" />
                        {tr(lang, 'تقييم الزبون الموثّق', 'Avis client vérifié')}
                      </span>
                      {!link ? (
                        <button
                          type="button"
                          disabled={generatingReviewId === b.id}
                          onClick={() => void handleGenerateReviewLink(b)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FDF5E6] border border-[#E6D1AA] text-[#7A591E] hover:bg-[#F7E9CC] text-xs font-semibold cursor-pointer transition-colors disabled:opacity-60"
                        >
                          <Star className="w-3.5 h-3.5" />
                          <span>
                            {generatingReviewId === b.id
                              ? tr(lang, 'جارٍ الإنشاء...', 'Génération...')
                              : tr(lang, 'إنشاء رابط تقييم', 'Générer lien d’avis')}
                          </span>
                        </button>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard?.writeText(link);
                              setFeedback({
                                type: 'success',
                                msg: tr(lang, 'تم نسخ رابط التقييم.', 'Lien d’évaluation copié.'),
                              });
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F5EFE8] text-[#482E31] hover:bg-[#EAE1D7] text-xs font-semibold cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>{tr(lang, 'نسخ الرابط', 'Copier')}</span>
                          </button>
                          {custPhone && (
                            <a
                              href={buildWhatsAppUrl(
                                custPhone,
                                tr(
                                  lang,
                                  `شكراً لاختيارك THORIYA VOYAGES! يسعدنا تقييم تجربتك في رحلة ${b.destination || b.offerTitleAr || b.bookingRef} عبر هذا الرابط الخاص (صالح لمرة واحدة):\n${link}`,
                                  `Merci d’avoir voyagé avec THORIYA VOYAGES ! Partagez votre avis pour ${b.destination || b.offerTitleFr || b.bookingRef} via ce lien unique :\n${link}`
                                )
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#E7F4EC] text-[#175B3A] hover:bg-[#D5ECDE] text-xs font-semibold transition-colors"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>{tr(lang, 'إرسال عبر واتساب', 'Envoyer WhatsApp')}</span>
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={tr(lang, 'إنشاء حجز جديد', 'Nouvelle réservation')}
      >
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={tr(lang, 'الزبون', 'Client')} required>
              <select className={inputClass} value={customerId} onChange={(e) => setCustomerId(e.target.value)} required>
                <option value="">{tr(lang, 'اختر الزبون...', 'Choisir...')}</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} {c.phone ? `(${c.phone})` : ''}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={tr(lang, 'العرض السياحي', 'Offre')}>
              <select className={inputClass} value={offerId} onChange={(e) => handleOfferChange(e.target.value)}>
                <option value="">{tr(lang, 'حجز مخصص', 'Sur mesure')}</option>
                {offers.map((o) => (
                  <option key={o.id} value={o.id}>
                    {tr(lang, o.titleAr, o.titleFr)} ({formatDzd(o.priceDzd, lang)})
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label={tr(lang, 'تاريخ الذهاب', 'Départ')} required>
              <input type="date" className={`${inputClass} font-mono`} value={travelDate} onChange={(e) => setTravelDate(e.target.value)} required />
            </Field>
            <Field label={tr(lang, 'تاريخ العودة', 'Retour')}>
              <input type="date" className={`${inputClass} font-mono`} value={returnDate} onChange={(e) => setReturnDate(e.target.value)} />
            </Field>
            <Field label={tr(lang, 'عدد المسافرين', 'Voyageurs')} required>
              <input type="number" min={1} max={50} className={`${inputClass} font-mono tabular-nums`} value={travelerCount} onChange={(e) => handleTravelersChange(e.target.value)} required />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={tr(lang, 'نوع الغرفة', 'Chambre')}>
              <input className={inputClass} value={roomType} onChange={(e) => setRoomType(e.target.value)} maxLength={60} />
            </Field>
            <Field label={tr(lang, 'المبلغ الإجمالي (د.ج)', 'Total (DA)')} required>
              <input type="number" min={0} className={`${inputClass} font-mono tabular-nums`} value={totalAmount} onChange={(e) => setTotalAmount(e.target.value)} required />
            </Field>
          </div>
          <Field label={tr(lang, 'ملاحظات', 'Notes')}>
            <textarea className={inputClass} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />
          </Field>
          <div className="flex items-center justify-end gap-3 pt-5 border-t border-[#EAE1D7]">
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)}>
              {tr(lang, 'إلغاء', 'Annuler')}
            </Button>
            <Button type="submit" disabled={saving || customers.length === 0}>
              {saving ? tr(lang, 'جاري الإنشاء...', 'Création...') : tr(lang, 'إنشاء الحجز', 'Créer')}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!historyBooking}
        onClose={() => setHistoryBooking(null)}
        title={historyBooking ? `${tr(lang, 'سجل الحجز', 'Historique')} ${historyBooking.bookingRef}` : ''}
        subtitle={historyBooking?.customerName}
      >
        {historyEvents.length === 0 ? (
          <p className="text-[15px] text-[#6C5356]">{tr(lang, 'لا توجد أحداث مسجلة بعد.', 'Aucun événement.')}</p>
        ) : (
          <ul className="space-y-4">
            {historyEvents.map((ev) => (
              <li key={ev.id} className="bg-[#F9F5F0] rounded-2xl p-4">
                <p className="text-[15px] font-medium text-[#1C080A]">{tr(lang, ev.noteAr, ev.noteFr)}</p>
                <p className="text-xs text-[#6C5356] mt-1">
                  {ev.actorName} ·{' '}
                  <span className="font-mono tabular-nums">
                    {ev.createdAt?.toDate
                      ? ev.createdAt.toDate().toLocaleString(lang === 'ar' ? 'ar-DZ' : 'fr-FR')
                      : ''}
                  </span>
                </p>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
}
