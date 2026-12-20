import React, { useMemo, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Landmark, Plus, RotateCcw, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { logActivity } from '../../lib/activity';
import { db, formatDzd, generateSafeId, handleFirestoreError, OperationType, todayIso } from '../../lib/firebase';
import { LEDGER_TYPE_LABELS, PAYMENT_METHOD_LABELS, tr } from '../../lib/i18n';
import { TRAVEL_MEDIA } from '../../lib/media';
import type { Booking, LedgerTransaction, LedgerType } from '../../types/models';
import { AnimatedNumber, LuxuryBanner } from '../ui/MotionPrimitives';
import {
  Button,
  EmptyState,
  FeedbackBanner,
  Field,
  inputClass,
  Modal,
  StatusText,
} from '../ui/Primitives';

export function FinanceView({
  ledger,
  bookings,
}: {
  ledger: LedgerTransaction[];
  bookings: Booking[];
}) {
  const { lang, profile } = useAuth();
  const [filterType, setFilterType] = useState<'all' | LedgerType>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [reversalTarget, setReversalTarget] = useState<LedgerTransaction | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const [txType, setTxType] = useState<LedgerType>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'ccp' | 'baridimob' | 'cash' | 'bank' | 'adjustment'>('cash');
  const [supplierName, setSupplierName] = useState('');
  const [transactionDate, setTransactionDate] = useState(todayIso());
  const [reversalReason, setReversalReason] = useState('');

  const summary = useMemo(() => {
    let revenue = 0;
    let expenses = 0;
    let refunds = 0;
    let supplierDebts = 0;
    let cashBalance = 0;

    ledger.forEach((tx) => {
      if (tx.type === 'income') {
        revenue += tx.amount;
        cashBalance += tx.signedAmount;
      } else if (tx.type === 'expense') {
        expenses += tx.amount;
        cashBalance += tx.signedAmount;
      } else if (tx.type === 'refund') {
        refunds += tx.amount;
        cashBalance += tx.signedAmount;
      } else if (tx.type === 'supplier_debt') {
        supplierDebts += tx.amount;
      } else if (tx.type === 'correction' || tx.type === 'reversal') {
        cashBalance += tx.signedAmount;
        if (tx.signedAmount >= 0) revenue += tx.signedAmount;
        else expenses += Math.abs(tx.signedAmount);
      }
    });

    const netProfit = revenue - expenses - refunds;
    const customerReceivables = bookings
      .filter((b) => b.status !== 'cancelled')
      .reduce((sum, b) => sum + (b.remainingBalance || 0), 0);

    return {
      revenue,
      expenses,
      refunds,
      netProfit,
      customerReceivables,
      supplierDebts,
      cashBalance,
    };
  }, [ledger, bookings]);

  const filtered = useMemo(() => {
    if (filterType === 'all') return ledger;
    return ledger.filter((tx) => tx.type === filterType);
  }, [ledger, filterType]);

  const handleRecordTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const parsed = Math.max(0, Number(amount) || 0);
    if (parsed <= 0) return;

    const isOutflow = txType === 'expense' || txType === 'refund';
    const isDebtOnly = txType === 'customer_debt' || txType === 'supplier_debt';
    const signedAmount = isDebtOnly ? 0 : isOutflow ? -parsed : parsed;

    const id = generateSafeId('tx');
    const txRef = `CA-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;

    setSaving(true);
    setFeedback(null);
    try {
      await setDoc(doc(db, 'ledgerTransactions', id), {
        id,
        txRef,
        type: txType,
        amount: parsed,
        signedAmount,
        category: (category.trim() || LEDGER_TYPE_LABELS[txType].ar).slice(0, 80),
        description: description.trim().slice(0, 500),
        paymentMethod,
        ...(supplierName.trim() ? { supplierName: supplierName.trim().slice(0, 140) } : {}),
        recordedBy: profile.uid,
        recordedByName: profile.displayName.slice(0, 120),
        transactionDate,
        createdAt: serverTimestamp(),
      });

      await logActivity(
        profile,
        `ledger_${txType}`,
        'ledgerTransactions',
        id,
        `تسجيل حركة مالية (${LEDGER_TYPE_LABELS[txType].ar}) بقيمة ${formatDzd(parsed, 'ar')}`,
        `Écriture caisse (${LEDGER_TYPE_LABELS[txType].fr}) : ${formatDzd(parsed, 'fr')}`
      );

      setModalOpen(false);
      setAmount('');
      setCategory('');
      setDescription('');
      setSupplierName('');
      setFeedback({
        type: 'success',
        msg: tr(
          lang,
          `تم تسجيل القيد المالي غير القابل للحذف (${txRef}).`,
          `Écriture immuable enregistrée (${txRef}).`
        ),
      });
    } catch (err) {
      setFeedback({ type: 'error', msg: err instanceof Error ? err.message : String(err) });
      handleFirestoreError(err, OperationType.CREATE, `ledgerTransactions/${id}`);
    } finally {
      setSaving(false);
    }
  };

  const handleCreateReversal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !reversalTarget || !reversalReason.trim()) return;
    const id = generateSafeId('tx');
    const txRef = `REV-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
    const inverseSigned = -1 * (reversalTarget.signedAmount || 0);

    setSaving(true);
    setFeedback(null);
    try {
      await setDoc(doc(db, 'ledgerTransactions', id), {
        id,
        txRef,
        type: 'reversal',
        amount: reversalTarget.amount,
        signedAmount: inverseSigned,
        category: 'reversal',
        description: `عكس القيد ${reversalTarget.txRef}: ${reversalReason.trim()}`.slice(0, 500),
        paymentMethod: 'adjustment',
        reversesTransactionId: reversalTarget.id,
        reversalReason: reversalReason.trim().slice(0, 500),
        recordedBy: profile.uid,
        recordedByName: profile.displayName.slice(0, 120),
        transactionDate: todayIso(),
        createdAt: serverTimestamp(),
      });

      await logActivity(
        profile,
        'ledger_reversal',
        'ledgerTransactions',
        id,
        `إنشاء قيد عكسي للقيد ${reversalTarget.txRef}`,
        `Contre-passation de l’écriture ${reversalTarget.txRef}`
      );

      setReversalTarget(null);
      setReversalReason('');
      setFeedback({
        type: 'success',
        msg: tr(
          lang,
          `تم تسجيل القيد العكسي الموثق (${txRef}) مع بقاء القيد الأصلي محفوظاً.`,
          `Contre-passation enregistrée (${txRef}). L’écriture originale reste archivée.`
        ),
      });
    } catch (err) {
      setFeedback({ type: 'error', msg: err instanceof Error ? err.message : String(err) });
      handleFirestoreError(err, OperationType.CREATE, `ledgerTransactions/${id}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <LuxuryBanner
        compact
        image={TRAVEL_MEDIA.hotel}
        kicker={tr(lang, 'الرقابة المالية المحكمة', 'Contrôle financier centralisé')}
        title={tr(lang, 'الصندوق المركزي والدفتر المحاسبي', 'Caisse centrale et grand livre')}
        subtitle={tr(
          lang,
          'إدارة المداخيل والمصاريف والديون ضمن سجل مالي محمي يوثّق كل عملية باسم الموظف المسؤول.',
          'Suivez recettes, dépenses, remboursements et créances dans un registre immuable et traçable.'
        )}
        action={
          <Button variant="brass" size="lg" onClick={() => setModalOpen(true)}>
            <Plus className="w-5 h-5" />
            {tr(lang, 'تسجيل عملية مالية', 'Nouvelle opération')}
          </Button>
        }
      />

      {/* Separated Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-5">
        <div className="tv-wine-surface rounded-3xl p-6 text-[#FAF5EE] shadow-lg flex flex-col justify-between min-h-[146px]">
          <span className="text-[14px] font-medium text-[#E8CDD0]">
            {tr(lang, 'رصيد الصندوق الفعلي', 'Solde caisse')}
          </span>
          <AnimatedNumber
            value={summary.cashBalance}
            formatter={(n) => formatDzd(n, lang)}
            className="font-mono text-2xl xl:text-[26px] font-bold text-[#D8BE90] mt-3 block"
          />
          <span className="text-[13px] text-[#E8CDD0]/80 mt-2">
            {tr(lang, `${ledger.length} قيد موثق`, `${ledger.length} écritures`)}
          </span>
        </div>

        <div className="tv-card rounded-3xl p-6 flex flex-col justify-between min-h-[146px]">
          <span className="text-[14px] font-medium text-[#6C5356]">
            {tr(lang, 'المداخيل المحققة', 'Recettes vérifiées')}
          </span>
          <AnimatedNumber
            value={summary.revenue}
            formatter={(n) => formatDzd(n, lang)}
            className="font-mono text-2xl font-bold text-[#14532D] mt-3 block"
          />
          <span className="text-[13px] text-[#6C5356] mt-2">
            {tr(lang, 'دفعات معتمدة فقط', 'Encaissements validés')}
          </span>
        </div>

        <div className="tv-card rounded-3xl p-6 flex flex-col justify-between min-h-[146px]">
          <span className="text-[14px] font-medium text-[#6C5356]">
            {tr(lang, 'المصاريف والاستردادات', 'Dépenses & remb.')}
          </span>
          <AnimatedNumber
            value={summary.expenses + summary.refunds}
            formatter={(n) => formatDzd(n, lang)}
            className="font-mono text-2xl font-bold text-[#7F1D1D] mt-3 block"
          />
          <span className="text-[13px] text-[#6C5356] mt-2">
            {tr(lang, 'مفصولة عن الإيرادات', 'Séparées des recettes')}
          </span>
        </div>

        <div className="tv-card rounded-3xl p-6 flex flex-col justify-between min-h-[146px]">
          <span className="text-[14px] font-medium text-[#6C5356]">
            {tr(lang, 'صافي الربح الفعلي', 'Bénéfice net')}
          </span>
          <AnimatedNumber
            value={summary.netProfit}
            formatter={(n) => formatDzd(n, lang)}
            className="font-mono text-2xl font-bold text-[#630A13] mt-3 block"
          />
          <span className="text-[13px] text-[#6C5356] mt-2">
            {tr(lang, 'بعد خصم التكاليف', 'Après déduction des charges')}
          </span>
        </div>

        <div className="tv-card rounded-3xl p-6 flex flex-col justify-between min-h-[146px]">
          <span className="text-[14px] font-medium text-[#6C5356]">
            {tr(lang, 'ذمم الزبائن المتبقية', 'Créances clients')}
          </span>
          <AnimatedNumber
            value={summary.customerReceivables}
            formatter={(n) => formatDzd(n, lang)}
            className="font-mono text-2xl font-bold text-[#78350F] mt-3 block"
          />
          <span className="text-[13px] text-[#6C5356] mt-2">
            {summary.supplierDebts > 0
              ? tr(lang, `الموردون: ${formatDzd(summary.supplierDebts, lang)}`, `Fourn. : ${formatDzd(summary.supplierDebts, lang)}`)
              : tr(lang, 'مستحقات قيد التحصيل', 'À encaisser')}
          </span>
        </div>
      </div>

      {/* Immutability Notice */}
      <div className="flex items-start gap-4 px-6 py-4 bg-[#FAF5EE] border border-[#E2D6C8] rounded-2xl text-[14.5px] text-[#482E31]">
        <div className="w-10 h-10 rounded-xl bg-[#F6ECEE] text-[#630A13] flex items-center justify-center shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div className="leading-relaxed">
          <p className="font-semibold text-[#1C080A]">
            {tr(lang, 'حماية محاسبية كاملة للعمليات المالية', 'Protection comptable immuable')}
          </p>
          <p className="text-[14px] text-[#6C5356] mt-0.5">
            {tr(
              lang,
              'يُمنع الحذف أو التعديل الصامت لأي قيد في الصندوق المركزي، ويتم أي تصحيح عبر قيد عكسي موثق يحمل اسم الموظف والسبب.',
              'Aucune suppression ou modification silencieuse n’est autorisée. Toute correction s’effectue par contre-passation documentée.'
            )}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white border border-[#E8DFD5] rounded-2xl shadow-sm">
          {(['all', 'income', 'expense', 'refund', 'supplier_debt', 'reversal'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilterType(t)}
              className={`px-4 py-2 text-[14px] font-semibold rounded-xl cursor-pointer transition-all ${
                filterType === t
                  ? 'bg-[#630A13] text-[#FAF5EE] shadow-sm'
                  : 'text-[#6C5356] hover:text-[#1C080A] hover:bg-[#F5EFE8]'
              }`}
            >
              {t === 'all' ? tr(lang, 'الكل', 'Toutes') : LEDGER_TYPE_LABELS[t][lang]}
            </button>
          ))}
        </div>
        <span className="text-[14px] font-medium text-[#6C5356] tabular-nums">
          {tr(lang, `${filtered.length} عملية ظاهرة`, `${filtered.length} écritures affichées`)}
        </span>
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
          icon={Landmark}
          image={TRAVEL_MEDIA.hotel}
          title={tr(lang, 'الصندوق المركزي فارغ حالياً', 'Aucune écriture en caisse')}
          description={tr(
            lang,
            'تُضاف المداخيل تلقائياً عند اعتماد وصولات CCP و BaridiMob، ويمكنك تسجيل المصاريف والاستردادات والديون مباشرة من هنا.',
            'Les recettes entrent lors de la validation des reçus CCP/BaridiMob. Enregistrez vos dépenses, remboursements et dettes ici.'
          )}
          actionLabel={tr(lang, 'تسجيل أول عملية', 'Saisir une opération')}
          onAction={() => setModalOpen(true)}
        />
      ) : (
        <>
          {/* Mobile Rich Cards */}
          <div className="md:hidden space-y-4">
            {filtered.map((tx) => {
              const tone =
                tx.type === 'income'
                  ? 'success'
                  : tx.type === 'expense' || tx.type === 'refund'
                    ? 'danger'
                    : tx.type === 'reversal'
                      ? 'warning'
                      : 'neutral';
              return (
                <div key={tx.id} className="tv-card rounded-2xl p-5 space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-[13px] font-semibold text-[#630A13]">{tx.txRef}</p>
                      <p className="font-mono text-[13px] text-[#6C5356]">{tx.transactionDate}</p>
                    </div>
                    <StatusText tone={tone} label={LEDGER_TYPE_LABELS[tx.type]?.[lang] || tx.type} />
                  </div>
                  <p className="text-[15px] font-medium text-[#1C080A] leading-snug">{tx.description}</p>
                  <div className="flex items-center justify-between text-[13.5px] text-[#6C5356] pt-3 border-t border-[#EFE8E0]">
                    <span>
                      {PAYMENT_METHOD_LABELS[tx.paymentMethod]?.[lang] || tx.paymentMethod} · {tx.recordedByName}
                    </span>
                    <span
                      className={`font-mono tabular-nums text-[16px] font-bold ${
                        tx.signedAmount > 0
                          ? 'text-[#14532D]'
                          : tx.signedAmount < 0
                            ? 'text-[#7F1D1D]'
                            : 'text-[#78350F]'
                      }`}
                    >
                      {tx.signedAmount > 0 ? '+' : ''}
                      {formatDzd(tx.signedAmount || tx.amount, lang)}
                    </span>
                  </div>
                  {tx.type !== 'reversal' && (
                    <div className="pt-1">
                      <Button
                        size="sm"
                        variant="secondary"
                        className="w-full"
                        onClick={() => {
                          setReversalTarget(tx);
                          setReversalReason('');
                        }}
                      >
                        <RotateCcw className="w-4 h-4" />
                        {tr(lang, 'إنشاء قيد عكسي', 'Contre-passer')}
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop Luxury Table */}
          <div className="hidden md:block tv-card rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-[15px]">
                <thead className="bg-[#FAF5EE] text-[13.5px] text-[#6C5356] border-b border-[#E8DFD5]">
                  <tr>
                    <th className="text-start font-semibold px-6 py-4">{tr(lang, 'المرجع / التاريخ', 'Réf / Date')}</th>
                    <th className="text-start font-semibold px-6 py-4">{tr(lang, 'النوع', 'Type')}</th>
                    <th className="text-start font-semibold px-6 py-4">{tr(lang, 'البيان', 'Description')}</th>
                    <th className="text-start font-semibold px-6 py-4">{tr(lang, 'الوسيلة', 'Méthode')}</th>
                    <th className="text-start font-semibold px-6 py-4">{tr(lang, 'الموظف', 'Auteur')}</th>
                    <th className="text-end font-semibold px-6 py-4">{tr(lang, 'المبلغ', 'Montant')}</th>
                    <th className="text-end font-semibold px-6 py-4">{tr(lang, 'تصحيح', 'Corriger')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8E0]">
                  {filtered.map((tx) => {
                    const tone =
                      tx.type === 'income'
                        ? 'success'
                        : tx.type === 'expense' || tx.type === 'refund'
                          ? 'danger'
                          : tx.type === 'reversal'
                            ? 'warning'
                            : 'neutral';
                    return (
                      <tr key={tx.id} className="hover:bg-[#FAF5EE]/70 transition-colors">
                        <td className="px-6 py-4">
                          <p className="font-mono text-[14px] font-semibold text-[#1C080A]">{tx.txRef}</p>
                          <p className="font-mono text-[13px] text-[#6C5356] mt-0.5">{tx.transactionDate}</p>
                        </td>
                        <td className="px-6 py-4">
                          <StatusText tone={tone} label={LEDGER_TYPE_LABELS[tx.type]?.[lang] || tx.type} />
                        </td>
                        <td className="px-6 py-4 max-w-sm">
                          <p className="text-[#1C080A] font-medium truncate">{tx.description}</p>
                          {tx.bookingRef && (
                            <p className="font-mono text-[13px] text-[#6C5356] mt-0.5">{tx.bookingRef}</p>
                          )}
                        </td>
                        <td className="px-6 py-4 text-[14px] text-[#482E31]">
                          {PAYMENT_METHOD_LABELS[tx.paymentMethod]?.[lang] || tx.paymentMethod}
                        </td>
                        <td className="px-6 py-4 text-[14px] text-[#482E31] font-medium">{tx.recordedByName}</td>
                        <td className="px-6 py-4 text-end font-mono tabular-nums text-[16px] font-bold">
                          <span
                            className={
                              tx.signedAmount > 0
                                ? 'text-[#14532D]'
                                : tx.signedAmount < 0
                                  ? 'text-[#7F1D1D]'
                                  : 'text-[#78350F]'
                            }
                          >
                            {tx.signedAmount > 0 ? '+' : ''}
                            {formatDzd(tx.signedAmount || tx.amount, lang)}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-end">
                          {tx.type !== 'reversal' && (
                            <button
                              type="button"
                              onClick={() => {
                                setReversalTarget(tx);
                                setReversalReason('');
                              }}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13.5px] font-semibold text-[#78350F] bg-[#FFFBEB] hover:bg-[#FEF3C7] rounded-xl cursor-pointer transition-colors"
                              title={tr(lang, 'إنشاء قيد عكسي', 'Contre-passer')}
                            >
                              <RotateCcw className="w-4 h-4" />
                              <span>{tr(lang, 'عكس', 'Inverser')}</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Record Transaction Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={tr(lang, 'تسجيل عملية في الصندوق المركزي', 'Nouvelle opération de caisse')}
        subtitle={tr(lang, 'يُسجّل القيد بشكل دائم مع اسم الموظف المسؤول.', 'Écriture définitive associée à votre compte.')}
      >
        <form onSubmit={(e) => void handleRecordTx(e)} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <Field label={tr(lang, 'نوع العملية', 'Type d’opération')} required>
              <select
                className={inputClass}
                value={txType}
                onChange={(e) => setTxType(e.target.value as LedgerType)}
              >
                <option value="expense">{LEDGER_TYPE_LABELS.expense[lang]}</option>
                <option value="income">{LEDGER_TYPE_LABELS.income[lang]}</option>
                <option value="refund">{LEDGER_TYPE_LABELS.refund[lang]}</option>
                <option value="supplier_debt">{LEDGER_TYPE_LABELS.supplier_debt[lang]}</option>
                <option value="customer_debt">{LEDGER_TYPE_LABELS.customer_debt[lang]}</option>
                <option value="correction">{LEDGER_TYPE_LABELS.correction[lang]}</option>
              </select>
            </Field>
            <Field label={tr(lang, 'المبلغ (د.ج)', 'Montant (DA)')} required>
              <input
                type="number"
                min={1}
                className={`${inputClass} font-mono tabular-nums`}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <Field label={tr(lang, 'وسيلة الدفع', 'Méthode')}>
              <select
                className={inputClass}
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(
                    e.target.value as 'ccp' | 'baridimob' | 'cash' | 'bank' | 'adjustment'
                  )
                }
              >
                <option value="cash">{PAYMENT_METHOD_LABELS.cash[lang]}</option>
                <option value="ccp">{PAYMENT_METHOD_LABELS.ccp[lang]}</option>
                <option value="baridimob">{PAYMENT_METHOD_LABELS.baridimob[lang]}</option>
                <option value="bank">{PAYMENT_METHOD_LABELS.bank[lang]}</option>
                <option value="adjustment">{PAYMENT_METHOD_LABELS.adjustment[lang]}</option>
              </select>
            </Field>
            <Field label={tr(lang, 'التاريخ', 'Date')} required>
              <input
                type="date"
                className={`${inputClass} font-mono`}
                value={transactionDate}
                onChange={(e) => setTransactionDate(e.target.value)}
                required
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <Field label={tr(lang, 'البند / الفئة', 'Catégorie')}>
              <input
                className={inputClass}
                placeholder={tr(lang, 'مثال: إيجار، فندق، تذاكر...', 'Ex: Loyer, Hôtel, Vols...')}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                maxLength={80}
              />
            </Field>
            <Field label={tr(lang, 'اسم المورد (اختياري)', 'Fournisseur (optionnel)')}>
              <input
                className={inputClass}
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                maxLength={140}
              />
            </Field>
          </div>

          <Field label={tr(lang, 'البيان التفصيلي', 'Description')} required>
            <textarea
              className={inputClass}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              maxLength={500}
            />
          </Field>

          <div className="flex items-center justify-end gap-3 pt-5 border-t border-[#E8DFD5]">
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)}>
              {tr(lang, 'إلغاء', 'Annuler')}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? tr(lang, 'جاري التسجيل...', 'Enregistrement...') : tr(lang, 'تسجيل القيد', 'Enregistrer')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Documented Reversal Modal */}
      <Modal
        open={!!reversalTarget}
        onClose={() => setReversalTarget(null)}
        title={tr(lang, 'إنشاء قيد عكسي موثق', 'Contre-passation documentée')}
        subtitle={
          reversalTarget
            ? `${reversalTarget.txRef} · ${formatDzd(reversalTarget.amount, lang)}`
            : undefined
        }
      >
        {reversalTarget && (
          <form onSubmit={(e) => void handleCreateReversal(e)} className="space-y-5">
            <p className="text-[15px] text-[#482E31] leading-relaxed bg-[#FAF5EE] border border-[#E2D6C8] rounded-2xl p-5">
              {tr(
                lang,
                'سيبقى القيد الأصلي محفوظاً في سجل المراجعة، وسيتم تسجيل قيد عكسي جديد يلغي أثره المالي باسمك وتاريخ اليوم.',
                "L'écriture initiale demeure archivée dans le journal. Une nouvelle contre-passation annulera son effet financier sous votre nom."
              )}
            </p>
            <Field label={tr(lang, 'سبب القيد العكسي', 'Motif obligatoire')} required>
              <textarea
                className={inputClass}
                rows={3}
                value={reversalReason}
                onChange={(e) => setReversalReason(e.target.value)}
                required
                maxLength={500}
              />
            </Field>
            <div className="flex items-center justify-end gap-3 pt-5 border-t border-[#E8DFD5]">
              <Button variant="secondary" type="button" onClick={() => setReversalTarget(null)}>
                {tr(lang, 'إلغاء', 'Annuler')}
              </Button>
              <Button type="submit" variant="danger" disabled={saving}>
                {saving ? tr(lang, 'جاري التنفيذ...', 'En cours...') : tr(lang, 'تأكيد القيد العكسي', 'Confirmer')}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
