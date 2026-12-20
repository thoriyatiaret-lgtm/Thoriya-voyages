import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { Check, CreditCard, ExternalLink, Landmark, Settings, Smartphone, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { createNotification, logActivity } from '../../lib/activity';
import { db, formatDzd, generateSafeId, handleFirestoreError, OperationType, todayIso } from '../../lib/firebase';
import { PAYMENT_METHOD_LABELS, tr, VERIFICATION_LABELS } from '../../lib/i18n';
import { TRAVEL_MEDIA } from '../../lib/media';
import type { AgencySettings, Booking, PaymentSubmission } from '../../types/models';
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

export function PaymentsView({
  payments,
  bookings,
  agencySettings,
}: {
  payments: PaymentSubmission[];
  bookings: Booking[];
  agencySettings: AgencySettings | null;
}) {
  const { lang, profile, isAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState<'receipts' | 'accounts'>('receipts');
  const [rejectTarget, setRejectTarget] = useState<PaymentSubmission | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const [ccpAccount, setCcpAccount] = useState('');
  const [ccpKey, setCcpKey] = useState('');
  const [ccpHolder, setCcpHolder] = useState('');
  const [baridimobRip, setBaridimobRip] = useState('');
  const [phone, setPhone] = useState('');
  const [addressAr, setAddressAr] = useState('');
  const [addressFr, setAddressFr] = useState('');
  const [paymentInstructionsAr, setPaymentInstructionsAr] = useState('');
  const [paymentInstructionsFr, setPaymentInstructionsFr] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    if (!agencySettings) return;
    setCcpAccount(agencySettings.ccpAccount || '');
    setCcpKey(agencySettings.ccpKey || '');
    setCcpHolder(agencySettings.ccpHolder || '');
    setBaridimobRip(agencySettings.baridimobRip || '');
    setPhone(agencySettings.phone || '');
    setAddressAr(agencySettings.addressAr || '');
    setAddressFr(agencySettings.addressFr || '');
    setPaymentInstructionsAr(agencySettings.paymentInstructionsAr || '');
    setPaymentInstructionsFr(agencySettings.paymentInstructionsFr || '');
  }, [agencySettings]);

  const pendingCount = payments.filter((p) => p.status === 'pending').length;

  const handleApprove = async (p: PaymentSubmission) => {
    if (!profile) return;
    const booking = bookings.find((b) => b.id === p.bookingId);
    if (!booking) {
      setFeedback({
        type: 'error',
        msg: tr(lang, 'تعذر العثور على الحجز المرتبط بهذا الوصل.', 'Réservation associée introuvable.'),
      });
      return;
    }

    setBusyId(p.id);
    setFeedback(null);
    const txId = generateSafeId('tx');
    const histId = generateSafeId('ev');
    const txRef = `PAY-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
    const newPaid = (booking.paidAmount || 0) + p.amount;
    const newRemaining = Math.max(0, (booking.totalAmount || 0) - newPaid);
    const nextBookingStatus =
      booking.status === 'pending' ? 'confirmed' : booking.status;

    try {
      // ATOMIC BATCH — matches Firestore rule existsAfter() invariant!
      const batch = writeBatch(db);
      batch.set(doc(db, 'ledgerTransactions', txId), {
        id: txId,
        txRef,
        type: 'income',
        amount: p.amount,
        signedAmount: p.amount,
        category: 'booking_payment',
        description: `دفعة موثقة للحجز ${p.bookingRef} (${p.customerName}) — مرجع ${p.transactionRef}`.slice(0, 500),
        paymentMethod: p.method,
        bookingId: p.bookingId,
        bookingRef: p.bookingRef,
        customerId: p.customerId,
        customerName: p.customerName,
        paymentSubmissionId: p.id,
        recordedBy: profile.uid,
        recordedByName: profile.displayName.slice(0, 120),
        transactionDate: todayIso(),
        createdAt: serverTimestamp(),
      });

      batch.update(doc(db, 'paymentSubmissions', p.id), {
        status: 'approved',
        ledgerTransactionId: txId,
        reviewedBy: profile.uid,
        reviewedByName: profile.displayName.slice(0, 120),
        updatedAt: serverTimestamp(),
      });

      batch.update(doc(db, 'bookings', booking.id), {
        paidAmount: newPaid,
        remainingBalance: newRemaining,
        status: nextBookingStatus,
        updatedBy: profile.uid,
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'bookings', booking.id, 'history', histId), {
        id: histId,
        bookingId: booking.id,
        action: 'payment_verified',
        noteAr: `تم التحقق من وصل دفع ${formatDzd(p.amount, 'ar')} (${PAYMENT_METHOD_LABELS[p.method].ar}) وتسجيله في الصندوق (${txRef})`,
        noteFr: `Paiement vérifié ${formatDzd(p.amount, 'fr')} (${PAYMENT_METHOD_LABELS[p.method].fr}) enregistré en caisse (${txRef})`,
        actorUid: profile.uid,
        actorName: profile.displayName.slice(0, 120),
        createdAt: serverTimestamp(),
      });

      await batch.commit();

      if (p.customerUserId) {
        await createNotification({
          recipientRole: 'customer',
          recipientUid: p.customerUserId,
          type: 'payment',
          titleAr: `تم قبول دفعتك لحجز ${p.bookingRef}`,
          titleFr: `Paiement validé — ${p.bookingRef}`,
          bodyAr: `تم التحقق من مبلغ ${formatDzd(p.amount, 'ar')} وإدراجه رسمياً في حساب حجزك.`,
          bodyFr: `Le montant de ${formatDzd(p.amount, 'fr')} a été vérifié et crédité.`,
          linkTab: 'payments',
          createdBy: profile.uid,
        });
      }

      await logActivity(
        profile,
        'approve_payment',
        'paymentSubmissions',
        p.id,
        `اعتماد وصل دفع ${formatDzd(p.amount, 'ar')} للحجز ${p.bookingRef}`,
        `Validation reçu ${formatDzd(p.amount, 'fr')} (${p.bookingRef})`
      );

      setFeedback({
        type: 'success',
        msg: tr(
          lang,
          `تم اعتماد الوصل وإدخال المبلغ في الصندوق المركزي (${txRef}).`,
          `Reçu approuvé et crédité en caisse centrale (${txRef}).`
        ),
      });
    } catch (err) {
      setFeedback({ type: 'error', msg: err instanceof Error ? err.message : String(err) });
      handleFirestoreError(err, OperationType.WRITE, `paymentSubmissions/${p.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !rejectTarget || !rejectionReason.trim()) return;
    setBusyId(rejectTarget.id);
    try {
      await updateDoc(doc(db, 'paymentSubmissions', rejectTarget.id), {
        status: 'rejected',
        rejectionReason: rejectionReason.trim().slice(0, 500),
        reviewedBy: profile.uid,
        reviewedByName: profile.displayName.slice(0, 120),
        updatedAt: serverTimestamp(),
      });

      if (rejectTarget.customerUserId) {
        await createNotification({
          recipientRole: 'customer',
          recipientUid: rejectTarget.customerUserId,
          type: 'payment',
          titleAr: `تم رفض وصل الدفع للحجز ${rejectTarget.bookingRef}`,
          titleFr: `Reçu rejeté — ${rejectTarget.bookingRef}`,
          bodyAr: rejectionReason.trim(),
          bodyFr: rejectionReason.trim(),
          linkTab: 'payments',
          createdBy: profile.uid,
        });
      }

      await logActivity(
        profile,
        'reject_payment',
        'paymentSubmissions',
        rejectTarget.id,
        `رفض وصل دفع للحجز ${rejectTarget.bookingRef}`,
        `Rejet reçu (${rejectTarget.bookingRef})`
      );

      setRejectTarget(null);
      setRejectionReason('');
      setFeedback({
        type: 'success',
        msg: tr(lang, 'تم رفض الوصل وإشعار الزبون بالسبب.', 'Reçu rejeté et client notifié.'),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `paymentSubmissions/${rejectTarget.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !isAdmin) return;
    setSavingSettings(true);
    setFeedback(null);
    try {
      await setDoc(doc(db, 'settings', 'agency'), {
        agencyName: 'THORIYA VOYAGES',
        city: 'Tiaret',
        ccpAccount: ccpAccount.trim().slice(0, 60),
        ccpKey: ccpKey.trim().slice(0, 10),
        ccpHolder: ccpHolder.trim().slice(0, 120),
        baridimobRip: baridimobRip.trim().slice(0, 60),
        phone: phone.trim().slice(0, 40),
        addressAr: addressAr.trim().slice(0, 250),
        addressFr: addressFr.trim().slice(0, 250),
        paymentInstructionsAr: paymentInstructionsAr.trim().slice(0, 1500),
        paymentInstructionsFr: paymentInstructionsFr.trim().slice(0, 1500),
        updatedBy: profile.uid,
        updatedAt: serverTimestamp(),
      });
      await logActivity(
        profile,
        'update_payment_settings',
        'settings',
        'agency',
        'تحديث بيانات حسابات CCP و BaridiMob',
        'Mise à jour des coordonnées CCP / BaridiMob'
      );
      setFeedback({
        type: 'success',
        msg: tr(
          lang,
          'تم حفظ بيانات الدفع وتحديثها في بوابة الزبائن والموقع العام.',
          'Coordonnées CCP et BaridiMob enregistrées et synchronisées.'
        ),
      });
    } catch (err) {
      setFeedback({ type: 'error', msg: err instanceof Error ? err.message : String(err) });
      handleFirestoreError(err, OperationType.WRITE, 'settings/agency');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-8">
      <LuxuryBanner
        compact
        image={TRAVEL_MEDIA.istanbul}
        kicker={tr(lang, 'التحويلات البنكية والبريدية', 'Virements CCP & BaridiMob')}
        title={tr(lang, 'مراجعة الإيصالات وحسابات الدفع', 'Validation des reçus et comptes')}
        subtitle={
          pendingCount > 0
            ? tr(
                lang,
                `لديك ${pendingCount} إيصال دفع بانتظار المراجعة اليدوية قبل قيده في الصندوق المركزي.`,
                `${pendingCount} reçu(s) en attente de vérification avant comptabilisation en caisse.`
              )
            : tr(
                lang,
                'لا تُدرج أي دفعة في الصندوق المركزي إلا بعد التحقق اليدوي من صحة الوصل.',
                'Aucun paiement n’entre en caisse centrale sans vérification manuelle préalable.'
              )
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1.5 p-1.5 bg-white border border-[#E8DFD5] rounded-2xl shadow-sm">
          <button
            type="button"
            onClick={() => setActiveTab('receipts')}
            className={`inline-flex items-center gap-2.5 px-5 py-2.5 text-[14.5px] font-semibold rounded-xl cursor-pointer transition-all ${
              activeTab === 'receipts'
                ? 'bg-[#630A13] text-[#FAF5EE] shadow-sm'
                : 'text-[#6C5356] hover:text-[#1C080A] hover:bg-[#F5EFE8]'
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>{tr(lang, 'إيصالات الدفع الواردة', 'Reçus soumis')}</span>
            {pendingCount > 0 && (
              <span className={`px-2 py-0.5 rounded-lg text-xs font-mono tabular-nums ${activeTab === 'receipts' ? 'bg-[#D8BE90] text-[#1A0204]' : 'bg-[#F6ECEE] text-[#630A13]'}`}>
                {pendingCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('accounts')}
            className={`inline-flex items-center gap-2.5 px-5 py-2.5 text-[14.5px] font-semibold rounded-xl cursor-pointer transition-all ${
              activeTab === 'accounts'
                ? 'bg-[#630A13] text-[#FAF5EE] shadow-sm'
                : 'text-[#6C5356] hover:text-[#1C080A] hover:bg-[#F5EFE8]'
            }`}
          >
            <Settings className="w-4 h-4" />
            {tr(lang, 'حسابات CCP و BaridiMob', 'Comptes CCP / BaridiMob')}
          </button>
        </div>
      </div>

      {feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.msg}
          onClose={() => setFeedback(null)}
        />
      )}

      {activeTab === 'receipts' ? (
        payments.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            image={TRAVEL_MEDIA.istanbul}
            title={tr(lang, 'لا توجد إيصالات دفع مرفوعة بعد', 'Aucun reçu soumis')}
            description={tr(
              lang,
              'عندما يرفع الزبائن صور وصولات CCP أو BaridiMob عبر بوابة الزبون، ستظهر هنا للمراجعة اليدوية قبل إدخالها في الصندوق المركزي.',
              'Les reçus CCP et BaridiMob déposés par vos clients apparaîtront ici pour vérification manuelle.'
            )}
          />
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden space-y-4">
              {payments.map((p) => (
                <div key={p.id} className="tv-card rounded-2xl p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[16px] font-bold text-[#1C080A]">{p.customerName}</p>
                      <p className="font-mono text-[13px] text-[#6C5356]">{p.bookingRef}</p>
                    </div>
                    <StatusText
                      tone={p.status === 'approved' ? 'success' : p.status === 'rejected' ? 'danger' : 'warning'}
                      label={VERIFICATION_LABELS[p.status][lang]}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-[13.5px] pt-3 border-t border-[#EFE8E0]">
                    <div>
                      <span className="text-[#6C5356] block">{tr(lang, 'الوسيلة', 'Méthode')}</span>
                      <span className="font-semibold text-[#1C080A]">{PAYMENT_METHOD_LABELS[p.method][lang]}</span>
                      <p className="font-mono text-[12.5px] text-[#6C5356]">{p.transactionRef}</p>
                    </div>
                    <div className="text-end">
                      <span className="text-[#6C5356] block">{p.paymentDate}</span>
                      <span className="font-mono tabular-nums text-[17px] font-bold text-[#630A13]">
                        {formatDzd(p.amount, lang)}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-2">
                    {p.receiptUrl && (
                      <a
                        href={p.receiptUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center gap-2 px-4 py-2 text-[14px] font-semibold border border-[#D9CCC0] rounded-xl text-[#4A070D] hover:bg-[#F5EFE8] flex-1"
                      >
                        <ExternalLink className="w-4 h-4" />
                        {tr(lang, 'عرض الوصل', 'Voir le reçu')}
                      </a>
                    )}
                    {p.status === 'pending' && (
                      <>
                        <Button
                          size="sm"
                          className="flex-1"
                          disabled={busyId === p.id}
                          onClick={() => void handleApprove(p)}
                        >
                          <Check className="w-4 h-4" />
                          {tr(lang, 'اعتماد', 'Valider')}
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          className="flex-1"
                          disabled={busyId === p.id}
                          onClick={() => {
                            setRejectTarget(p);
                            setRejectionReason('');
                          }}
                        >
                          <X className="w-4 h-4" />
                          {tr(lang, 'رفض', 'Rejeter')}
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block tv-card rounded-3xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-[15px]">
                  <thead className="bg-[#FAF5EE] text-[13.5px] text-[#6C5356] border-b border-[#E8DFD5]">
                    <tr>
                      <th className="text-start font-semibold px-6 py-4">{tr(lang, 'الزبون / الحجز', 'Client / Réf')}</th>
                      <th className="text-start font-semibold px-6 py-4">{tr(lang, 'الوسيلة / المرجع', 'Méthode / Réf')}</th>
                      <th className="text-start font-semibold px-6 py-4">{tr(lang, 'التاريخ', 'Date')}</th>
                      <th className="text-end font-semibold px-6 py-4">{tr(lang, 'المبلغ', 'Montant')}</th>
                      <th className="text-start font-semibold px-6 py-4">{tr(lang, 'الحالة', 'Statut')}</th>
                      <th className="text-end font-semibold px-6 py-4">{tr(lang, 'المراجعة', 'Action')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE8E0]">
                    {payments.map((p) => (
                      <tr key={p.id} className="hover:bg-[#FAF5EE]/70 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3.5">
                            <div className="w-10 h-10 rounded-full bg-[#F6ECEE] text-[#630A13] font-display font-bold text-lg flex items-center justify-center shrink-0">
                              {p.customerName.charAt(0)}
                            </div>
                            <div>
                              <p className="font-semibold text-[#1C080A]">{p.customerName}</p>
                              <p className="font-mono text-[13px] text-[#6C5356]">{p.bookingRef}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-[14px] font-medium text-[#1C080A]">{PAYMENT_METHOD_LABELS[p.method][lang]}</p>
                          <p className="font-mono text-[13px] text-[#6C5356]">{p.transactionRef}</p>
                        </td>
                        <td className="px-6 py-4 font-mono tabular-nums text-[14px] text-[#482E31]">
                          {p.paymentDate}
                        </td>
                        <td className="px-6 py-4 text-end font-mono tabular-nums text-[16px] font-bold text-[#1C080A]">
                          {formatDzd(p.amount, lang)}
                        </td>
                        <td className="px-6 py-4">
                          <StatusText
                            tone={
                              p.status === 'approved'
                                ? 'success'
                                : p.status === 'rejected'
                                  ? 'danger'
                                  : 'warning'
                            }
                            label={VERIFICATION_LABELS[p.status][lang]}
                          />
                          {p.reviewedByName && (
                            <p className="text-[12.5px] text-[#6C5356] mt-1">{p.reviewedByName}</p>
                          )}
                        </td>
                        <td className="px-6 py-4 text-end">
                          <div className="inline-flex items-center gap-2">
                            {p.receiptUrl && (
                              <a
                                href={p.receiptUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13.5px] font-semibold border border-[#D9CCC0] rounded-xl text-[#4A070D] hover:bg-[#F5EFE8] transition-colors"
                              >
                                <ExternalLink className="w-4 h-4" />
                                {tr(lang, 'الوصل', 'Reçu')}
                              </a>
                            )}
                            {p.status === 'pending' && (
                              <>
                                <Button
                                  size="sm"
                                  disabled={busyId === p.id}
                                  onClick={() => void handleApprove(p)}
                                >
                                  <Check className="w-4 h-4" />
                                  {tr(lang, 'اعتماد', 'Valider')}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="danger"
                                  disabled={busyId === p.id}
                                  onClick={() => {
                                    setRejectTarget(p);
                                    setRejectionReason('');
                                  }}
                                >
                                  <X className="w-4 h-4" />
                                  {tr(lang, 'رفض', 'Rejeter')}
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
          {/* Live Luxury Preview Cards */}
          <div className="xl:col-span-5 space-y-5">
            <div className="tv-wine-surface rounded-3xl p-7 text-[#FAF5EE] shadow-xl border border-[#D8BE90]/25 space-y-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#D8BE90]/20 text-[#D8BE90] flex items-center justify-center">
                    <Landmark className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[13px] text-[#E8CDD0]">{tr(lang, 'حساب بريد الجزائر', 'Algérie Poste')}</p>
                    <p className="font-display text-2xl font-bold text-[#FAF5EE]">CCP</p>
                  </div>
                </div>
                <span className="text-[13px] font-medium text-[#D8BE90]">THORIYA VOYAGES</span>
              </div>
              <div dir="ltr" className="font-mono text-2xl font-bold tracking-wider text-[#FAF5EE]">
                {ccpAccount || '0000000000'}{' '}
                <span className="text-[#D8BE90] text-lg ms-2">
                  {tr(lang, 'Clé', 'Clé')} {ccpKey || '--'}
                </span>
              </div>
              <div className="pt-4 border-t border-white/15 flex items-center justify-between text-[14px]">
                <span className="text-[#E8CDD0]">{ccpHolder || tr(lang, 'اسم صاحب الحساب', 'Titulaire du compte')}</span>
                <span className="font-mono text-[#D8BE90]" dir="ltr">{phone || 'Tiaret'}</span>
              </div>
            </div>

            <div className="bg-gradient-to-br from-[#FBF6EE] to-[#EFE5D6] rounded-3xl p-7 border border-[#D8BE90]/50 shadow-lg space-y-5 text-[#1C080A]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#4A070D] text-[#D8BE90] flex items-center justify-center">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[13px] text-[#6C5356]">{tr(lang, 'تحويل إلكتروني فوري', 'Virement mobile')}</p>
                    <p className="font-display text-2xl font-bold">BaridiMob</p>
                  </div>
                </div>
                <span className="text-[13px] font-semibold text-[#630A13]">RIP</span>
              </div>
              <p dir="ltr" className="font-mono text-lg sm:text-xl font-bold tracking-wide text-[#4A070D] break-all">
                {baridimobRip || '00799999000000000000'}
              </p>
              <p className="text-[13.5px] text-[#6C5356] pt-3 border-t border-[#D8BE90]/40">
                {tr(
                  lang,
                  'معاينة فورية لما يراه الزبون في بوابته الخاصة والموقع العام.',
                  'Aperçu en direct tel que présenté aux clients sur le portail.'
                )}
              </p>
            </div>
          </div>

          {/* Settings Form */}
          <div className="xl:col-span-7 tv-card rounded-3xl p-7 lg:p-9">
            <h3 className="font-display text-3xl font-bold text-[#1C080A]">
              {tr(lang, 'إعدادات حسابات الدفع الرسمية', 'Coordonnées de paiement officielles')}
            </h3>
            <p className="text-[15px] text-[#6C5356] mt-1.5 mb-7">
              {isAdmin
                ? tr(
                    lang,
                    'تظهر هذه البيانات مباشرة للزبائن داخل بوابة الزبون والموقع العام.',
                    'Ces informations s’affichent immédiatement dans le portail client et le site public.'
                  )
                : tr(
                    lang,
                    'يمكن للمدير العام فقط تعديل بيانات الحسابات البنكية والبريدية.',
                    "Seul l'administrateur peut modifier les comptes de paiement."
                  )}
            </p>

            <form onSubmit={(e) => void handleSaveSettings(e)} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <Field label={tr(lang, 'رقم حساب CCP', 'Compte CCP')} className="sm:col-span-2">
                  <input
                    className={`${inputClass} font-mono`}
                    dir="ltr"
                    disabled={!isAdmin}
                    value={ccpAccount}
                    onChange={(e) => setCcpAccount(e.target.value)}
                  />
                </Field>
                <Field label={tr(lang, 'المفتاح (Clé)', 'Clé')}>
                  <input
                    className={`${inputClass} font-mono`}
                    dir="ltr"
                    disabled={!isAdmin}
                    value={ccpKey}
                    onChange={(e) => setCcpKey(e.target.value)}
                    maxLength={10}
                  />
                </Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <Field label={tr(lang, 'اسم صاحب الحساب', 'Titulaire')}>
                  <input className={inputClass} disabled={!isAdmin} value={ccpHolder} onChange={(e) => setCcpHolder(e.target.value)} />
                </Field>
                <Field label={tr(lang, 'رقم RIP (BaridiMob)', 'RIP BaridiMob')}>
                  <input className={`${inputClass} font-mono`} dir="ltr" disabled={!isAdmin} value={baridimobRip} onChange={(e) => setBaridimobRip(e.target.value)} />
                </Field>
              </div>
              <Field label={tr(lang, 'هاتف الوكالة', 'Téléphone agence')}>
                <input className={`${inputClass} font-mono`} dir="ltr" disabled={!isAdmin} value={phone} onChange={(e) => setPhone(e.target.value)} />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <Field label={tr(lang, 'العنوان (عربي)', 'Adresse (AR)')}>
                  <input className={inputClass} disabled={!isAdmin} value={addressAr} onChange={(e) => setAddressAr(e.target.value)} />
                </Field>
                <Field label={tr(lang, 'العنوان (فرنسي)', 'Adresse (FR)')}>
                  <input className={inputClass} dir="ltr" disabled={!isAdmin} value={addressFr} onChange={(e) => setAddressFr(e.target.value)} />
                </Field>
              </div>
              <Field label={tr(lang, 'تعليمات الدفع للزبائن (عربي)', 'Instructions (AR)')}>
                <textarea className={inputClass} rows={3} disabled={!isAdmin} value={paymentInstructionsAr} onChange={(e) => setPaymentInstructionsAr(e.target.value)} />
              </Field>
              <Field label={tr(lang, 'تعليمات الدفع للزبائن (فرنسي)', 'Instructions (FR)')}>
                <textarea className={inputClass} dir="ltr" rows={3} disabled={!isAdmin} value={paymentInstructionsFr} onChange={(e) => setPaymentInstructionsFr(e.target.value)} />
              </Field>

              {isAdmin && (
                <div className="flex justify-end pt-5 border-t border-[#E8DFD5]">
                  <Button type="submit" size="lg" disabled={savingSettings}>
                    {savingSettings
                      ? tr(lang, 'جاري الحفظ...', 'Enregistrement...')
                      : tr(lang, 'حفظ إعدادات الدفع', 'Enregistrer')}
                  </Button>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      <Modal
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        title={tr(lang, 'رفض وصل الدفع', 'Rejeter le reçu de paiement')}
        subtitle={rejectTarget ? `${rejectTarget.bookingRef} · ${formatDzd(rejectTarget.amount, lang)}` : undefined}
      >
        <form onSubmit={(e) => void handleReject(e)} className="space-y-5">
          <Field label={tr(lang, 'سبب الرفض (يظهر للزبون)', 'Motif du rejet (visible client)')} required>
            <textarea
              className={inputClass}
              rows={3}
              required
              maxLength={500}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
            />
          </Field>
          <div className="flex items-center justify-end gap-3 pt-5 border-t border-[#E8DFD5]">
            <Button variant="secondary" type="button" onClick={() => setRejectTarget(null)}>
              {tr(lang, 'إلغاء', 'Annuler')}
            </Button>
            <Button type="submit" variant="danger" disabled={busyId === rejectTarget?.id}>
              {tr(lang, 'تأكيد الرفض', 'Confirmer le rejet')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
