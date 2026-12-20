import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import type {
  ActivityLog,
  AgencySettings,
  Announcement,
  AppNotification,
  AssistantFaq,
  Booking,
  Customer,
  LedgerTransaction,
  PaymentSubmission,
  ServiceCategory,
  ServiceRequest,
  ServiceReview,
  StaffAccessSettings,
  StaffDirectoryEntry,
  TravelerExperience,
  TravelOffer,
} from '../types/models';

export interface StaffAgencyData {
  loading: boolean;
  agencySettings: AgencySettings | null;
  staffAccess: StaffAccessSettings | null;
  staffDirectory: StaffDirectoryEntry[];
  categories: ServiceCategory[];
  offers: TravelOffer[];
  serviceRequests: ServiceRequest[];
  customers: Customer[];
  bookings: Booking[];
  payments: PaymentSubmission[];
  ledger: LedgerTransaction[];
  announcements: Announcement[];
  notifications: AppNotification[];
  activityLogs: ActivityLog[];
  assistantFaqs: AssistantFaq[];
  travelerExperiences: TravelerExperience[];
  serviceReviews: ServiceReview[];
}

export function useStaffAgencyData(): StaffAgencyData {
  const { authReady, firebaseUser, isStaff, isAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [agencySettings, setAgencySettings] = useState<AgencySettings | null>(null);
  const [staffAccess, setStaffAccess] = useState<StaffAccessSettings | null>(null);
  const [staffDirectory, setStaffDirectory] = useState<StaffDirectoryEntry[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [offers, setOffers] = useState<TravelOffer[]>([]);
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [payments, setPayments] = useState<PaymentSubmission[]>([]);
  const [ledger, setLedger] = useState<LedgerTransaction[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [assistantFaqs, setAssistantFaqs] = useState<AssistantFaq[]>([]);
  const [travelerExperiences, setTravelerExperiences] = useState<TravelerExperience[]>([]);
  const [serviceReviews, setServiceReviews] = useState<ServiceReview[]>([]);

  const uid = firebaseUser?.uid;

  useEffect(() => {
    if (!authReady || !uid || !isStaff) {
      setLoading(false);
      return;
    }

    setLoading(true);
    let settled = 0;
    const markSettled = () => {
      settled += 1;
      if (settled >= 4) setLoading(false);
    };

    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'settings', 'agency'),
        (snap) => {
          setAgencySettings(snap.exists() ? (snap.data() as AgencySettings) : null);
        },
        (err) => handleFirestoreError(err, OperationType.GET, 'settings/agency')
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'settings', 'staff'),
        (snap) => {
          setStaffAccess(snap.exists() ? (snap.data() as StaffAccessSettings) : null);
        },
        (err) => handleFirestoreError(err, OperationType.GET, 'settings/staff')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'staffDirectory'), limit(20)),
        (snap) => {
          setStaffDirectory(snap.docs.map((d) => d.data() as StaffDirectoryEntry));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'staffDirectory')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'serviceCategories'), orderBy('sortOrder', 'asc'), limit(50)),
        (snap) => {
          setCategories(snap.docs.map((d) => d.data() as ServiceCategory));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'serviceCategories')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'offers'), orderBy('createdAt', 'desc'), limit(100)),
        (snap) => {
          setOffers(snap.docs.map((d) => d.data() as TravelOffer));
          markSettled();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'offers')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'serviceRequests'), orderBy('createdAt', 'desc'), limit(200)),
        (snap) => {
          setServiceRequests(snap.docs.map((d) => d.data() as ServiceRequest));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'serviceRequests')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'customers'), orderBy('createdAt', 'desc'), limit(150)),
        (snap) => {
          setCustomers(snap.docs.map((d) => d.data() as Customer));
          markSettled();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'customers')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'bookings'), orderBy('createdAt', 'desc'), limit(150)),
        (snap) => {
          setBookings(snap.docs.map((d) => d.data() as Booking));
          markSettled();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'bookings')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'paymentSubmissions'), orderBy('createdAt', 'desc'), limit(150)),
        (snap) => {
          setPayments(snap.docs.map((d) => d.data() as PaymentSubmission));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'paymentSubmissions')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'ledgerTransactions'), orderBy('createdAt', 'desc'), limit(250)),
        (snap) => {
          setLedger(snap.docs.map((d) => d.data() as LedgerTransaction));
          markSettled();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'ledgerTransactions')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(50)),
        (snap) => {
          setAnnouncements(snap.docs.map((d) => d.data() as Announcement));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'announcements')
      )
    );

    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'notifications'),
          where('recipientRole', '==', 'staff'),
          limit(60)
        ),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as AppNotification);
          list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
          setNotifications(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'activityLogs'), orderBy('createdAt', 'desc'), limit(100)),
        (snap) => {
          setActivityLogs(snap.docs.map((d) => d.data() as ActivityLog));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'activityLogs')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'assistantFaqs'), orderBy('sortOrder', 'asc'), limit(60)),
        (snap) => {
          setAssistantFaqs(snap.docs.map((d) => d.data() as AssistantFaq));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'assistantFaqs')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'travelerExperiences'), orderBy('sortOrder', 'asc'), limit(80)),
        (snap) => {
          setTravelerExperiences(snap.docs.map((d) => d.data() as TravelerExperience));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'travelerExperiences')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'serviceReviews'), orderBy('createdAt', 'desc'), limit(150)),
        (snap) => {
          setServiceReviews(snap.docs.map((d) => d.data() as ServiceReview));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'serviceReviews')
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, uid, isStaff, isAdmin]);

  return {
    loading,
    agencySettings,
    staffAccess,
    staffDirectory,
    categories,
    offers,
    serviceRequests,
    customers,
    bookings,
    payments,
    ledger,
    announcements,
    notifications,
    activityLogs,
    assistantFaqs,
    travelerExperiences,
    serviceReviews,
  };
}

export function usePublicAgencyData() {
  const [offers, setOffers] = useState<TravelOffer[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [agencySettings, setAgencySettings] = useState<AgencySettings | null>(null);
  const [assistantFaqs, setAssistantFaqs] = useState<AssistantFaq[]>([]);
  const [experiences, setExperiences] = useState<TravelerExperience[]>([]);
  const [reviews, setReviews] = useState<ServiceReview[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(
        query(collection(db, 'offers'), where('status', '==', 'published'), limit(40)),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as TravelOffer);
          list.sort((a, b) => (a.departureDate || '').localeCompare(b.departureDate || ''));
          setOffers(list);
          setLoading(false);
        },
        () => {
          setLoading(false);
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'serviceCategories'), where('active', '==', true), limit(20)),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as ServiceCategory);
          list.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
          setCategories(list);
        },
        () => {
          // UI falls back to default service list if none seeded yet
        }
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'settings', 'agency'),
        (snap) => {
          setAgencySettings(snap.exists() ? (snap.data() as AgencySettings) : null);
        },
        () => {
          // public settings optional before first admin save
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'assistantFaqs'), where('active', '==', true), limit(40)),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as AssistantFaq);
          list.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
          setAssistantFaqs(list);
        },
        () => {
          // optional collection
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'travelerExperiences'), where('published', '==', true), limit(50)),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as TravelerExperience);
          list.sort((a, b) => {
            if (a.featured !== b.featured) return a.featured ? -1 : 1;
            return (a.sortOrder || 0) - (b.sortOrder || 0);
          });
          setExperiences(list);
        },
        () => {
          // starts empty gracefully
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'serviceReviews'), where('status', '==', 'approved'), limit(80)),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as ServiceReview);
          list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
          setReviews(list);
        },
        () => {
          // starts empty gracefully
        }
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, []);

  return { offers, categories, agencySettings, assistantFaqs, experiences, reviews, loading };
}
