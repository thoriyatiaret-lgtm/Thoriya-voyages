import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Printer } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { StaffAgencyData } from '../../hooks/useAgencyData';
import { exportToCsv } from '../../lib/activity';
import { formatDzd, todayIso } from '../../lib/firebase';
import { DEFAULT_SERVICE_CATEGORIES, tr } from '../../lib/i18n';
import { TRAVEL_MEDIA } from '../../lib/media';
import { AnimatedNumber, LuxuryBanner } from '../ui/MotionPrimitives';
import { Button } from '../ui/Primitives';

type Period = 'daily' | 'monthly' | 'yearly';

export function ReportsView({ data }: { data: StaffAgencyData }) {
  const { lang } = useAuth();
  const [period, setPeriod] = useState<Period>('monthly');
  const today = todayIso();

  const matchesPeriod = (dateStr: string | undefined) => {
    if (!dateStr) return false;
    if (period === 'daily') return dateStr === today;
    if (period === 'monthly') return dateStr.slice(0, 7) === today.slice(0, 7);
    return dateStr.slice(0, 4) === today.slice(0, 4);
  };

  const report = useMemo(() => {
    const periodLedger = data.ledger.filter((t) => matchesPeriod(t.transactionDate));
    let revenue = 0;
    let expenses = 0;
    let refunds = 0;
    let customerDebtTx = 0;
    let supplierDebtTx = 0;

    periodLedger.forEach((t) => {
      if (t.type === 'income') revenue += t.amount;
      else if (t.type === 'expense') expenses += t.amount;
      else if (t.type === 'refund') refunds += t.amount;
      else if (t.type === 'customer_debt') customerDebtTx += t.amount;
      else if (t.type === 'supplier_debt') supplierDebtTx += t.amount;
      else if (t.type === 'correction' || t.type === 'reversal') {
        if (t.signedAmount >= 0) revenue += t.signedAmount;
        else expenses += Math.abs(t.signedAmount);
      }
    });

    const netProfit = revenue - expenses - refunds;

    const categoryMap = new Map<string, { name: string; bookings: number; value: number; collected: number }>();
    const cats = data.categories.length > 0 ? data.categories : DEFAULT_SERVICE_CATEGORIES;

    data.bookings.forEach((b) => {
      if (b.status === 'cancelled') return;
      const cat = cats.find((c) => c.id === b.categoryId);
      const label = cat ? tr(lang, cat.nameAr, cat.nameFr) : tr(lang, 'أخرى', 'Autres');
      const cur = categoryMap.get(b.categoryId || 'other') || {
        name: label,
        bookings: 0,
        value: 0,
        collected: 0,
      };
      cur.bookings += 1;
      cur.value += b.totalAmount || 0;
      cur.collected += b.paidAmount || 0;
      categoryMap.set(b.categoryId || 'other', cur);
    });

    const outstandingCustomers = data.bookings
      .filter((b) => b.status !== 'cancelled' && (b.remainingBalance || 0) > 0)
      .sort((a, b) => b.remainingBalance - a.remainingBalance);

    const employeeMap = new Map<string, { name: string; actions: number }>();
    data.activityLogs.forEach((l) => {
      const cur = employeeMap.get(l.actorUid) || { name: l.actorName, actions: 0 };
      cur.actions += 1;
      employeeMap.set(l.actorUid, cur);
    });

    return {
      periodLedger,
      revenue,
      expenses,
      refunds,
      netProfit,
      customerDebtTx,
      supplierDebtTx,
      categoryRows: Array.from(categoryMap.values()),
      outstandingCustomers,
      employeeRows: Array.from(employeeMap.values()).sort((a, b) => b.actions - a.actions),
    };
  }, [data, period, lang, today]);

  const maxEmployeeActions = Math.max(1, ...report.employeeRows.map((e) => e.actions));

  const handleExportCsv = () => {
    exportToCsv(
      `thoriya-voyages-report-${period}-${today}.csv`,
      ['Ref', 'Date', 'Type', 'Category', 'Description', 'Method', 'Author', 'SignedAmount_DZD'],
      report.periodLedger.map((tx) => [
        tx.txRef,
        tx.transactionDate,
        tx.type,
        tx.category,
        tx.description,
        tx.paymentMethod,
        tx.recordedByName,
        tx.signedAmount,
      ])
    );
  };

  return (
    <div className="space-y-8">
      <div className="no-print">
        <LuxuryBanner
          compact
          image={TRAVEL_MEDIA.djanet}
          kicker={tr(lang, 'التحليلات والأداء المالي', 'Analyses et performance')}
          title={tr(lang, 'التقارير الدورية للوكالة', 'Rapports financiers périodiques')}
          subtitle={tr(
            lang,
            'ملخص شامل للإيرادات، التكاليف، صافي الأرباح، وأداء كل خدمة سفر.',
            'Vue consolidée des recettes, charges, bénéfices nets et encaissements par service.'
          )}
          action={
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="brass" onClick={handleExportCsv}>
                <Download className="w-4 h-4" />
                {tr(lang, 'تصدير CSV', 'Exporter CSV')}
              </Button>
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer className="w-4 h-4" />
                {tr(lang, 'طباعة التقرير', 'Imprimer')}
              </Button>
            </div>
          }
        />
      </div>

      {/* Period Selector */}
      <div className="flex items-center justify-between gap-4 no-print">
        <div className="inline-flex items-center gap-1.5 p-1.5 bg-white border border-[#E8DFD5] rounded-2xl shadow-sm">
          {([
            ['daily', tr(lang, 'يومي', 'Journalier')],
            ['monthly', tr(lang, 'شهري', 'Mensuel')],
            ['yearly', tr(lang, 'سنوي', 'Annuel')],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPeriod(id)}
              className={`px-5 py-2.5 text-[14.5px] font-semibold rounded-xl cursor-pointer transition-all ${
                period === id
                  ? 'bg-[#630A13] text-[#FAF5EE] shadow-sm'
                  : 'text-[#6C5356] hover:text-[#1C080A] hover:bg-[#F5EFE8]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="text-[14px] text-[#6C5356] font-mono tabular-nums">
          {today}
        </span>
      </div>

      {/* Period Financial Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="tv-card rounded-3xl p-7">
          <span className="block text-[14px] font-medium text-[#6C5356] mb-3">
            {tr(lang, 'إيرادات الفترة', 'Recettes période')}
          </span>
          <AnimatedNumber
            value={report.revenue}
            formatter={(n) => formatDzd(n, lang)}
            className="font-mono text-2xl xl:text-3xl font-bold text-[#14532D]"
          />
        </div>
        <div className="tv-card rounded-3xl p-7">
          <span className="block text-[14px] font-medium text-[#6C5356] mb-3">
            {tr(lang, 'مصاريف الفترة', 'Dépenses période')}
          </span>
          <AnimatedNumber
            value={report.expenses}
            formatter={(n) => formatDzd(n, lang)}
            className="font-mono text-2xl xl:text-3xl font-bold text-[#7F1D1D]"
          />
        </div>
        <div className="tv-card rounded-3xl p-7">
          <span className="block text-[14px] font-medium text-[#6C5356] mb-3">
            {tr(lang, 'الاستردادات', 'Remboursements')}
          </span>
          <AnimatedNumber
            value={report.refunds}
            formatter={(n) => formatDzd(n, lang)}
            className="font-mono text-2xl xl:text-3xl font-bold text-[#78350F]"
          />
        </div>
        <div className="tv-wine-surface rounded-3xl p-7 text-[#FAF5EE] shadow-lg">
          <span className="block text-[14px] font-medium text-[#E8CDD0] mb-3">
            {tr(lang, 'صافي الربح الفعلي', 'Bénéfice net réel')}
          </span>
          <AnimatedNumber
            value={report.netProfit}
            formatter={(n) => formatDzd(n, lang)}
            className="font-mono text-2xl xl:text-3xl font-bold text-[#D8BE90]"
          />
        </div>
      </div>

      {/* Service Profitability Chart */}
      <div className="tv-card rounded-3xl p-7 lg:p-9">
        <div className="mb-7">
          <h3 className="font-display text-3xl font-bold text-[#1C080A]">
            {tr(lang, 'أداء الخدمات والحجوزات حسب الفئة', 'Performance par catégorie de service')}
          </h3>
          <p className="text-[15px] text-[#6C5356] mt-1.5">
            {tr(lang, 'إجمالي قيمة الحجوزات مقارنة بالمبالغ المحصّلة فعلياً.', 'Montant réservé vs encaissé par service.')}
          </p>
        </div>

        {report.categoryRows.length === 0 ? (
          <div className="py-14 text-center text-[15px] text-[#6C5356]">
            {tr(lang, 'لا توجد بيانات حجوزات لتحليلها بعد.', 'Aucune donnée de réservation à analyser.')}
          </div>
        ) : (
          <div className="h-[320px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.categoryRows} barGap={10}>
                <defs>
                  <linearGradient id="tvBrassBar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#D8BE90" />
                    <stop offset="100%" stopColor="#B8935A" />
                  </linearGradient>
                  <linearGradient id="tvWineBar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8C111C" />
                    <stop offset="100%" stopColor="#4A070D" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE8E0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 13, fill: '#6C5356' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#6C5356' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value: unknown) => formatDzd(Number(value), lang)}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E8DFD5',
                    borderRadius: '14px',
                    fontSize: '13px',
                    boxShadow: '0 12px 30px -12px rgba(26,2,4,0.18)',
                  }}
                />
                <Bar dataKey="value" name={tr(lang, 'إجمالي الحجوزات', 'Réservé')} fill="url(#tvBrassBar)" radius={[8, 8, 0, 0]} maxBarSize={44} />
                <Bar dataKey="collected" name={tr(lang, 'المحصّل', 'Encaissé')} fill="url(#tvWineBar)" radius={[8, 8, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Outstanding Balances + Employee Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 tv-card rounded-3xl overflow-hidden">
          <div className="px-7 py-5 border-b border-[#EFE8E0] flex items-center justify-between">
            <h3 className="font-display text-2xl lg:text-3xl font-bold text-[#1C080A]">
              {tr(lang, 'الأرصدة المتبقية للتحصيل', 'Soldes restants à encaisser')}
            </h3>
            <span className="text-[14px] text-[#6C5356] tabular-nums">
              {report.outstandingCustomers.length}
            </span>
          </div>
          {report.outstandingCustomers.length === 0 ? (
            <div className="p-10 text-center text-[15px] text-[#6C5356]">
              {tr(lang, 'لا توجد مستحقات معلقة حالياً.', 'Aucun solde en attente.')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[15px]">
                <thead className="bg-[#FAF5EE] text-[13.5px] text-[#6C5356] border-b border-[#E8DFD5]">
                  <tr>
                    <th className="text-start font-semibold px-6 py-4">{tr(lang, 'الزبون', 'Client')}</th>
                    <th className="text-start font-semibold px-6 py-4">{tr(lang, 'الحجز', 'Réf')}</th>
                    <th className="text-end font-semibold px-6 py-4">{tr(lang, 'المتبقي', 'Reste dû')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8E0]">
                  {report.outstandingCustomers.slice(0, 15).map((b) => (
                    <tr key={b.id} className="hover:bg-[#FAF5EE]/60 transition-colors">
                      <td className="px-6 py-4 font-semibold text-[#1C080A]">{b.customerName}</td>
                      <td className="px-6 py-4 font-mono text-[13.5px] text-[#6C5356]">{b.bookingRef}</td>
                      <td className="px-6 py-4 text-end font-mono tabular-nums font-bold text-[#630A13]">
                        {formatDzd(b.remainingBalance, lang)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 tv-card rounded-3xl overflow-hidden">
          <div className="px-7 py-5 border-b border-[#EFE8E0]">
            <h3 className="font-display text-2xl lg:text-3xl font-bold text-[#1C080A]">
              {tr(lang, 'ملخص نشاط الفريق', 'Activité de l’équipe')}
            </h3>
          </div>
          {report.employeeRows.length === 0 ? (
            <div className="p-10 text-center text-[15px] text-[#6C5356]">
              {tr(lang, 'لا توجد سجلات نشاط بعد.', 'Aucune activité enregistrée.')}
            </div>
          ) : (
            <ul className="divide-y divide-[#EFE8E0]">
              {report.employeeRows.map((emp) => {
                const pct = Math.max(8, Math.round((emp.actions / maxEmployeeActions) * 100));
                return (
                  <li key={emp.name} className="px-7 py-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[15.5px] font-bold text-[#1C080A]">{emp.name}</span>
                      <span className="font-mono tabular-nums text-[14px] font-semibold text-[#630A13]">
                        {emp.actions} {tr(lang, 'عملية', 'opérations')}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#EFE8E0] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#630A13] to-[#B8935A] transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
