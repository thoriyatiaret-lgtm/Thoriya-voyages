import React, { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Bell,
  CalendarClock,
  ClipboardList,
  CreditCard,
  FileCheck2,
  Inbox,
  MoonStar,
  PlaneTakeoff,
  Plus,
  Star,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { StaffAgencyData } from '../../hooks/useAgencyData';
import { formatDzd, todayIso } from '../../lib/firebase';
import { BOOKING_STATUS_LABELS, tr } from '../../lib/i18n';
import { TRAVEL_MEDIA } from '../../lib/media';
import type { AppModule } from '../../types/models';
import { AnimatedNumber, LUXE_EASE, LuxuryBanner } from '../ui/MotionPrimitives';
import { Button, StatusText } from '../ui/Primitives';

export function DashboardView({
  data,
  onNavigate,
}: {
  data: StaffAgencyData;
  onNavigate: (mod: AppModule) => void;
}) {
  const { lang, profile } = useAuth();
  const reduced = useReducedMotion();
  const today = todayIso();

  const metrics = useMemo(() => {
    const activeBookings = data.bookings.filter((b) => b.status !== 'cancelled');
    const upcomingTrips = activeBookings
      .filter((b) => b.travelDate >= today)
      .sort((a, b) => a.travelDate.localeCompare(b.travelDate));

    let verifiedRevenue = 0;
    let totalExpenses = 0;
    let totalRefunds = 0;
    let supplierDebts = 0;

    data.ledger.forEach((tx) => {
      if (tx.type === 'income') verifiedRevenue += tx.amount;
      else if (tx.type === 'expense') totalExpenses += tx.amount;
      else if (tx.type === 'refund') totalRefunds += tx.amount;
      else if (tx.type === 'supplier_debt') supplierDebts += tx.amount;
      else if (tx.type === 'reversal' || tx.type === 'correction') {
        if (tx.signedAmount >= 0) verifiedRevenue += tx.signedAmount;
        else totalExpenses += Math.abs(tx.signedAmount);
      }
    });

    const netProfit = verifiedRevenue - totalExpenses - totalRefunds;
    const customerDebts = activeBookings.reduce(
      (sum, b) => sum + (b.remainingBalance || 0),
      0
    );
    const pendingPayments = data.payments.filter((p) => p.status === 'pending');
    const unreadNotifications = data.notifications.filter((n) => !n.read).length;

    return {
      totalCustomers: data.customers.length,
      activeBookingsCount: activeBookings.length,
      upcomingTrips,
      verifiedRevenue,
      totalExpenses,
      totalRefunds,
      netProfit,
      customerDebts,
      supplierDebts,
      pendingPayments,
      unreadNotifications,
      publishedOffers: data.offers.filter((o) => o.status === 'published').length,
    };
  }, [data, today]);

  const opsStrip = useMemo(() => {
    const reqs = data.serviceRequests;
    const todayReqs = reqs.filter((r) => {
      const ts = r.createdAt?.toDate?.();
      return ts ? ts.toISOString().slice(0, 10) === today : false;
    }).length;
    const newReqs = reqs.filter((r) => r.status === 'new').length;
    const inProgressReqs = reqs.filter((r) =>
      ['reviewing', 'contacted', 'awaiting_info', 'quoted', 'awaiting_payment'].includes(r.status)
    ).length;
    const flightReqs = reqs.filter((r) => r.serviceType === 'flights').length;
    const hotelReqs = reqs.filter((r) => r.serviceType === 'hotels').length;
    const visaReqs = reqs.filter((r) => r.serviceType === 'visas').length;
    const umrahReqs = reqs.filter(
      (r) => r.serviceType === 'umrah' || r.serviceType === 'hajj'
    ).length;
    const pendingRevs = data.serviceReviews.filter((r) => r.status === 'pending').length;

    return [
      { label: tr(lang, 'طلبات اليوم', 'Aujourd’hui'), value: todayReqs, target: 'requests' as AppModule, Icon: CalendarClock },
      { label: tr(lang, 'طلبات جديدة', 'Nouvelles'), value: newReqs, target: 'requests' as AppModule, Icon: Inbox, highlight: newReqs > 0 },
      { label: tr(lang, 'قيد المعالجة', 'En cours'), value: inProgressReqs, target: 'requests' as AppModule, Icon: ClipboardList },
      { label: tr(lang, 'العمرة والحج', 'Omra & Hajj'), value: umrahReqs, target: 'requests' as AppModule, Icon: MoonStar },
      { label: tr(lang, 'الطيران', 'Vols'), value: flightReqs, target: 'requests' as AppModule, Icon: PlaneTakeoff },
      { label: tr(lang, 'الفنادق', 'Hôtels'), value: hotelReqs, target: 'requests' as AppModule, Icon: BedDouble },
      { label: tr(lang, 'التأشيرات', 'Visas'), value: visaReqs, target: 'requests' as AppModule, Icon: FileCheck2 },
      { label: tr(lang, 'تقييمات جديدة', 'Avis à valider'), value: pendingRevs, target: 'experiences' as AppModule, Icon: Star, highlight: pendingRevs > 0 },
    ];
  }, [data.serviceRequests, data.serviceReviews, lang, today]);

  const monthlyChartData = useMemo(() => {
    const map = new Map<string, { month: string; revenue: number; expenses: number }>();
    data.ledger.forEach((tx) => {
      const m = (tx.transactionDate || today).slice(0, 7);
      const existing = map.get(m) || { month: m, revenue: 0, expenses: 0 };
      if (tx.type === 'income' || (tx.type === 'correction' && tx.signedAmount > 0)) {
        existing.revenue += Math.abs(tx.signedAmount || tx.amount);
      } else if (tx.type === 'expense' || tx.type === 'refund') {
        existing.expenses += Math.abs(tx.signedAmount || tx.amount);
      }
      map.set(m, existing);
    });
    return Array.from(map.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-6);
  }, [data.ledger, today]);

  const DirArrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-8">
      {/* Executive Welcome Banner */}
      <LuxuryBanner
        compact
        image={TRAVEL_MEDIA.kaabaArch}
        kicker={tr(lang, 'ثريا للأسفار والسياحة · تيارت', 'THORIYA VOYAGES · Tiaret')}
        title={tr(
          lang,
          `أهلاً بك، ${profile?.displayName || 'الإدارة'}`,
          `Bienvenue, ${profile?.displayName || 'Direction'}`
        )}
        subtitle={tr(
          lang,
          'متابعة فورية للطلبات الواردة، الإيصالات قيد المراجعة، وحركة الصندوق المركزي',
          'Suivi en temps réel des demandes, reçus à valider et flux de caisse centrale'
        )}
        action={
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="brass" size="md" onClick={() => onNavigate('offers')}>
              <Plus className="w-4 h-4" strokeWidth={2.2} />
              {tr(lang, 'إضافة عرض', 'Nouvelle offre')}
            </Button>
            <Button
              variant="secondary"
              size="md"
              className="bg-white/10 text-[#FAF5EE] border-white/25 hover:bg-white/20"
              onClick={() => onNavigate('bookings')}
            >
              {tr(lang, 'إنشاء حجز', 'Réserver')}
            </Button>
          </div>
        }
      />

      {/* Sleek Live Incoming Requests Strip (Zero Clutter) */}
      <div className="bg-white border border-[#E5DACD] rounded-[1.5rem] p-2 sm:p-3 shadow-xs">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse lg:divide-x lg:divide-x-reverse divide-[#F0E8E0]">
          {opsStrip.map((item) => {
            const Icon = item.Icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => onNavigate(item.target)}
                className={`p-3.5 rounded-xl text-start transition-colors cursor-pointer group ${
                  item.highlight
                    ? 'bg-[#FDF6E9] hover:bg-[#F9EED8]'
                    : 'hover:bg-[#FAF6F1]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <Icon
                    className={`w-4 h-4 ${
                      item.highlight ? 'text-[#8C111C]' : 'text-[#8E7679] group-hover:text-[#630A13]'
                    }`}
                    strokeWidth={1.75}
                  />
                  <span
                    className={`font-mono text-2xl font-bold leading-none ${
                      item.highlight ? 'text-[#630A13]' : 'text-[#1C080A]'
                    }`}
                  >
                    <AnimatedNumber value={item.value} />
                  </span>
                </div>
                <span className="text-[12px] font-bold text-[#6C5356] block leading-tight truncate">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4 Signature Financial KPI Cards (1 Deep Wine Hero + 3 Ivory) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.34, ease: LUXE_EASE }}
          className="tv-wine-surface text-[#FAF5EE] rounded-[1.75rem] p-7 shadow-[0_20px_48px_-24px_rgba(74,7,13,0.65)] flex flex-col justify-between gap-4 border border-[#D8BE90]/25"
        >
          <div className="flex items-center justify-between">
            <span className="text-[14px] font-semibold text-[#EAD8DA]">
              {tr(lang, 'المداخيل المحققة', 'Revenus vérifiés')}
            </span>
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
              <Wallet className="w-5 h-5 text-[#D8BE90]" strokeWidth={1.75} />
            </div>
          </div>
          <div className="font-mono text-[1.85rem] font-bold text-[#FAF5EE]">
            <AnimatedNumber
              value={metrics.verifiedRevenue}
              formatter={(n) => formatDzd(n, lang)}
            />
          </div>
          <p className="text-[12.5px] text-[#E8CDD0]/80">
            {tr(lang, 'الموثقة في الصندوق المركزي', 'Enregistrés en caisse centrale')}
          </p>
        </motion.div>

        <motion.div
          initial={reduced ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.34, delay: 0.05, ease: LUXE_EASE }}
          className="tv-card rounded-[1.75rem] p-7 flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-[14px] font-semibold text-[#6C5356]">
              {tr(lang, 'صافي الربح الفعلي', 'Bénéfice net réel')}
            </span>
            <div className="w-10 h-10 rounded-xl bg-[#F6ECEE] flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-[#630A13]" strokeWidth={1.75} />
            </div>
          </div>
          <div
            className={`font-mono text-[1.85rem] font-bold ${
              metrics.netProfit >= 0 ? 'text-[#630A13]' : 'text-[#991B1B]'
            }`}
          >
            <AnimatedNumber
              value={metrics.netProfit}
              formatter={(n) => formatDzd(n, lang)}
            />
          </div>
          <p className="text-[12.5px] text-[#6C5356] tabular-nums">
            {tr(lang, 'المصاريف:', 'Dépenses :')}{' '}
            {formatDzd(metrics.totalExpenses + metrics.totalRefunds, lang)}
          </p>
        </motion.div>

        <motion.div
          initial={reduced ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.34, delay: 0.1, ease: LUXE_EASE }}
          className="tv-card rounded-[1.75rem] p-7 flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-[14px] font-semibold text-[#6C5356]">
              {tr(lang, 'مستحقات الزبائن', 'Créances clients')}
            </span>
            <div className="w-10 h-10 rounded-xl bg-[#FDF5E6] flex items-center justify-center">
              <CreditCard className="w-5 h-5 text-[#9A712C]" strokeWidth={1.75} />
            </div>
          </div>
          <div className="font-mono text-[1.85rem] font-bold text-[#78350F]">
            <AnimatedNumber
              value={metrics.customerDebts}
              formatter={(n) => formatDzd(n, lang)}
            />
          </div>
          <p className="text-[12.5px] text-[#6C5356] tabular-nums">
            {tr(lang, 'ديون الموردين:', 'Fournisseurs :')} {formatDzd(metrics.supplierDebts, lang)}
          </p>
        </motion.div>

        <motion.div
          initial={reduced ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.34, delay: 0.15, ease: LUXE_EASE }}
          className="tv-card rounded-[1.75rem] p-7 flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-[14px] font-semibold text-[#6C5356]">
              {tr(lang, 'إيصالات بانتظار المراجعة', 'Reçus en attente')}
            </span>
            <div className="w-10 h-10 rounded-xl bg-[#F6ECEE] flex items-center justify-center">
              <Users className="w-5 h-5 text-[#8C111C]" strokeWidth={1.75} />
            </div>
          </div>
          <div className="font-mono text-[1.85rem] font-bold text-[#1C080A]">
            <AnimatedNumber value={metrics.pendingPayments.length} />
          </div>
          <p className="text-[12.5px] text-[#6C5356] tabular-nums">
            {metrics.activeBookingsCount} {tr(lang, 'حجز نشط', 'réservations')} ·{' '}
            {metrics.totalCustomers} {tr(lang, 'زبون', 'clients')}
          </p>
        </motion.div>
      </div>

      {/* Main Split: Animated Chart + Operational Shortcuts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
        <div className="lg:col-span-8 tv-card rounded-[1.75rem] p-7 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h3 className="font-display text-2xl font-extrabold text-[#1C080A]">
                {tr(lang, 'التدفق المالي الشهري', 'Flux financier mensuel')}
              </h3>
              <p className="text-[14px] text-[#6C5356] mt-0.5">
                {tr(
                  lang,
                  'المداخيل المحققة مقابل المصاريف والاستردادات المسجلة',
                  'Recettes vérifiées face aux dépenses et remboursements'
                )}
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => onNavigate('reports')}>
              <span>{tr(lang, 'التقارير', 'Rapports')}</span>
              <DirArrow className="w-4 h-4" strokeWidth={2} />
            </Button>
          </div>

          {monthlyChartData.length === 0 ? (
            <div className="flex-1 min-h-[280px] rounded-2xl bg-[#FAF6F1] border border-[#EAE1D7] flex flex-col items-center justify-center text-center p-8">
              <div className="w-14 h-14 rounded-2xl bg-[#F6ECEE] text-[#630A13] flex items-center justify-center mb-4">
                <TrendingUp className="w-7 h-7" strokeWidth={1.75} />
              </div>
              <p className="font-display text-2xl font-extrabold text-[#1C080A] mb-1.5">
                {tr(lang, 'بانتظار أول عملية مالية', 'En attente de la première écriture')}
              </p>
              <p className="text-[15px] text-[#6C5356] max-w-md mb-6">
                {tr(
                  lang,
                  'فور التحقق من أول وصل دفع أو تسجيل مصروف سيُعرض الرسم البياني المباشر هنا',
                  'Dès la validation d’un paiement ou la saisie d’une dépense, ce graphique s’animera automatiquement'
                )}
              </p>
              <Button onClick={() => onNavigate('finance')}>
                {tr(lang, 'فتح الصندوق المركزي', 'Ouvrir la caisse')}
              </Button>
            </div>
          ) : (
            <div className="h-[310px] w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyChartData}>
                  <defs>
                    <linearGradient id="tvRevGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#630A13" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#630A13" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="tvExpGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#B8935A" stopOpacity={0.26} />
                      <stop offset="95%" stopColor="#B8935A" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EAE1D7" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 12.5, fill: '#6C5356' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#6C5356' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value: unknown) => formatDzd(Number(value), lang)}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #EAE1D7',
                      borderRadius: '14px',
                      boxShadow: '0 14px 32px -12px rgba(74,7,13,0.22)',
                      fontSize: '13.5px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '13px', paddingTop: '12px' }} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    name={tr(lang, 'المداخيل', 'Recettes')}
                    stroke="#630A13"
                    strokeWidth={2.5}
                    fill="url(#tvRevGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="expenses"
                    name={tr(lang, 'المصاريف', 'Dépenses')}
                    stroke="#B8935A"
                    strokeWidth={2.5}
                    fill="url(#tvExpGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Operational Shortcuts */}
        <div className="lg:col-span-4 grid grid-cols-1 gap-4">
          {[
            {
              title: tr(lang, 'الزبائن المسجلون', 'Clients enregistrés'),
              value: `${metrics.totalCustomers}`,
              action: tr(lang, 'إدارة', 'Gérer'),
              mod: 'customers' as AppModule,
              icon: Users,
            },
            {
              title: tr(lang, 'العروض المنشورة', 'Offres publiées'),
              value: `${metrics.publishedOffers} / ${data.offers.length}`,
              action: tr(lang, 'تصفح', 'Ouvrir'),
              mod: 'offers' as AppModule,
              icon: CalendarClock,
            },
            {
              title: tr(lang, 'إيصالات للمراجعة', 'Paiements à vérifier'),
              value: `${metrics.pendingPayments.length}`,
              action: tr(lang, 'مراجعة', 'Vérifier'),
              mod: 'payments' as AppModule,
              icon: CreditCard,
            },
            {
              title: tr(lang, 'إشعارات غير مقروءة', 'Alertes non lues'),
              value: `${metrics.unreadNotifications}`,
              action: tr(lang, 'عرض', 'Voir'),
              mod: 'notifications' as AppModule,
              icon: Bell,
            },
          ].map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.title}
                type="button"
                onClick={() => onNavigate(tile.mod)}
                className="tv-card tv-card-hover rounded-2xl p-5 flex items-center justify-between gap-4 text-start cursor-pointer"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-[#FAF6F1] border border-[#EAE1D7] text-[#630A13] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#6C5356] truncate">
                      {tile.title}
                    </p>
                    <p className="font-mono tabular-nums text-2xl font-bold text-[#1C080A]">
                      {tile.value}
                    </p>
                  </div>
                </div>
                <span className="text-[13.5px] font-bold text-[#630A13] shrink-0 inline-flex items-center gap-1">
                  {tile.action}
                  <DirArrow className="w-4 h-4" strokeWidth={2} />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Upcoming Trips Table & Recent Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <div className="lg:col-span-7 tv-card rounded-[1.75rem] overflow-hidden">
          <div className="px-7 py-5 border-b border-[#EAE1D7] flex items-center justify-between gap-4">
            <h3 className="font-display text-2xl font-extrabold text-[#1C080A]">
              {tr(lang, 'الرحلات القادمة', 'Départs à venir')}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('bookings')}
              className="text-[13.5px] font-bold text-[#630A13] hover:underline cursor-pointer"
            >
              {tr(lang, 'كل الحجوزات', 'Tout voir')}
            </button>
          </div>

          {metrics.upcomingTrips.length === 0 ? (
            <div className="p-10 text-center text-[15px] text-[#6C5356]">
              {tr(lang, 'لا توجد رحلات قادمة مسجلة حالياً', 'Aucun départ à venir')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start border-collapse">
                <thead>
                  <tr className="bg-[#FAF6F1] border-b border-[#EAE1D7] text-xs font-bold text-[#6C5356]">
                    <th className="px-6 py-3.5 text-start">{tr(lang, 'المسافر', 'Client')}</th>
                    <th className="px-4 py-3.5 text-start">{tr(lang, 'التاريخ', 'Date')}</th>
                    <th className="px-4 py-3.5 text-start">{tr(lang, 'المتبقي', 'Reste')}</th>
                    <th className="px-6 py-3.5 text-end">{tr(lang, 'الحالة', 'Statut')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E8E0] text-sm">
                  {metrics.upcomingTrips.slice(0, 6).map((b) => (
                    <tr key={b.id} className="hover:bg-[#FAF6F1] transition-colors">
                      <td className="px-6 py-4">
                        <p className="font-bold text-[#1C080A]">{b.customerName}</p>
                        <p className="text-xs text-[#6C5356] mt-0.5">
                          {b.destination || tr(lang, b.offerTitleAr || '', b.offerTitleFr || '')}
                        </p>
                      </td>
                      <td className="px-4 py-4 font-mono text-[13px] text-[#4E3538] whitespace-nowrap">
                        {b.travelDate}
                      </td>
                      <td className="px-4 py-4 font-mono tabular-nums font-bold text-[#630A13] whitespace-nowrap">
                        {formatDzd(b.remainingBalance, lang)}
                      </td>
                      <td className="px-6 py-4 text-end">
                        <StatusText
                          tone={
                            b.status === 'confirmed'
                              ? 'success'
                              : b.status === 'pending'
                                ? 'warning'
                                : 'neutral'
                          }
                          label={BOOKING_STATUS_LABELS[b.status]?.[lang] || b.status}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 tv-card rounded-[1.75rem] overflow-hidden">
          <div className="px-7 py-5 border-b border-[#EAE1D7]">
            <h3 className="font-display text-2xl font-extrabold text-[#1C080A]">
              {tr(lang, 'سجل النشاط الأخير', 'Activité récente')}
            </h3>
          </div>

          {data.activityLogs.length === 0 ? (
            <div className="p-10 text-center text-[15px] text-[#6C5356]">
              {tr(
                lang,
                'تُوثّق هنا تلقائياً كل العمليات مع اسم الموظف المسؤول',
                'Chaque opération est journalisée avec son auteur'
              )}
            </div>
          ) : (
            <ul className="divide-y divide-[#F0E8E0]">
              {data.activityLogs.slice(0, 6).map((log) => (
                <li key={log.id} className="px-7 py-4 hover:bg-[#FAF6F1] transition-colors">
                  <p className="text-[14px] font-semibold text-[#1C080A]">
                    {tr(lang, log.summaryAr, log.summaryFr)}
                  </p>
                  <p className="text-[12.5px] text-[#6C5356] mt-1">
                    {log.actorName} ·{' '}
                    <span className="font-mono tabular-nums">
                      {log.createdAt?.toDate
                        ? log.createdAt.toDate().toLocaleString(
                            lang === 'ar' ? 'ar-DZ' : 'fr-FR',
                            { dateStyle: 'short', timeStyle: 'short' }
                          )
                        : ''}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
