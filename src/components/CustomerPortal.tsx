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
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  CalendarCheck2,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  FileUp,
  Globe2,
  KeyRound,
  Landmark,
  LayoutDashboard,
  LogOut,
  MailCheck,
  Megaphone,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  Upload,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { createNotification, logActivity, uploadAgencyFile } from '../lib/activity';
import { buildWhatsAppUrl } from '../lib/contact';
import { db, formatDzd, generateSafeId, handleFirestoreError, OperationType, todayIso } from '../lib/firebase';
import {
  BOOKING_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  tr,
  VERIFICATION_LABELS,
} from '../lib/i18n';
import { getCategoryImage, TRAVEL_MEDIA } from '../lib/media';
import type {
  AgencySettings,
  Announcement,
  AppNotification,
  Booking,
  BookingHistoryEvent,
  Customer,
  CustomerDocument,
  CustomerPortalTab,
  DocumentType,
  PaymentMethod,
  PaymentSubmission,
} from '../types/models';
import { SidebarLayout, type NavItem } from './SidebarLayout';
import { AnimatedNumber } from './ui/MotionPrimitives';
import {
  BrandLogo,
  Button,
  EmptyState,
  FeedbackBanner,
  Field,
  inputClass,
  Modal,
  StatusText,
} from './ui/Primitives';

function extractPortalToken(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('portal=')) {
      const parsed = new URL(trimmed);
      const param = parsed.searchParams.get('portal');
      if (param) return param.trim();
    }
  } catch {
    // raw token
  }
  return trimmed;
}

export function CustomerPortal({ onOpenPublicSite }: { onOpenPublicSite: () => void }) {
  const {
    lang,
    profile,
    firebaseUser,
    logout,
    claimPortalInviteForCurrentUser,
    resendVerificationEmail,
  } = useAuth();
  const [tab, setTab] = useState<CustomerPortalTab>('overview');
  const [portalLoading, setPortalLoading] = useState(true);
  const [customerDoc, setCustomerDoc] = useState<Customer | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [historyByBooking, setHistoryByBooking] = useState<Record<string, BookingHistoryEvent[]>>({});
  const [payments, setPayments] = useState<PaymentSubmission[]>([]);
  const [documents, setDocuments] = useState<CustomerDocument[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [agencySettings, setAgencySettings] = useState<AgencySettings | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; msg: string } | null>(null);

  // Waiting-gate activation input (when signed in with no confirmed booking linked yet)
  const [gateTokenInput, setGateTokenInput] = useState('');
  const [claimingGate, setClaimingGate] = useState(false);
  const [sendingVerify, setSendingVerify] = useState(false);
  const [verifySent, setVerifySent] = useState(false);

  // Payment receipt modal state
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payBookingId, setPayBookingId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('ccp');
  const [payRef, setPayRef] = useState('');
  const [payDate, setPayDate] = useState(todayIso());
  const [payFile, setPayFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Document upload state
  const [docType, setDocType] = useState<DocumentType>('passport');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  // Profile fields
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [passportNumber, setPassportNumber] = useState('');
  const [passportExpiry, setPassportExpiry] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const uid = firebaseUser?.uid;

  // Step 1: Subscribe strictly to records linked to request.auth.uid
  useEffect(() => {
    if (!uid || !profile) return;
    setPortalLoading(true);

    let bookingsReady = false;
    let customerReady = false;
    const markReady = () => {
      if (bookingsReady && customerReady) setPortalLoading(false);
    };

    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(
        query(collection(db, 'customers'), where('userId', '==', uid), limit(1)),
        (snap) => {
          if (!snap.empty) {
            const data = snap.docs[0].data() as Customer;
            setCustomerDoc({ ...data, id: snap.docs[0].id });
            setPhone(data.phone || '');
            setAddress(data.address || '');
            setPassportNumber(data.passportNumber || '');
            setPassportExpiry(data.passportExpiry || '');
          } else {
            setCustomerDoc(null);
          }
          customerReady = true;
          markReady();
        },
        (err) => {
          customerReady = true;
          markReady();
          handleFirestoreError(err, OperationType.LIST, 'customers');
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'bookings'), where('customerUserId', '==', uid), limit(50)),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as Booking);
          list.sort((a, b) => (a.travelDate || '').localeCompare(b.travelDate || ''));
          setBookings(list);
          bookingsReady = true;
          markReady();
        },
        (err) => {
          bookingsReady = true;
          markReady();
          handleFirestoreError(err, OperationType.LIST, 'bookings');
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'paymentSubmissions'), where('customerUserId', '==', uid), limit(50)),
        (snap) => {
          setPayments(snap.docs.map((d) => d.data() as PaymentSubmission));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'paymentSubmissions')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'announcements'), where('audience', '==', 'all'), limit(20)),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as Announcement);
          list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
          setAnnouncements(list);
        },
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'notifications'), where('recipientUid', '==', uid), limit(30)),
        (snap) => setNotifications(snap.docs.map((d) => d.data() as AppNotification)),
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'settings', 'agency'),
        (snap) => setAgencySettings(snap.exists() ? (snap.data() as AgencySettings) : null),
        () => {}
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [uid, profile]);

  // Step 2: Subscribe to documents under the real linked customerDoc.id (works for staff-created cust_xxxx!)
  useEffect(() => {
    if (!uid || !customerDoc?.id) {
      setDocuments([]);
      return;
    }
    const q = query(
      collection(db, 'customers', customerDoc.id, 'documents'),
      where('customerUserId', '==', uid),
      limit(30)
    );
    return onSnapshot(
      q,
      (snap) => setDocuments(snap.docs.map((d) => d.data() as CustomerDocument)),
      (err) => handleFirestoreError(err, OperationType.LIST, `customers/${customerDoc.id}/documents`)
    );
  }, [uid, customerDoc?.id]);

  // Step 3: Subscribe to history timeline updates for each linked booking
  const bookingIdsKey = bookings.map((b) => b.id).sort().join('|');
  useEffect(() => {
    if (!uid || bookings.length === 0) {
      setHistoryByBooking({});
      return;
    }
    const unsubs = bookings.map((b) => {
      const q = query(
        collection(db, 'bookings', b.id, 'history'),
        orderBy('createdAt', 'desc'),
        limit(20)
      );
      return onSnapshot(
        q,
        (snap) => {
          const events = snap.docs.map((d) => d.data() as BookingHistoryEvent);
          setHistoryByBooking((prev) => ({ ...prev, [b.id]: events }));
        },
        () => {}
      );
    });
    return () => {
      unsubs.forEach((u) => u());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, bookingIdsKey]);

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const hasLinkedConfirmedBooking = useMemo(
    () => bookings.some((b) => b.status === 'confirmed' || b.status === 'completed' || b.status === 'pending'),
    [bookings]
  );

  const upcomingBooking = useMemo(() => {
    const today = todayIso();
    return (
      bookings
        .filter((b) => b.status === 'confirmed' && b.travelDate >= today)
        .sort((a, b) => a.travelDate.localeCompare(b.travelDate))[0] ||
      bookings.find((b) => b.status === 'confirmed') ||
      null
    );
  }, [bookings]);

  const countdown = useMemo(() => {
    if (!upcomingBooking || upcomingBooking.status !== 'confirmed') return null;
    const target = new Date(`${upcomingBooking.travelDate}T08:00:00`).getTime();
    if (!Number.isFinite(target)) return null;
    const diff = Math.max(0, target - nowMs);
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((diff / (1000 * 60)) % 60);
    return { days, hours, minutes };
  }, [upcomingBooking, nowMs]);

  const totalRemaining = useMemo(
    () =>
      bookings
        .filter((b) => b.status !== 'cancelled')
        .reduce((sum, b) => sum + (b.remainingBalance || 0), 0),
    [bookings]
  );

  const allUpdates = useMemo(() => {
    const items: (BookingHistoryEvent & { bookingRef: string })[] = [];
    bookings.forEach((b) => {
      const evs = historyByBooking[b.id] || [];
      evs.forEach((ev) => {
        items.push({ ...ev, bookingRef: b.bookingRef });
      });
    });
    return items
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))
      .slice(0, 10);
  }, [bookings, historyByBooking]);

  const whatsappDirectUrl = buildWhatsAppUrl(
    agencySettings?.whatsapp || agencySettings?.phone,
    tr(
      lang,
      `مرحباً وكالة THORIYA VOYAGES، أود طلب رابط تفعيل بوابة الزبون الخاص بحجزي المؤكد (${profile?.email || ''})`,
      `Bonjour THORIYA VOYAGES, je souhaite recevoir le lien d’activation pour ma réservation confirmée (${profile?.email || ''})`
    )
  );

  const handleGateClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = extractPortalToken(gateTokenInput);
    if (!token) return;
    setClaimingGate(true);
    setFeedback(null);
    try {
      await claimPortalInviteForCurrentUser(token);
      setGateTokenInput('');
      setFeedback({
        type: 'success',
        msg: tr(lang, 'تم ربط حجزك المؤكد ببوابتك الخاصة بنجاح', 'Réservation confirmée liée avec succès'),
      });
    } catch (err) {
      setFeedback({ type: 'error', msg: err instanceof Error ? err.message : String(err) });
    } finally {
      setClaimingGate(false);
    }
  };

  const handleResendVerification = async () => {
    setSendingVerify(true);
    try {
      await resendVerificationEmail();
      setVerifySent(true);
    } catch {
      setFeedback({
        type: 'error',
        msg: tr(
          lang,
          'تعذر إعادة إرسال رسالة التأكيد حالياً — يرجى المحاولة لاحقاً',
          'Impossible de renvoyer l’e-mail de vérification pour le moment'
        ),
      });
    } finally {
      setSendingVerify(false);
    }
  };

  const handleSubmitReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !customerDoc) return;
    const booking = bookings.find((b) => b.id === payBookingId);
    if (!booking) return;
    const parsedAmount = Math.max(0, Number(payAmount) || 0);
    if (parsedAmount <= 0) return;

    setSubmitting(true);
    setFeedback(null);
    let receiptUrl = '';
    let receiptStoragePath = '';
    let receiptFileName = '';

    try {
      if (payFile) {
        try {
          const uploaded = await uploadAgencyFile(`receipts/${profile.uid}`, payFile);
          receiptUrl = uploaded.fileUrl;
          receiptStoragePath = uploaded.storagePath;
          receiptFileName = uploaded.fileName;
        } catch (uploadErr) {
          setFeedback({
            type: 'info',
            msg: tr(
              lang,
              'تم تسجيل بيانات الوصل، لكن تعذر رفع الصورة مباشرة — تحقق من قواعد التخزين',
              'Les informations du reçu sont enregistrées, mais l’image n’a pas pu être téléversée'
            ),
          });
          console.warn('Receipt upload error:', uploadErr);
        }
      }

      const id = generateSafeId('pay');
      await setDoc(doc(db, 'paymentSubmissions', id), {
        id,
        bookingId: booking.id,
        bookingRef: booking.bookingRef,
        customerId: customerDoc.id,
        customerUserId: profile.uid,
        customerName: customerDoc.fullName.slice(0, 140),
        amount: parsedAmount,
        method: payMethod,
        transactionRef: payRef.trim().slice(0, 100),
        paymentDate: payDate,
        receiptUrl,
        receiptStoragePath,
        receiptFileName,
        status: 'pending',
        submittedBy: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await createNotification({
        recipientRole: 'staff',
        recipientUid: '',
        type: 'payment',
        titleAr: `وصل دفع جديد بانتظار المراجعة — ${booking.bookingRef}`,
        titleFr: `Nouveau reçu à vérifier — ${booking.bookingRef}`,
        bodyAr: `${formatDzd(parsedAmount, 'ar')} (${PAYMENT_METHOD_LABELS[payMethod].ar})`,
        bodyFr: `${formatDzd(parsedAmount, 'fr')} (${PAYMENT_METHOD_LABELS[payMethod].fr})`,
        linkTab: 'payments',
        createdBy: profile.uid,
      });

      await logActivity(
        profile,
        'submit_payment_receipt',
        'paymentSubmissions',
        id,
        `رفع وصل دفع ${formatDzd(parsedAmount, 'ar')} للحجز ${booking.bookingRef}`,
        `Reçu soumis ${formatDzd(parsedAmount, 'fr')} (${booking.bookingRef})`
      );

      setPayModalOpen(false);
      setPayAmount('');
      setPayRef('');
      setPayFile(null);
      setFeedback({
        type: 'success',
        msg: tr(
          lang,
          'تم إرسال الوصل بنجاح وهو الآن قيد المراجعة اليدوية من طرف الوكالة',
          'Reçu soumis. Il est en attente de vérification manuelle par l’agence'
        ),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'paymentSubmissions');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !customerDoc || !docFile) return;
    setUploadingDoc(true);
    setFeedback(null);
    const id = generateSafeId('doc');
    try {
      const uploaded = await uploadAgencyFile(`passports/${profile.uid}`, docFile);
      await setDoc(doc(db, 'customers', customerDoc.id, 'documents', id), {
        id,
        customerId: customerDoc.id,
        customerUserId: profile.uid,
        docType,
        fileName: uploaded.fileName,
        storagePath: uploaded.storagePath,
        fileUrl: uploaded.fileUrl,
        mimeType: uploaded.mimeType,
        fileSize: uploaded.fileSize,
        status: 'pending',
        uploadedBy: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await createNotification({
        recipientRole: 'staff',
        recipientUid: '',
        type: 'document',
        titleAr: `وثيقة جديدة مرفوعة — ${customerDoc.fullName}`,
        titleFr: `Nouveau document — ${customerDoc.fullName}`,
        bodyAr: `نوع الوثيقة: ${docType}`,
        bodyFr: `Type : ${docType}`,
        linkTab: 'customers',
        createdBy: profile.uid,
      });

      setDocFile(null);
      setFeedback({
        type: 'success',
        msg: tr(
          lang,
          'تم رفع الوثيقة بأمان وهي قيد التحقق من طرف الوكالة',
          'Document téléversé avec succès et en attente de vérification'
        ),
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        msg: tr(
          lang,
          'تعذر رفع الملف (تأكد من النوع JPG/PNG/PDF والحجم أقل من 5MB)',
          'Échec de l’envoi (vérifiez JPG/PNG/PDF < 5 Mo)'
        ),
      });
      console.warn(err);
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !customerDoc) return;
    setSavingProfile(true);
    try {
      await updateDoc(doc(db, 'customers', customerDoc.id), {
        phone: phone.trim().slice(0, 30),
        address: address.trim().slice(0, 250),
        passportNumber: passportNumber.trim().slice(0, 40),
        passportExpiry: passportExpiry.trim().slice(0, 20),
        updatedBy: profile.uid,
        updatedAt: serverTimestamp(),
      });
      setFeedback({
        type: 'success',
        msg: tr(lang, 'تم تحديث بياناتك الشخصية', 'Profil mis à jour'),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `customers/${customerDoc.id}`);
    } finally {
      setSavingProfile(false);
    }
  };

  // Loading state while verifying linked bookings
  if (portalLoading) {
    return (
      <div className="min-h-screen bg-[#FAF6F1] flex items-center justify-center p-6">
        <div className="text-center space-y-4">
          <BrandLogo className="w-16 h-16 mx-auto shadow-lg" rounded="rounded-2xl" />
          <p className="text-[15px] font-semibold text-[#4A070D]">
            {tr(lang, 'جارٍ التحقق من ملف حجزك المؤكد', 'Vérification de votre dossier')}
          </p>
        </div>
      </div>
    );
  }

  // Dedicated gate screen if signed-in customer has NO linked booking yet
  if (!hasLinkedConfirmedBooking || !customerDoc) {
    return (
      <div className="min-h-screen bg-[#FAF6F1] flex items-center justify-center p-5 sm:p-8">
        <div className="w-full max-w-xl bg-white border border-[#E5DACD] rounded-[2rem] p-7 sm:p-10 shadow-[0_24px_60px_-28px_rgba(74,7,13,0.22)] space-y-7">
          <div className="flex flex-col items-center text-center space-y-3">
            <BrandLogo className="w-16 h-16 shadow-lg" rounded="rounded-2xl" />
            <div className="w-12 h-12 rounded-2xl bg-[#F6ECEE] text-[#630A13] flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" strokeWidth={1.75} />
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C080A]">
              {tr(
                lang,
                'بوابة الزبون مخصصة للحجوزات المؤكدة',
                'Portail réservé aux réservations confirmées'
              )}
            </h1>
            <p className="text-[15px] text-[#6C5356] leading-relaxed max-w-md">
              {tr(
                lang,
                'لا يوجد حجز مؤكد مرتبط بهذا الحساب حالياً. بعد تأكيد حجزك من طرف موظف الوكالة ستصلك رسالة واتساب تحتوي على رابط تفعيل خاص لدخول ملفك',
                'Aucune réservation confirmée n’est liée à ce compte. Après confirmation par notre équipe, vous recevrez un lien privé d’activation sur WhatsApp'
              )}
            </p>
            <p className="font-mono text-xs text-[#8A7174]" dir="ltr">
              {profile?.email}
            </p>
          </div>

          {feedback && (
            <FeedbackBanner
              type={feedback.type}
              message={feedback.msg}
              onClose={() => setFeedback(null)}
            />
          )}

          <form onSubmit={(e) => void handleGateClaim(e)} className="space-y-4 bg-[#FAF6F1] rounded-2xl p-5 border border-[#EAE1D7]">
            <Field
              label={tr(
                lang,
                'هل استلمت رابط أو رمز تفعيل من الوكالة؟',
                'Vous avez reçu un lien ou code d’activation ?'
              )}
            >
              <div className="relative">
                <KeyRound className="w-4.5 h-4.5 text-[#8A7174] absolute start-4 top-1/2 -translate-y-1/2" strokeWidth={1.75} />
                <input
                  dir="ltr"
                  className={`${inputClass} ps-11 bg-white font-mono text-[13.5px]`}
                  placeholder="pinv_..."
                  value={gateTokenInput}
                  onChange={(e) => setGateTokenInput(e.target.value)}
                  required
                />
              </div>
            </Field>
            <Button type="submit" size="lg" className="w-full" disabled={claimingGate}>
              {claimingGate
                ? tr(lang, 'جارٍ ربط الحجز', 'Liaison en cours')
                : tr(lang, 'تفعيل وربط ملف حجزي', 'Activer ma réservation')}
            </Button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <a
              href={whatsappDirectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-[#1F7A4D] hover:bg-[#175F3B] text-white text-[14px] font-bold transition-colors"
            >
              <MessageCircle className="w-4.5 h-4.5" strokeWidth={1.75} />
              <span>{tr(lang, 'تواصل عبر واتساب', 'WhatsApp')}</span>
            </a>
            <Button variant="secondary" onClick={onOpenPublicSite}>
              <Globe2 className="w-4 h-4" strokeWidth={1.75} />
              <span>{tr(lang, 'العودة للموقع العام', 'Site public')}</span>
            </Button>
          </div>

          <div className="pt-4 border-t border-[#EAE1D7] text-center">
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-2 text-[14px] font-semibold text-[#6C5356] hover:text-[#630A13] cursor-pointer"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.75} />
              <span>{tr(lang, 'تسجيل الخروج', 'Se déconnecter')}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: NavItem[] = [
    { id: 'overview', labelAr: 'ملخص رحلتي', labelFr: 'Aperçu', icon: LayoutDashboard },
    { id: 'bookings', labelAr: 'حجوزاتي والتحديثات', labelFr: 'Réservations & Suivi', icon: CalendarCheck2 },
    { id: 'payments', labelAr: 'المدفوعات و CCP', labelFr: 'Paiements & CCP', icon: CreditCard },
    { id: 'documents', labelAr: 'الجواز والوثائق', labelFr: 'Passeport & Docs', icon: FileUp },
    { id: 'announcements', labelAr: 'إعلانات الوكالة', labelFr: 'Annonces', icon: Megaphone },
    { id: 'profile', labelAr: 'حسابي الشخصي', labelFr: 'Mon profil', icon: User },
  ];

  const activeItem = navItems.find((i) => i.id === tab) || navItems[0];
  const heroImage = upcomingBooking ? getCategoryImage(upcomingBooking.categoryId) : TRAVEL_MEDIA.kaabaArch;

  return (
    <SidebarLayout
      navItems={navItems}
      activeId={tab}
      onSelect={(id) => setTab(id as CustomerPortalTab)}
      pageTitle={tr(lang, activeItem.labelAr, activeItem.labelFr)}
      unreadNotifications={notifications.filter((n) => !n.read).length}
      headerAction={
        <Button variant="secondary" size="sm" onClick={onOpenPublicSite}>
          <Globe2 className="w-4 h-4" strokeWidth={1.75} />
          {tr(lang, 'الموقع العام', 'Site public')}
        </Button>
      }
    >
      <div className="space-y-7">
        {/* Soft non-blocking email verification reminder */}
        {firebaseUser && !firebaseUser.emailVerified && (
          <div className="bg-[#FBF4E8] border border-[#E6D1AA] rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-[13.5px] text-[#5C4537]">
            <div className="flex items-center gap-2.5">
              <MailCheck className="w-5 h-5 text-[#A58145] shrink-0" strokeWidth={1.75} />
              <span>
                {verifySent
                  ? tr(
                      lang,
                      'تم إرسال رابط التأكيد إلى بريدك الشخصي',
                      'E-mail de vérification envoyé'
                    )
                  : tr(
                      lang,
                      'لحماية إضافية يمكنك تأكيد بريدك الإلكتروني الشخصي عبر الرابط المرسل إليك',
                      'Pour plus de sécurité, confirmez votre e-mail personnel'
                    )}
              </span>
            </div>
            {!verifySent && (
              <button
                type="button"
                disabled={sendingVerify}
                onClick={() => void handleResendVerification()}
                className="text-[#630A13] font-bold hover:underline cursor-pointer disabled:opacity-50"
              >
                {tr(lang, 'إعادة الإرسال', 'Renvoyer')}
              </button>
            )}
          </div>
        )}

        {feedback && (
          <FeedbackBanner
            type={feedback.type}
            message={feedback.msg}
            onClose={() => setFeedback(null)}
          />
        )}

        {tab === 'overview' && (
          <div className="space-y-7">
            {/* Destination Countdown Hero */}
            <div className="relative overflow-hidden rounded-[2rem] tv-wine-surface text-[#FAF5EE] shadow-2xl border border-[#4A070D]/20 min-h-[290px] flex items-end">
              <img
                src={heroImage}
                alt={upcomingBooking?.destination || 'THORIYA VOYAGES'}
                className="absolute inset-0 w-full h-full object-cover object-center opacity-50"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(105deg, rgba(26,2,4,0.94) 0%, rgba(56,5,10,0.72) 56%, rgba(26,2,4,0.40) 100%)',
                }}
              />
              <div className="relative z-10 w-full p-7 lg:p-11 flex flex-col lg:flex-row items-start lg:items-end justify-between gap-7">
                <div className="max-w-2xl">
                  <p className="text-[14px] font-semibold text-[#D8BE90] mb-2.5">
                    {upcomingBooking
                      ? tr(lang, 'العد التنازلي لرحلتك المؤكدة', 'Compte à rebours de votre départ')
                      : tr(lang, 'ملفك الخاص لدى ثريا', 'Votre dossier privé THORIYA')}
                  </p>
                  {upcomingBooking ? (
                    <>
                      <h2 className="font-display text-4xl lg:text-5xl font-bold leading-tight">
                        {upcomingBooking.destination ||
                          tr(lang, upcomingBooking.offerTitleAr || '', upcomingBooking.offerTitleFr || '')}
                      </h2>
                      <p className="text-[15.5px] text-[#E8CDD0] mt-2.5 font-mono tabular-nums flex items-center gap-3 flex-wrap">
                        <span>{upcomingBooking.bookingRef}</span>
                        <span>·</span>
                        <span>{upcomingBooking.travelDate}</span>
                      </p>
                    </>
                  ) : (
                    <>
                      <h2 className="font-display text-4xl font-bold leading-tight">
                        {tr(lang, `مرحباً بك ${customerDoc.fullName}`, `Bienvenue ${customerDoc.fullName}`)}
                      </h2>
                      <p className="text-[15.5px] text-[#E8CDD0] mt-2.5 leading-relaxed">
                        {tr(
                          lang,
                          'هنا تجد تفاصيل حجوزاتك والدفعات والوثائق والتحديثات الخاصة بملفك',
                          'Retrouvez ici vos réservations, paiements, documents et mises à jour'
                        )}
                      </p>
                    </>
                  )}
                </div>

                {countdown && (
                  <div className="tv-glass-dark rounded-3xl px-7 py-5 text-center shrink-0 border border-[#D8BE90]/35">
                    <div className="flex items-center justify-center gap-4 sm:gap-6" dir="ltr">
                      <div>
                        <span className="font-mono tabular-nums text-4xl lg:text-5xl font-bold text-[#D8BE90] block leading-none">
                          {countdown.days}
                        </span>
                        <span className="text-[12px] text-[#FAF5EE]/85 mt-1.5 block font-medium">
                          {tr(lang, 'يوم', 'jours')}
                        </span>
                      </div>
                      <span className="text-2xl text-[#D8BE90]/50 font-light">:</span>
                      <div>
                        <span className="font-mono tabular-nums text-4xl lg:text-5xl font-bold text-[#FAF5EE] block leading-none">
                          {String(countdown.hours).padStart(2, '0')}
                        </span>
                        <span className="text-[12px] text-[#FAF5EE]/85 mt-1.5 block font-medium">
                          {tr(lang, 'ساعة', 'h')}
                        </span>
                      </div>
                      <span className="text-2xl text-[#D8BE90]/50 font-light">:</span>
                      <div>
                        <span className="font-mono tabular-nums text-4xl lg:text-5xl font-bold text-[#FAF5EE] block leading-none">
                          {String(countdown.minutes).padStart(2, '0')}
                        </span>
                        <span className="text-[12px] text-[#FAF5EE]/85 mt-1.5 block font-medium">
                          {tr(lang, 'دقيقة', 'min')}
                        </span>
                      </div>
                    </div>
                    <span className="text-[12px] text-[#D8BE90] mt-3 block font-semibold">
                      {tr(lang, 'موعد الانطلاق المؤكد', 'Départ confirmé')}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div className="tv-card rounded-3xl p-7">
                <span className="block text-[14px] font-medium text-[#6C5356] mb-3">
                  {tr(lang, 'حجوزاتي المسجلة', 'Réservations actives')}
                </span>
                <AnimatedNumber
                  value={bookings.filter((b) => b.status !== 'cancelled').length}
                  className="font-mono text-4xl font-bold text-[#1C080A]"
                />
              </div>
              <div className="tv-card rounded-3xl p-7">
                <span className="block text-[14px] font-medium text-[#6C5356] mb-3">
                  {tr(lang, 'المبلغ المتبقي للدفع', 'Reste à payer')}
                </span>
                <AnimatedNumber
                  value={totalRemaining}
                  formatter={(n) => formatDzd(n, lang)}
                  className="font-mono text-2xl lg:text-3xl font-bold text-[#630A13]"
                />
              </div>
              <div className="tv-card rounded-3xl p-7 flex flex-col justify-between">
                <span className="block text-[14px] font-medium text-[#6C5356] mb-3">
                  {tr(lang, 'حالة الجواز والملف', 'Statut du passeport')}
                </span>
                <div>
                  <StatusText
                    tone={customerDoc.passportVerified ? 'success' : 'warning'}
                    label={
                      customerDoc.passportVerified
                        ? tr(lang, 'تم التحقق والتوثيق', 'Vérifié et validé')
                        : tr(lang, 'بانتظار التوثيق', 'À vérifier')
                    }
                  />
                </div>
              </div>
            </div>

            {/* Latest File Updates Timeline */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 tv-card rounded-3xl p-7 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-display text-2xl font-bold text-[#1C080A]">
                    {tr(lang, 'آخر تحديثات ملفك', 'Dernières mises à jour')}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTab('bookings')}
                    className="text-[13.5px] font-bold text-[#630A13] hover:underline cursor-pointer"
                  >
                    {tr(lang, 'عرض التفاصيل', 'Voir tout')}
                  </button>
                </div>
                {allUpdates.length === 0 ? (
                  <p className="text-[14.5px] text-[#6C5356] bg-[#FAF6F1] rounded-2xl p-5">
                    {tr(
                      lang,
                      'ستظهر هنا كل تحديثات حالة الحجز والدفعات فور إضافتها من طرف الوكالة',
                      'Les mises à jour de votre dossier s’afficheront ici'
                    )}
                  </p>
                ) : (
                  <ul className="divide-y divide-[#F0E8E0]">
                    {allUpdates.slice(0, 6).map((ev) => (
                      <li key={ev.id} className="py-3.5 flex items-start gap-3">
                        <div className="w-9 h-9 rounded-xl bg-[#F6ECEE] text-[#630A13] flex items-center justify-center shrink-0 mt-0.5">
                          <Clock className="w-4 h-4" strokeWidth={1.75} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[14.5px] font-semibold text-[#1C080A]">
                            {tr(lang, ev.noteAr, ev.noteFr)}
                          </p>
                          <p className="font-mono text-xs text-[#6C5356] mt-0.5">
                            {ev.bookingRef}
                            {ev.createdAt?.toDate
                              ? ` · ${ev.createdAt.toDate().toLocaleDateString(lang === 'ar' ? 'ar-DZ' : 'fr-FR')}`
                              : ''}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Quick Portal Actions */}
              <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { id: 'bookings' as CustomerPortalTab, icon: CalendarCheck2, title: tr(lang, 'حجوزاتي', 'Réservations'), sub: tr(lang, 'الحالة والتحديثات', 'Statut et suivi') },
                  { id: 'payments' as CustomerPortalTab, icon: CreditCard, title: tr(lang, 'وصل دفع', 'Paiements'), sub: tr(lang, 'CCP و BaridiMob', 'Virements vérifiés') },
                  { id: 'documents' as CustomerPortalTab, icon: FileUp, title: tr(lang, 'الوثائق', 'Documents'), sub: tr(lang, 'رفع الجواز والملفات', 'Envoi sécurisé') },
                  { id: 'announcements' as CustomerPortalTab, icon: Megaphone, title: tr(lang, 'الإعلانات', 'Annonces'), sub: tr(lang, 'تنبيهات الوكالة', 'Actualités') },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className="tv-card tv-card-hover rounded-3xl p-5 text-start flex flex-col gap-3.5 cursor-pointer"
                  >
                    <div className="w-11 h-11 rounded-2xl bg-[#F6ECEE] text-[#630A13] flex items-center justify-center">
                      <item.icon className="w-5 h-5" strokeWidth={1.75} />
                    </div>
                    <div>
                      <p className="text-[15.5px] font-bold text-[#1C080A]">{item.title}</p>
                      <p className="text-[13px] text-[#6C5356] mt-0.5">{item.sub}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'bookings' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="font-display text-3xl font-bold text-[#1C080A]">
                {tr(lang, 'سجل حجوزاتي وتحديثات الملف', 'Mes réservations et suivi')}
              </h2>
              <Button variant="secondary" onClick={onOpenPublicSite}>
                <Globe2 className="w-4 h-4" strokeWidth={1.75} />
                {tr(lang, 'طلب رحلة جديدة من الموقع العام', 'Nouvelle demande sur le site')}
              </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {bookings.map((b) => {
                const pct =
                  b.totalAmount > 0
                    ? Math.min(100, Math.round((b.paidAmount / b.totalAmount) * 100))
                    : 0;
                const bUpdates = historyByBooking[b.id] || [];
                return (
                  <div key={b.id} className="tv-card rounded-3xl overflow-hidden flex flex-col">
                    <div className="relative h-36 overflow-hidden">
                      <img
                        src={getCategoryImage(b.categoryId)}
                        alt={b.destination}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#1A0204]/85 via-[#1A0204]/30 to-transparent" />
                      <div className="absolute bottom-4 inset-x-6 flex items-end justify-between gap-3">
                        <div>
                          <p className="font-mono text-[12.5px] text-[#D8BE90]">{b.bookingRef}</p>
                          <h3 className="font-display text-2xl font-bold text-[#FAF5EE]">
                            {b.destination || tr(lang, b.offerTitleAr || '', b.offerTitleFr || '')}
                          </h3>
                        </div>
                        <StatusText
                          tone={
                            b.status === 'confirmed' || b.status === 'completed'
                              ? 'success'
                              : b.status === 'cancelled'
                                ? 'danger'
                                : 'warning'
                          }
                          label={BOOKING_STATUS_LABELS[b.status][lang]}
                        />
                      </div>
                    </div>

                    <div className="p-6 space-y-5 flex-1 flex flex-col justify-between">
                      <div className="space-y-4">
                        <div className="grid grid-cols-3 gap-3 text-[13.5px]">
                          <div>
                            <span className="text-[#6C5356] block mb-0.5">{tr(lang, 'تاريخ السفر', 'Départ')}</span>
                            <span className="font-mono font-semibold text-[#1C080A]">{b.travelDate}</span>
                          </div>
                          <div>
                            <span className="text-[#6C5356] block mb-0.5">{tr(lang, 'المدفوع', 'Payé')}</span>
                            <span className="font-mono font-semibold text-[#14532D]">{formatDzd(b.paidAmount, lang)}</span>
                          </div>
                          <div>
                            <span className="text-[#6C5356] block mb-0.5">{tr(lang, 'المتبقي', 'Reste')}</span>
                            <span className="font-mono font-bold text-[#630A13]">{formatDzd(b.remainingBalance, lang)}</span>
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <div className="flex justify-between text-[12.5px] text-[#6C5356] font-mono">
                            <span>{tr(lang, 'نسبة السداد', 'Progression')}</span>
                            <span>{pct}%</span>
                          </div>
                          <div className="w-full h-2.5 bg-[#EFE8E0] rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#630A13] to-[#B8935A] transition-all duration-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        {bUpdates.length > 0 && (
                          <div className="pt-3 border-t border-[#F0E8E0] space-y-2">
                            <p className="text-[12.5px] font-bold text-[#6C5356]">
                              {tr(lang, 'تحديثات الملف', 'Historique')}
                            </p>
                            <ul className="space-y-2">
                              {bUpdates.slice(0, 4).map((ev) => (
                                <li key={ev.id} className="text-[13.5px] text-[#3B2326] bg-[#FAF6F1] rounded-xl px-3.5 py-2.5 flex items-start justify-between gap-2">
                                  <span>{tr(lang, ev.noteAr, ev.noteFr)}</span>
                                  <span className="font-mono text-[11px] text-[#8A7174] shrink-0">
                                    {ev.createdAt?.toDate
                                      ? ev.createdAt.toDate().toLocaleDateString(lang === 'ar' ? 'ar-DZ' : 'fr-FR')
                                      : ''}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>

                      {b.remainingBalance > 0 && b.status !== 'cancelled' && (
                        <Button
                          size="md"
                          className="w-full"
                          onClick={() => {
                            setPayBookingId(b.id);
                            setPayAmount(String(b.remainingBalance));
                            setPayModalOpen(true);
                          }}
                        >
                          <Upload className="w-4 h-4" strokeWidth={1.75} />
                          {tr(lang, 'رفع وصل دفع (CCP / BaridiMob)', 'Déposer un reçu')}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'payments' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="tv-wine-surface rounded-3xl p-8 text-[#FAF5EE] shadow-xl border border-[#D8BE90]/25 space-y-5">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#D8BE90]/20 text-[#D8BE90] flex items-center justify-center">
                    <Landmark className="w-6 h-6" strokeWidth={1.75} />
                  </div>
                  <div>
                    <p className="text-[13.5px] text-[#E8CDD0]">{tr(lang, 'حساب بريد الجزائر (CCP)', 'Compte CCP')}</p>
                    <p className="font-display text-2xl font-bold">Algérie Poste</p>
                  </div>
                </div>
                <p className="font-mono text-2xl font-bold tracking-wider" dir="ltr">
                  {agencySettings?.ccpAccount
                    ? `${agencySettings.ccpAccount}  Clé ${agencySettings.ccpKey || ''}`
                    : tr(lang, 'غير محدد بعد — تواصل مع الوكالة', 'Non configuré')}
                </p>
                {agencySettings?.ccpHolder && (
                  <p className="text-[14.5px] text-[#E8CDD0] pt-3 border-t border-white/15">
                    {agencySettings.ccpHolder}
                  </p>
                )}
              </div>

              <div className="bg-gradient-to-br from-[#FBF6EE] to-[#EFE5D6] rounded-3xl p-8 border border-[#D8BE90]/50 shadow-lg space-y-5 text-[#1C080A]">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#4A070D] text-[#D8BE90] flex items-center justify-center">
                    <Smartphone className="w-6 h-6" strokeWidth={1.75} />
                  </div>
                  <div>
                    <p className="text-[13.5px] text-[#6C5356]">{tr(lang, 'بريدي موب (RIP)', 'BaridiMob (RIP)')}</p>
                    <p className="font-display text-2xl font-bold">BaridiMob</p>
                  </div>
                </div>
                <p className="font-mono text-xl sm:text-2xl font-bold text-[#4A070D] break-all" dir="ltr">
                  {agencySettings?.baridimobRip || tr(lang, 'غير محدد بعد', 'Non configuré')}
                </p>
                {(agencySettings?.paymentInstructionsAr || agencySettings?.paymentInstructionsFr) && (
                  <p className="text-[14px] text-[#482E31] pt-3 border-t border-[#D8BE90]/40 leading-relaxed">
                    {tr(lang, agencySettings.paymentInstructionsAr || '', agencySettings.paymentInstructionsFr || '')}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="font-display text-3xl font-bold text-[#1C080A]">
                {tr(lang, 'سجل المدفوعات وإيصالات التحقق', 'Historique des paiements')}
              </h2>
              {bookings.length > 0 && (
                <Button
                  size="lg"
                  onClick={() => {
                    const first = bookings.find((b) => b.status !== 'cancelled') || bookings[0];
                    setPayBookingId(first.id);
                    setPayAmount(String(first.remainingBalance || ''));
                    setPayModalOpen(true);
                  }}
                >
                  <Upload className="w-5 h-5" strokeWidth={1.75} />
                  {tr(lang, 'إرسال وصل دفع', 'Soumettre un reçu')}
                </Button>
              )}
            </div>

            {payments.length === 0 ? (
              <EmptyState
                icon={CreditCard}
                title={tr(lang, 'لا توجد مدفوعات مسجلة', 'Aucun paiement enregistré')}
                description={tr(
                  lang,
                  'بعد التحويل عبر CCP أو BaridiMob ارفع الوصل هنا لتقوم الوكالة بالتحقق منه',
                  'Déposez votre reçu CCP ou BaridiMob ici pour vérification'
                )}
              />
            ) : (
              <div className="tv-card rounded-3xl divide-y divide-[#EFE8E0] overflow-hidden">
                {payments.map((p) => (
                  <div key={p.id} className="p-6 flex flex-wrap items-center justify-between gap-4 hover:bg-[#FAF5EE]/60 transition-colors">
                    <div>
                      <p className="text-[16px] font-bold text-[#1C080A]">
                        {p.bookingRef} · {PAYMENT_METHOD_LABELS[p.method][lang]}
                      </p>
                      <p className="font-mono text-[13.5px] text-[#6C5356] mt-1">
                        {p.transactionRef} · {p.paymentDate}
                      </p>
                      {p.status === 'rejected' && p.rejectionReason && (
                        <p className="text-[13.5px] font-medium text-[#7F1D1D] mt-1.5 bg-[#FEF2F2] px-3 py-1.5 rounded-lg inline-block">
                          {p.rejectionReason}
                        </p>
                      )}
                    </div>
                    <div className="text-end space-y-1.5">
                      <p className="font-mono tabular-nums text-xl font-bold text-[#1C080A]">
                        {formatDzd(p.amount, lang)}
                      </p>
                      <StatusText
                        tone={p.status === 'approved' ? 'success' : p.status === 'rejected' ? 'danger' : 'warning'}
                        label={VERIFICATION_LABELS[p.status][lang]}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'documents' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            <form
              onSubmit={(e) => void handleUploadDocument(e)}
              className="lg:col-span-6 tv-card rounded-3xl p-8 space-y-6"
            >
              <div>
                <h2 className="font-display text-3xl font-bold text-[#1C080A]">
                  {tr(lang, 'رفع جواز السفر أو الوثائق المطلوبة', 'Déposer un passeport ou document')}
                </h2>
                <p className="text-[14.5px] text-[#6C5356] mt-1.5">
                  {tr(lang, 'صيغ مدعومة: JPG، PNG، WEBP أو PDF بحجم أقصى 5 ميجابايت', 'Formats acceptés : JPG, PNG, WEBP ou PDF (max 5 Mo)')}
                </p>
              </div>
              <Field label={tr(lang, 'نوع الوثيقة', 'Type')}>
                <select className={inputClass} value={docType} onChange={(e) => setDocType(e.target.value as DocumentType)}>
                  <option value="passport">{tr(lang, 'جواز السفر', 'Passeport')}</option>
                  <option value="visa">{tr(lang, 'تأشيرة', 'Visa')}</option>
                  <option value="photo">{tr(lang, 'صورة شخصية', 'Photo')}</option>
                  <option value="other">{tr(lang, 'وثيقة أخرى', 'Autre')}</option>
                </select>
              </Field>
              <label className="block bg-[#FAF5EE] border border-[#D9CCC0] hover:border-[#630A13]/50 rounded-2xl p-7 text-center cursor-pointer transition-colors">
                <div className="w-12 h-12 rounded-2xl bg-white border border-[#E8DFD5] text-[#630A13] flex items-center justify-center mx-auto mb-3 shadow-sm">
                  <Upload className="w-6 h-6" strokeWidth={1.75} />
                </div>
                <p className="text-[15px] font-semibold text-[#1C080A]">
                  {docFile ? docFile.name : tr(lang, 'اختر ملفاً من جهازك', 'Sélectionner un fichier')}
                </p>
                <p className="text-[13px] text-[#6C5356] mt-1">
                  {tr(lang, 'حماية تامة للوثائق الشخصية', 'Stockage sécurisé et privé')}
                </p>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf"
                  onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                  className="sr-only"
                  required
                />
              </label>
              <Button type="submit" size="lg" className="w-full" disabled={uploadingDoc || !docFile}>
                <Upload className="w-5 h-5" strokeWidth={1.75} />
                {uploadingDoc ? tr(lang, 'جارٍ الرفع', 'Envoi') : tr(lang, 'رفع الوثيقة بأمان', 'Téléverser')}
              </Button>
            </form>

            <div className="lg:col-span-6 space-y-4">
              <h3 className="font-display text-2xl font-bold text-[#1C080A]">
                {tr(lang, 'وثائقي المرفوعة', 'Documents transmis')}
              </h3>
              {documents.length === 0 ? (
                <EmptyState
                  icon={FileUp}
                  title={tr(lang, 'لم تُرفع أي وثائق بعد', 'Aucun document transmis')}
                  description={tr(
                    lang,
                    'بعد رفع صورة جواز السفر يمكنك متابعة حالة التحقق منها هنا',
                    'Suivez ici la validation de vos pièces justificatives'
                  )}
                />
              ) : (
                <div className="tv-card rounded-3xl divide-y divide-[#EFE8E0] overflow-hidden">
                  {documents.map((d) => (
                    <div key={d.id} className="p-5 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#F6ECEE] text-[#630A13] flex items-center justify-center shrink-0">
                          <CheckCircle2 className="w-5 h-5" strokeWidth={1.75} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[15px] font-semibold text-[#1C080A] truncate">{d.fileName}</p>
                          <p className="text-[13px] text-[#6C5356]">{d.docType}</p>
                          {d.reviewNote && <p className="text-[13px] text-[#482E31] mt-0.5">{d.reviewNote}</p>}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <StatusText
                          tone={d.status === 'approved' ? 'success' : d.status === 'rejected' ? 'danger' : 'warning'}
                          label={VERIFICATION_LABELS[d.status][lang]}
                        />
                        {d.fileUrl && (
                          <a href={d.fileUrl} target="_blank" rel="noreferrer" className="w-9 h-9 rounded-xl border border-[#E8DFD5] flex items-center justify-center text-[#630A13] hover:bg-[#F6ECEE]">
                            <ExternalLink className="w-4 h-4" strokeWidth={1.75} />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'announcements' && (
          <div className="space-y-5 max-w-4xl">
            {announcements.length === 0 ? (
              <EmptyState
                icon={Megaphone}
                title={tr(lang, 'لا توجد إعلانات حالياً', 'Aucune annonce')}
                description={tr(
                  lang,
                  'ستظهر هنا تحديثات ومستجدات وكالة ثريا للأسفار',
                  'Les actualités de l’agence s’afficheront ici'
                )}
              />
            ) : (
              announcements.map((a) => (
                <div key={a.id} className="tv-card rounded-3xl p-7 lg:p-8 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#F6ECEE] text-[#630A13] flex items-center justify-center">
                      <Megaphone className="w-5 h-5" strokeWidth={1.75} />
                    </div>
                    <h3 className="font-display text-2xl lg:text-3xl font-bold text-[#1C080A]">
                      {tr(lang, a.titleAr, a.titleFr)}
                    </h3>
                  </div>
                  <p className="text-[15.5px] text-[#482E31] leading-relaxed whitespace-pre-line">
                    {tr(lang, a.bodyAr, a.bodyFr)}
                  </p>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'profile' && (
          <form onSubmit={(e) => void handleSaveProfile(e)} className="tv-card rounded-3xl p-8 lg:p-10 space-y-6 max-w-2xl">
            <div className="flex items-center gap-4 pb-5 border-b border-[#EFE8E0]">
              <div className="w-16 h-16 rounded-2xl tv-wine-surface text-[#D8BE90] font-display text-3xl font-bold flex items-center justify-center shadow-lg">
                {(customerDoc.fullName || profile?.displayName || 'T').charAt(0)}
              </div>
              <div>
                <h2 className="font-display text-3xl font-bold text-[#1C080A]">
                  {customerDoc.fullName}
                </h2>
                <p className="font-mono text-[14px] text-[#6C5356]" dir="ltr">{profile?.email}</p>
              </div>
            </div>
            <Field label={tr(lang, 'رقم الهاتف', 'Téléphone')}>
              <input className={`${inputClass} font-mono`} dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </Field>
            <Field label={tr(lang, 'العنوان', 'Adresse')}>
              <input className={inputClass} value={address} onChange={(e) => setAddress(e.target.value)} />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <Field label={tr(lang, 'رقم جواز السفر', 'N° Passeport')}>
                <input className={`${inputClass} font-mono`} dir="ltr" value={passportNumber} onChange={(e) => setPassportNumber(e.target.value)} />
              </Field>
              <Field label={tr(lang, 'تاريخ انتهاء الصلاحية', 'Date expiration')}>
                <input type="date" className={`${inputClass} font-mono`} value={passportExpiry} onChange={(e) => setPassportExpiry(e.target.value)} />
              </Field>
            </div>
            <div className="pt-3">
              <Button type="submit" size="lg" disabled={savingProfile}>
                {savingProfile ? tr(lang, 'جارٍ الحفظ', 'Enregistrement') : tr(lang, 'حفظ التعديلات', 'Enregistrer')}
              </Button>
            </div>
          </form>
        )}
      </div>

      {/* Submit Payment Receipt Modal */}
      <Modal
        open={payModalOpen}
        onClose={() => setPayModalOpen(false)}
        title={tr(lang, 'رفع وصل دفع (CCP / BaridiMob)', 'Déposer un reçu de paiement')}
        subtitle={tr(
          lang,
          'سيتم التحقق من الوصل يدوياً وإشعارك فور الاعتماد',
          'Vérification manuelle par notre équipe puis notification immédiate'
        )}
      >
        <form onSubmit={(e) => void handleSubmitReceipt(e)} className="space-y-5">
          <Field label={tr(lang, 'الحجز', 'Réservation')} required>
            <select className={inputClass} value={payBookingId} onChange={(e) => setPayBookingId(e.target.value)} required>
              {bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.bookingRef} — {b.destination} ({formatDzd(b.remainingBalance, lang)})
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <Field label={tr(lang, 'المبلغ المحوّل (د.ج)', 'Montant versé (DA)')} required>
              <input type="number" min={1} className={`${inputClass} font-mono`} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} required />
            </Field>
            <Field label={tr(lang, 'وسيلة التحويل', 'Méthode')} required>
              <select className={inputClass} value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}>
                <option value="ccp">{PAYMENT_METHOD_LABELS.ccp[lang]}</option>
                <option value="baridimob">{PAYMENT_METHOD_LABELS.baridimob[lang]}</option>
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <Field label={tr(lang, 'رقم مرجع العملية', 'N° référence')} required>
              <input className={`${inputClass} font-mono`} dir="ltr" value={payRef} onChange={(e) => setPayRef(e.target.value)} required />
            </Field>
            <Field label={tr(lang, 'تاريخ الدفع', 'Date')} required>
              <input type="date" className={`${inputClass} font-mono`} value={payDate} onChange={(e) => setPayDate(e.target.value)} required />
            </Field>
          </div>
          <Field label={tr(lang, 'صورة الوصل (اختياري أو JPG/PNG/PDF)', 'Image du reçu')}>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.pdf"
              onChange={(e) => setPayFile(e.target.files?.[0] || null)}
              className="block w-full text-[14px] text-[#482E31] file:me-3 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-[13.5px] file:font-semibold file:bg-[#F6ECEE] file:text-[#630A13] cursor-pointer"
            />
          </Field>
          <div className="flex justify-end gap-3 pt-5 border-t border-[#E8DFD5]">
            <Button variant="secondary" type="button" onClick={() => setPayModalOpen(false)}>
              {tr(lang, 'إلغاء', 'Annuler')}
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? tr(lang, 'جارٍ الإرسال', 'Envoi') : tr(lang, 'إرسال للمراجعة', 'Soumettre')}
            </Button>
          </div>
        </form>
      </Modal>
    </SidebarLayout>
  );
}
