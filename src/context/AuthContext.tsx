import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type { Language, PortalInvite, UserProfile, UserRole } from '../types/models';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  lang: Language;
  dir: 'rtl' | 'ltr';
  isStaff: boolean;
  isAdmin: boolean;
  isCustomer: boolean;
  setLang: (next: Language) => void;
  toggleLang: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithCustomerEmail: (email: string, password: string, inviteToken?: string) => Promise<void>;
  registerCustomerWithInvite: (email: string, password: string, inviteToken: string) => Promise<void>;
  claimPortalInviteForCurrentUser: (inviteToken: string) => Promise<void>;
  sendCustomerPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const LANG_STORAGE_KEY = 'thoriya_voyages_lang';

function getInitialLang(): Language {
  try {
    const stored = localStorage.getItem(LANG_STORAGE_KEY);
    if (stored === 'fr' || stored === 'ar') return stored;
  } catch {
    // ignore storage errors
  }
  return 'ar';
}

function mapFirebaseAuthError(code: string, lang: Language): string {
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return lang === 'ar'
      ? 'البريد الإلكتروني الشخصي أو كلمة المرور غير صحيحة'
      : 'E-mail personnel ou mot de passe incorrect';
  }
  if (code === 'auth/email-already-in-use') {
    return lang === 'ar'
      ? 'هذا البريد مسجل مسبقاً — يرجى التبديل إلى تبويب تسجيل الدخول لإدخال كلمة مرورك وربط الحجز الجديد'
      : 'Cet e-mail est déjà enregistré. Passez à l’onglet Connexion pour lier votre réservation';
  }
  if (code === 'auth/weak-password') {
    return lang === 'ar'
      ? 'يرجى اختيار كلمة مرور أقوى (8 أحرف على الأقل)'
      : 'Choisissez un mot de passe d’au moins 8 caractères';
  }
  if (code === 'auth/invalid-email') {
    return lang === 'ar'
      ? 'صيغة البريد الإلكتروني غير صحيحة'
      : 'Format d’adresse e-mail invalide';
  }
  if (code === 'auth/too-many-requests') {
    return lang === 'ar'
      ? 'محاولات كثيرة متتالية — يرجى الانتظار قليلاً ثم المحاولة مرة أخرى'
      : 'Trop de tentatives. Veuillez patienter avant de réessayer';
  }
  if (code === 'auth/operation-not-allowed') {
    return lang === 'ar'
      ? 'تسجيل الدخول بالبريد وكلمة المرور غير مفعّل بعد في إعدادات Firebase (Authentication → Sign-in method → Email/Password)'
      : 'La connexion e-mail/mot de passe doit être activée dans Firebase Console (Email/Password)';
  }
  return lang === 'ar'
    ? 'تعذر إتمام العملية الآن — يرجى المحاولة مرة أخرى أو التواصل مع الوكالة'
    : 'Impossible de terminer l’opération. Veuillez réessayer ou contacter l’agence';
}

function isValidInviteId(raw: string): boolean {
  return /^[a-zA-Z0-9_-]{8,128}$/.test(raw.trim());
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [lang, setLangState] = useState<Language>(getInitialLang);
  const claimingInviteRef = useRef(false);

  const dir: 'rtl' | 'ltr' = lang === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, [lang, dir]);

  const setLang = useCallback(
    (next: Language) => {
      setLangState(next);
      if (firebaseUser && profile && profile.preferredLang !== next) {
        void updateDoc(doc(db, 'users', firebaseUser.uid), {
          preferredLang: next,
          updatedAt: serverTimestamp(),
        }).catch(() => {
          // non-critical preference sync
        });
      }
    },
    [firebaseUser, profile]
  );

  const toggleLang = useCallback(() => {
    setLang(lang === 'ar' ? 'fr' : 'ar');
  }, [lang, setLang]);

  const resolveOrCreateProfile = useCallback(
    async (user: User, fallbackDisplayName?: string): Promise<UserProfile> => {
      const userRef = doc(db, 'users', user.uid);
      const emailLower = (user.email || '').toLowerCase();
      const isBootstrapAdmin =
        user.emailVerified && emailLower === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

      let snap;
      try {
        snap = await getDoc(userRef);
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
      }

      if (snap.exists()) {
        const existing = snap.data() as UserProfile;
        if (existing.role === 'customer' && !isBootstrapAdmin && user.emailVerified) {
          try {
            const staffDoc = await getDoc(doc(db, 'settings', 'staff'));
            if (staffDoc.exists()) {
              const emails: string[] = Array.isArray(staffDoc.data().employeeEmails)
                ? staffDoc.data().employeeEmails.map((e: string) => e.toLowerCase())
                : [];
              if (emails.includes(emailLower)) {
                await updateDoc(userRef, {
                  role: 'employee',
                  displayName: (user.displayName || existing.displayName).slice(0, 120),
                  updatedAt: serverTimestamp(),
                });
                return { ...existing, role: 'employee' };
              }
            }
          } catch {
            // Expected if user is not listed in settings/staff
          }
        }
        return existing;
      }

      let role: UserRole = 'customer';
      if (isBootstrapAdmin) {
        role = 'admin';
      } else if (user.emailVerified) {
        try {
          const staffDoc = await getDoc(doc(db, 'settings', 'staff'));
          if (staffDoc.exists()) {
            const emails: string[] = Array.isArray(staffDoc.data().employeeEmails)
              ? staffDoc.data().employeeEmails.map((e: string) => e.toLowerCase())
              : [];
            if (emails.includes(emailLower)) {
              role = 'employee';
            }
          }
        } catch {
          role = 'customer';
        }
      }

      const displayName = (
        fallbackDisplayName ||
        user.displayName ||
        emailLower.split('@')[0] ||
        'Client'
      ).slice(0, 120);
      const newProfile: Omit<UserProfile, 'createdAt' | 'updatedAt'> & {
        createdAt: ReturnType<typeof serverTimestamp>;
        updatedAt: ReturnType<typeof serverTimestamp>;
      } = {
        uid: user.uid,
        email: emailLower.slice(0, 200),
        displayName,
        ...(user.photoURL ? { photoURL: user.photoURL.slice(0, 600) } : {}),
        role,
        preferredLang: lang,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(userRef, newProfile);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `users/${user.uid}`);
      }

      return {
        uid: user.uid,
        email: emailLower,
        displayName,
        photoURL: user.photoURL || undefined,
        role,
        preferredLang: lang,
      };
    },
    [lang]
  );

  const fetchAndValidateInvite = useCallback(
    async (rawToken: string): Promise<PortalInvite> => {
      const tokenId = rawToken.trim();
      if (!isValidInviteId(tokenId)) {
        throw new Error(
          lang === 'ar'
            ? 'رمز التفعيل غير صالح — تأكد من نسخ الرابط أو الرمز كما وصل من الوكالة'
            : 'Code d’activation invalide. Vérifiez le lien reçu de l’agence'
        );
      }
      const inviteSnap = await getDoc(doc(db, 'portalInvites', tokenId));
      if (!inviteSnap.exists()) {
        throw new Error(
          lang === 'ar'
            ? 'لم يُعثر على رابط التفعيل — يرجى طلب رابط جديد من وكالة ثريا'
            : 'Lien d’activation introuvable. Demandez un nouveau lien à l’agence'
        );
      }
      const invite = inviteSnap.data() as PortalInvite;
      if (invite.used) {
        throw new Error(
          lang === 'ar'
            ? 'تم استخدام رابط التفعيل هذا مسبقاً — يرجى تسجيل الدخول ببريدك الشخصي وكلمة مرورك'
            : 'Ce lien d’activation a déjà été utilisé. Connectez-vous avec votre e-mail et mot de passe'
        );
      }
      return invite;
    },
    [lang]
  );

  const executeAtomicInviteClaim = useCallback(
    async (user: User, invite: PortalInvite, ensureUserDoc: boolean) => {
      const batch = writeBatch(db);
      const emailLower = (user.email || '').toLowerCase();

      if (ensureUserDoc) {
        const userRef = doc(db, 'users', user.uid);
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
          batch.set(userRef, {
            uid: user.uid,
            email: emailLower.slice(0, 200),
            displayName: (invite.customerName || user.displayName || emailLower.split('@')[0] || 'Client').slice(0, 120),
            role: 'customer',
            phone: (invite.customerPhone || '').slice(0, 30),
            preferredLang: lang,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      // Check whether this user already owns a customer doc for this customerId
      let alreadyLinkedCustomer = false;
      try {
        const existingCustQuery = query(
          collection(db, 'customers'),
          where('userId', '==', user.uid),
          limit(1)
        );
        const custQuerySnap = await getDocs(existingCustQuery);
        if (custQuerySnap.docs.some((d) => d.id === invite.customerId)) {
          alreadyLinkedCustomer = true;
        }
      } catch {
        // Proceed with standard claim update (rules still enforce ownership)
      }

      if (!alreadyLinkedCustomer) {
        batch.update(doc(db, 'customers', invite.customerId), {
          userId: user.uid,
          portalInviteId: invite.id,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
      }

      batch.update(doc(db, 'bookings', invite.bookingId), {
        customerUserId: user.uid,
        portalInviteId: invite.id,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });

      batch.update(doc(db, 'portalInvites', invite.id), {
        used: true,
        claimedByUid: user.uid,
        usedAt: serverTimestamp(),
      });

      await batch.commit();
    },
    [lang]
  );

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    const p = await resolveOrCreateProfile(auth.currentUser);
    setProfile(p);
  }, [resolveOrCreateProfile]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        if (claimingInviteRef.current) {
          setAuthReady(true);
          return;
        }
        try {
          const resolved = await resolveOrCreateProfile(user);
          setProfile(resolved);
          setAuthError(null);
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : String(err));
          setProfile(null);
        }
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [resolveOrCreateProfile]);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setAuthError(
          lang === 'ar'
            ? 'تعذر تسجيل الدخول عبر Google — يرجى المحاولة مرة أخرى'
            : 'La connexion Google a échoué. Veuillez réessayer'
        );
      }
    } finally {
      setSigningIn(false);
    }
  }, [lang]);

  const signInWithCustomerEmail = useCallback(
    async (email: string, password: string, inviteToken?: string) => {
      setSigningIn(true);
      setAuthError(null);
      const hasInvite = Boolean(inviteToken && inviteToken.trim());
      if (hasInvite) claimingInviteRef.current = true;
      try {
        const cleanEmail = email.trim().toLowerCase();
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        if (hasInvite && inviteToken) {
          const invite = await fetchAndValidateInvite(inviteToken);
          await executeAtomicInviteClaim(cred.user, invite, true);
        }
        const resolved = await resolveOrCreateProfile(cred.user);
        setProfile(resolved);
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code || '';
        const msg = code
          ? mapFirebaseAuthError(code, lang)
          : err instanceof Error
            ? err.message
            : mapFirebaseAuthError('', lang);
        setAuthError(msg);
        throw new Error(msg);
      } finally {
        claimingInviteRef.current = false;
        setSigningIn(false);
      }
    },
    [executeAtomicInviteClaim, fetchAndValidateInvite, lang, resolveOrCreateProfile]
  );

  const registerCustomerWithInvite = useCallback(
    async (email: string, password: string, inviteToken: string) => {
      setSigningIn(true);
      setAuthError(null);
      claimingInviteRef.current = true;
      try {
        const cleanEmail = email.trim().toLowerCase();
        if (password.length < 8) {
          throw new Error(
            lang === 'ar'
              ? 'يرجى اختيار كلمة مرور مكونة من 8 أحرف على الأقل'
              : 'Le mot de passe doit contenir au moins 8 caractères'
          );
        }

        // Validate invite BEFORE creating Firebase Auth account
        const invite = await fetchAndValidateInvite(inviteToken);

        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        try {
          await updateProfile(cred.user, {
            displayName: invite.customerName.slice(0, 120),
          });
        } catch {
          // non-blocking displayName update
        }

        try {
          await executeAtomicInviteClaim(cred.user, invite, true);
        } catch (claimErr) {
          // Log clearly; avoid silent orphan state
          console.error('Portal invite claim failed:', claimErr);
          throw new Error(
            lang === 'ar'
              ? 'تم إنشاء حسابك الشخصي، لكن تعذر ربط ملف الحجز تلقائياً — تأكد من أن الحجز مؤكد لدى الوكالة أو أعد المحاولة من رابط واتساب'
              : 'Compte créé, mais la liaison avec la réservation a échoué. Vérifiez que la réservation est confirmée auprès de l’agence'
          );
        }

        // Non-blocking verification email so customer can verify their personal email
        void sendEmailVerification(cred.user).catch(() => {
          // ignore email dispatch limits
        });

        const resolved = await resolveOrCreateProfile(cred.user, invite.customerName);
        setProfile(resolved);
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code || '';
        const msg = code
          ? mapFirebaseAuthError(code, lang)
          : err instanceof Error
            ? err.message
            : mapFirebaseAuthError('', lang);
        setAuthError(msg);
        throw new Error(msg);
      } finally {
        claimingInviteRef.current = false;
        setSigningIn(false);
      }
    },
    [executeAtomicInviteClaim, fetchAndValidateInvite, lang, resolveOrCreateProfile]
  );

  const claimPortalInviteForCurrentUser = useCallback(
    async (inviteToken: string) => {
      if (!auth.currentUser) {
        throw new Error(
          lang === 'ar'
            ? 'يرجى تسجيل الدخول أولاً'
            : 'Veuillez vous connecter d’abord'
        );
      }
      setSigningIn(true);
      setAuthError(null);
      try {
        const invite = await fetchAndValidateInvite(inviteToken);
        await executeAtomicInviteClaim(auth.currentUser, invite, false);
        const resolved = await resolveOrCreateProfile(auth.currentUser);
        setProfile(resolved);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : mapFirebaseAuthError('', lang);
        setAuthError(msg);
        throw new Error(msg);
      } finally {
        setSigningIn(false);
      }
    },
    [executeAtomicInviteClaim, fetchAndValidateInvite, lang, resolveOrCreateProfile]
  );

  const sendCustomerPasswordReset = useCallback(
    async (email: string) => {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail) {
        throw new Error(
          lang === 'ar'
            ? 'يرجى إدخال بريدك الإلكتروني الشخصي أولاً'
            : 'Veuillez saisir votre e-mail personnel'
        );
      }
      try {
        await sendPasswordResetEmail(auth, cleanEmail);
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code || '';
        throw new Error(mapFirebaseAuthError(code, lang));
      }
    },
    [lang]
  );

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setFirebaseUser(null);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const isAdmin = profile?.role === 'admin';
  const isStaff = profile?.role === 'admin' || profile?.role === 'employee';
  const isCustomer = profile?.role === 'customer';

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        authReady,
        signingIn,
        authError,
        lang,
        dir,
        isStaff,
        isAdmin,
        isCustomer,
        setLang,
        toggleLang,
        signInWithGoogle,
        signInWithCustomerEmail,
        registerCustomerWithInvite,
        claimPortalInviteForCurrentUser,
        sendCustomerPasswordReset,
        resendVerificationEmail,
        logout,
        refreshProfile,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
