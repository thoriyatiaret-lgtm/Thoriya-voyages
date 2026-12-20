import React, { useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  BarChart3,
  Bell,
  CalendarCheck2,
  ClipboardList,
  CreditCard,
  Globe2,
  Landmark,
  Layers,
  LayoutDashboard,
  Package,
  Settings,
  Star,
  UserCog,
  Users,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { useStaffAgencyData } from './hooks/useAgencyData';
import { db } from './lib/firebase';
import { tr } from './lib/i18n';
import type { AgencySettings, AppModule, ServiceRequestType, TravelOffer } from './types/models';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfferCinematicPage } from './components/OfferCinematicPage';
import { PublicWebsite } from './components/PublicWebsite';
import { ReviewSubmissionView } from './components/ReviewSubmissionView';
import { ServiceRequestModal } from './components/ServiceRequestModal';
import { SidebarLayout, type NavItem } from './components/SidebarLayout';
import { CustomerPortal } from './components/CustomerPortal';
import { DashboardView } from './components/staff/DashboardView';
import { RequestsView } from './components/staff/RequestsView';
import { ServicesView } from './components/staff/ServicesView';
import { OffersView } from './components/staff/OffersView';
import { CustomersView } from './components/staff/CustomersView';
import { BookingsView } from './components/staff/BookingsView';
import { FinanceView } from './components/staff/FinanceView';
import { PaymentsView } from './components/staff/PaymentsView';
import { ExperiencesReviewsView } from './components/staff/ExperiencesReviewsView';
import { EmployeesView } from './components/staff/EmployeesView';
import { ReportsView } from './components/staff/ReportsView';
import { NotificationsView } from './components/staff/NotificationsView';
import { SettingsAssistantView } from './components/staff/SettingsAssistantView';
import { BrandLogo, TableSkeleton } from './components/ui/Primitives';

function StaffWorkspace({ onOpenPublicSite }: { onOpenPublicSite: () => void }) {
  const { lang, isAdmin } = useAuth();
  const data = useStaffAgencyData();
  const [activeMod, setActiveMod] = useState<AppModule>('dashboard');

  const newRequestsCount = data.serviceRequests.filter((r) => r.status === 'new').length;
  const pendingPaymentsCount = data.payments.filter((p) => p.status === 'pending').length;
  const pendingReviewsCount = data.serviceReviews.filter((r) => r.status === 'pending').length;
  const unreadNotifsCount = data.notifications.filter((n) => !n.read).length;

  const navItems: NavItem[] = [
    {
      id: 'dashboard',
      labelAr: 'لوحة القيادة',
      labelFr: 'Tableau de bord',
      icon: LayoutDashboard,
      sectionAr: 'العمليات اليومية',
      sectionFr: 'Opérations',
    },
    {
      id: 'requests',
      labelAr: 'الطلبات الواردة',
      labelFr: 'Demandes',
      icon: ClipboardList,
      badge: newRequestsCount,
      sectionAr: 'العمليات اليومية',
      sectionFr: 'Opérations',
    },
    {
      id: 'bookings',
      labelAr: 'الحجوزات',
      labelFr: 'Réservations',
      icon: CalendarCheck2,
      sectionAr: 'العمليات اليومية',
      sectionFr: 'Opérations',
    },
    {
      id: 'services',
      labelAr: 'خدمات السفر',
      labelFr: 'Services',
      icon: Layers,
      sectionAr: 'الزبائن والخدمات',
      sectionFr: 'Catalogue & Clients',
    },
    {
      id: 'offers',
      labelAr: 'العروض والقوالب',
      labelFr: 'Offres & Modèles',
      icon: Package,
      sectionAr: 'الزبائن والخدمات',
      sectionFr: 'Catalogue & Clients',
    },
    {
      id: 'customers',
      labelAr: 'إدارة الزبائن',
      labelFr: 'Clients',
      icon: Users,
      sectionAr: 'الزبائن والخدمات',
      sectionFr: 'Catalogue & Clients',
    },
    {
      id: 'experiences',
      labelAr: 'التجارب والتقييمات',
      labelFr: 'Expériences & Avis',
      icon: Star,
      badge: pendingReviewsCount,
      sectionAr: 'الزبائن والخدمات',
      sectionFr: 'Catalogue & Clients',
    },
    {
      id: 'payments',
      labelAr: 'المدفوعات و CCP',
      labelFr: 'Paiements & CCP',
      icon: CreditCard,
      badge: pendingPaymentsCount,
      sectionAr: 'المالية والإدارة',
      sectionFr: 'Finance & Gestion',
    },
    {
      id: 'finance',
      labelAr: 'الصندوق المركزي',
      labelFr: 'Caisse centrale',
      icon: Landmark,
      sectionAr: 'المالية والإدارة',
      sectionFr: 'Finance & Gestion',
    },
    {
      id: 'reports',
      labelAr: 'التقارير',
      labelFr: 'Rapports',
      icon: BarChart3,
      sectionAr: 'المالية والإدارة',
      sectionFr: 'Finance & Gestion',
    },
    {
      id: 'employees',
      labelAr: 'الموظفون والتدقيق',
      labelFr: 'Équipe & Audit',
      icon: UserCog,
      sectionAr: 'المالية والإدارة',
      sectionFr: 'Finance & Gestion',
    },
    {
      id: 'notifications',
      labelAr: 'الإشعارات والإعلانات',
      labelFr: 'Alertes & Annonces',
      icon: Bell,
      badge: unreadNotifsCount,
      sectionAr: 'المالية والإدارة',
      sectionFr: 'Finance & Gestion',
    },
    ...(isAdmin
      ? [
          {
            id: 'settings',
            labelAr: 'الإعدادات والمساعد الذكي',
            labelFr: 'Paramètres & IA',
            icon: Settings,
            sectionAr: 'المالية والإدارة',
            sectionFr: 'Finance & Gestion',
          },
        ]
      : []),
    {
      id: 'public_site',
      labelAr: 'عرض الموقع العام',
      labelFr: 'Site public',
      icon: Globe2,
      sectionAr: 'الموقع العام',
      sectionFr: 'Site public',
    },
  ];

  const handleSelect = (id: string) => {
    if (id === 'public_site') {
      onOpenPublicSite();
      return;
    }
    setActiveMod(id as AppModule);
  };

  const activeItem = navItems.find((n) => n.id === activeMod) || navItems[0];

  return (
    <SidebarLayout
      navItems={navItems}
      activeId={activeMod}
      onSelect={handleSelect}
      pageTitle={tr(lang, activeItem.labelAr, activeItem.labelFr)}
      unreadNotifications={unreadNotifsCount}
      onOpenNotifications={() => setActiveMod('notifications')}
    >
      {data.loading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : activeMod === 'dashboard' ? (
        <DashboardView data={data} onNavigate={handleSelect} />
      ) : activeMod === 'requests' ? (
        <RequestsView requests={data.serviceRequests} agencySettings={data.agencySettings} />
      ) : activeMod === 'services' ? (
        <ServicesView categories={data.categories} />
      ) : activeMod === 'offers' ? (
        <OffersView
          offers={data.offers}
          categories={data.categories}
          bookings={data.bookings}
          agencySettings={data.agencySettings}
        />
      ) : activeMod === 'customers' ? (
        <CustomersView customers={data.customers} bookings={data.bookings} />
      ) : activeMod === 'bookings' ? (
        <BookingsView
          bookings={data.bookings}
          customers={data.customers}
          offers={data.offers}
        />
      ) : activeMod === 'payments' ? (
        <PaymentsView
          payments={data.payments}
          bookings={data.bookings}
          agencySettings={data.agencySettings}
        />
      ) : activeMod === 'finance' ? (
        <FinanceView ledger={data.ledger} bookings={data.bookings} />
      ) : activeMod === 'experiences' ? (
        <ExperiencesReviewsView
          experiences={data.travelerExperiences}
          reviews={data.serviceReviews}
        />
      ) : activeMod === 'reports' ? (
        <ReportsView data={data} />
      ) : activeMod === 'employees' ? (
        <EmployeesView
          staffDirectory={data.staffDirectory}
          staffAccess={data.staffAccess}
          activityLogs={data.activityLogs}
        />
      ) : activeMod === 'settings' ? (
        <SettingsAssistantView
          agencySettings={data.agencySettings}
          faqs={data.assistantFaqs}
        />
      ) : (
        <NotificationsView
          notifications={data.notifications}
          announcements={data.announcements}
        />
      )}
    </SidebarLayout>
  );
}

function StandaloneOfferRoute({
  offerId,
  onBack,
}: {
  offerId: string;
  onBack: () => void;
}) {
  const { lang, toggleLang } = useAuth();
  const [offer, setOffer] = useState<TravelOffer | null>(null);
  const [agencySettings, setAgencySettings] = useState<AgencySettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [requestOpen, setRequestOpen] = useState(false);
  const [requestService, setRequestService] = useState<ServiceRequestType>('umrah');
  const [requestRoomPref, setRequestRoomPref] = useState('');

  useEffect(() => {
    setLoading(true);
    setNotFound(false);
    const unsubOffer = onSnapshot(
      doc(db, 'offers', offerId),
      (snap) => {
        if (snap.exists()) {
          setOffer(snap.data() as TravelOffer);
          setNotFound(false);
        } else {
          setOffer(null);
          setNotFound(true);
        }
        setLoading(false);
      },
      () => {
        setOffer(null);
        setNotFound(true);
        setLoading(false);
      }
    );

    const unsubAgency = onSnapshot(
      doc(db, 'settings', 'agency'),
      (snap) => {
        if (snap.exists()) setAgencySettings(snap.data() as AgencySettings);
      },
      () => {
        // Optional public settings
      }
    );

    return () => {
      unsubOffer();
      unsubAgency();
    };
  }, [offerId]);

  if (loading) {
    return (
      <div className="min-h-screen tv-wine-surface flex items-center justify-center p-6">
        <div className="text-center space-y-5">
          <BrandLogo className="w-16 h-16 mx-auto shadow-2xl" rounded="rounded-2xl" />
          <p className="text-sm text-[#D8BE90] font-semibold">
            {tr(lang, 'جارٍ تحميل تفاصيل العرض...', 'Chargement de l’offre...')}
          </p>
          <div className="w-32 h-0.5 bg-white/15 mx-auto overflow-hidden rounded-full">
            <div className="w-1/2 h-full bg-gradient-to-r from-[#B8935A] to-[#D8BE90] animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (notFound || !offer) {
    return (
      <div className="min-h-screen bg-[#FAF6F1] flex items-center justify-center p-6 text-center">
        <div className="max-w-md space-y-5">
          <BrandLogo className="w-16 h-16 mx-auto shadow-lg" rounded="rounded-2xl" />
          <h1 className="font-display text-3xl font-extrabold text-[#1C080A]">
            {tr(lang, 'هذا العرض غير متاح حالياً', 'Offre indisponible')}
          </h1>
          <p className="text-[15.5px] text-[#6C5356] leading-relaxed">
            {tr(
              lang,
              'قد يكون هذا العرض مخفياً مؤقتاً أو لم يعد متوفراً. يمكنك تصفح العروض المنشورة الحالية على الموقع.',
              'Cette offre n’est plus publiée ou est temporairement masquée.'
            )}
          </p>
          <button
            type="button"
            onClick={onBack}
            className="px-7 py-3.5 rounded-xl bg-[#630A13] hover:bg-[#7A0E19] text-[#FAF5EE] font-bold text-sm cursor-pointer transition-colors"
          >
            {tr(lang, 'العودة إلى الموقع الرئيسي', 'Retour à l’accueil')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <OfferCinematicPage
        offer={offer}
        lang={lang}
        agencySettings={agencySettings}
        onBack={onBack}
        onToggleLang={toggleLang}
        onRequestOffer={(_off, serviceType, roomPref) => {
          setRequestService(serviceType);
          setRequestRoomPref(roomPref || '');
          setRequestOpen(true);
        }}
      />
      <ServiceRequestModal
        open={requestOpen}
        onClose={() => setRequestOpen(false)}
        initialService={requestService}
        initialOffer={offer}
        initialRoomPreference={requestRoomPref}
        lang={lang}
        agencySettings={agencySettings}
      />
    </>
  );
}

function readOfferParam(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const id = params.get('offer')?.trim();
  return id && /^[a-zA-Z0-9_-]{3,128}$/.test(id) ? id : null;
}

function AppRouter() {
  const { authReady, firebaseUser, profile, isStaff, lang } = useAuth();
  const [viewMode, setViewMode] = useState<'portal' | 'public'>('portal');
  const [dismissedReview, setDismissedReview] = useState(false);
  const [dismissedPortal, setDismissedPortal] = useState(false);
  const [activeOfferId, setActiveOfferId] = useState<string | null>(() => readOfferParam());

  useEffect(() => {
    const onPopState = () => setActiveOfferId(readOfferParam());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const openOffer = (offerId: string) => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('offer', offerId);
      window.history.pushState({}, '', url.toString());
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    setActiveOfferId(offerId);
  };

  const closeOffer = () => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('offer');
      window.history.pushState({}, '', url.toString());
    }
    setActiveOfferId(null);
    setViewMode('public');
  };

  const reviewToken = useMemo(() => {
    if (typeof window === 'undefined' || dismissedReview) return null;
    const params = new URLSearchParams(window.location.search);
    const tok = params.get('review')?.trim();
    return tok && /^[a-zA-Z0-9_-]{8,128}$/.test(tok) ? tok : null;
  }, [dismissedReview]);

  const portalToken = useMemo(() => {
    if (typeof window === 'undefined' || dismissedPortal) return null;
    const params = new URLSearchParams(window.location.search);
    const tok = params.get('portal')?.trim();
    return tok && /^[a-zA-Z0-9_-]{8,128}$/.test(tok) ? tok : null;
  }, [dismissedPortal]);

  const clearPortalToken = () => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('portal');
      window.history.replaceState({}, '', url.toString());
    }
    setDismissedPortal(true);
  };

  if (reviewToken) {
    return (
      <ReviewSubmissionView
        tokenId={reviewToken}
        lang={lang}
        onReturnHome={() => {
          if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            url.searchParams.delete('review');
            window.history.replaceState({}, '', url.toString());
          }
          setDismissedReview(true);
        }}
      />
    );
  }

  if (!authReady) {
    return (
      <div className="min-h-screen tv-wine-surface flex items-center justify-center p-6">
        <div className="text-center space-y-5">
          <BrandLogo className="w-20 h-20 mx-auto shadow-2xl" rounded="rounded-2xl" />
          <div>
            <p className="font-display text-3xl lg:text-4xl font-bold text-[#FAF5EE] tracking-wide">
              THORIYA VOYAGES
            </p>
            <p className="text-sm text-[#D8BE90] mt-1">Tiaret</p>
          </div>
          <div className="w-36 h-0.5 bg-white/15 mx-auto overflow-hidden rounded-full">
            <div className="w-1/2 h-full bg-gradient-to-r from-[#B8935A] to-[#D8BE90] animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (activeOfferId) {
    return <StandaloneOfferRoute offerId={activeOfferId} onBack={closeOffer} />;
  }

  if (!firebaseUser || !profile || viewMode === 'public' || portalToken) {
    return (
      <PublicWebsite
        onEnterPortal={() => {
          clearPortalToken();
          setViewMode('portal');
        }}
        onOpenOffer={openOffer}
        initialPortalToken={portalToken}
        onClearPortalToken={clearPortalToken}
      />
    );
  }

  if (isStaff) {
    return <StaffWorkspace onOpenPublicSite={() => setViewMode('public')} />;
  }

  return <CustomerPortal onOpenPublicSite={() => setViewMode('public')} />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </ErrorBoundary>
  );
}
