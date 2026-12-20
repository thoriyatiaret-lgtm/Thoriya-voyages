import React, { useMemo, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  Check,
  ExternalLink,
  FileCheck2,
  Pencil,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { createNotification, logActivity } from '../../lib/activity';
import { db, formatDzd, generateSafeId, handleFirestoreError, OperationType } from '../../lib/firebase';
import { tr, VERIFICATION_LABELS } from '../../lib/i18n';
import type { Booking, Customer, CustomerDocument } from '../../types/models';
import {
  Button,
  EmptyState,
  FeedbackBanner,
  Field,
  inputClass,
  Modal,
  StatusText,
} from '../ui/Primitives';

export function CustomersView({
  customers,
  bookings,
}: {
  customers: Customer[];
  bookings: Booking[];
}) {
  const { lang, profile } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [detailCustomer, setDetailCustomer] = useState<Customer | null>(null);
  const [customerDocs, setCustomerDocs] = useState<CustomerDocument[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [passportNumber, setPassportNumber] = useState('');
  const [passportExpiry, setPassportExpiry] = useState('');
  const [nationality, setNationality] = useState('الجزائر / Algérie');
  const [notes, setNotes] = useState('');
  const [passportVerified, setPassportVerified] = useState(false);

  const statsMap = useMemo(() => {
    const m = new Map<string, { bookings: number; balance: number; paid: number }>();
    bookings.forEach((b) => {
      if (b.status === 'cancelled') return;
      const cur = m.get(b.customerId) || { bookings: 0, balance: 0, paid: 0 };
      cur.bookings += 1;
      cur.balance += b.remainingBalance || 0;
      cur.paid += b.paidAmount || 0;
      m.set(b.customerId, cur);
    });
    return m;
  }, [bookings]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.passportNumber || '').toLowerCase().includes(q)
    );
  }, [customers, searchTerm]);

  const openCreate = () => {
    setEditing(null);
    setFullName('');
    setPhone('');
    setEmail('');
    setAddress('');
    setPassportNumber('');
    setPassportExpiry('');
    setNationality('الجزائر / Algérie');
    setNotes('');
    setPassportVerified(false);
    setModalOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setFullName(c.fullName);
    setPhone(c.phone);
    setEmail(c.email);
    setAddress(c.address || '');
    setPassportNumber(c.passportNumber || '');
    setPassportExpiry(c.passportExpiry || '');
    setNationality(c.nationality || '');
    setNotes(c.notes || '');
    setPassportVerified(c.passportVerified);
    setModalOpen(true);
  };

  const openDetails = (c: Customer) => {
    setCustomerDocs([]);
    setDetailCustomer(c);
  };

  React.useEffect(() => {
    if (!detailCustomer) return;
    const q = query(collection(db, 'customers', detailCustomer.id, 'documents'), limit(30));
    return onSnapshot(
      q,
      (snap) => setCustomerDocs(snap.docs.map((d) => d.data() as CustomerDocument)),
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `customers/${detailCustomer.id}/documents`)
    );
  }, [detailCustomer]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !fullName.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      if (editing) {
        await updateDoc(doc(db, 'customers', editing.id), {
          fullName: fullName.trim().slice(0, 140),
          phone: phone.trim().slice(0, 30),
          email: email.trim().toLowerCase().slice(0, 200),
          address: address.trim().slice(0, 250),
          passportNumber: passportNumber.trim().slice(0, 40),
          passportExpiry: passportExpiry.trim().slice(0, 20),
          nationality: nationality.trim().slice(0, 60),
          notes: notes.trim().slice(0, 1000),
          passportVerified,
          updatedBy: profile.uid,
          updatedAt: serverTimestamp(),
        });
        await logActivity(
          profile,
          'update_customer',
          'customers',
          editing.id,
          `تحديث ملف الزبون: ${fullName.trim()}`,
          `Dossier client mis à jour : ${fullName.trim()}`
        );
      } else {
        const id = generateSafeId('cust');
        await setDoc(doc(db, 'customers', id), {
          id,
          userId: '',
          fullName: fullName.trim().slice(0, 140),
          phone: phone.trim().slice(0, 30),
          email: email.trim().toLowerCase().slice(0, 200),
          address: address.trim().slice(0, 250),
          passportNumber: passportNumber.trim().slice(0, 40),
          passportExpiry: passportExpiry.trim().slice(0, 20),
          nationality: nationality.trim().slice(0, 60),
          notes: notes.trim().slice(0, 1000),
          passportVerified,
          createdBy: profile.uid,
          updatedBy: profile.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await logActivity(
          profile,
          'create_customer',
          'customers',
          id,
          `إضافة زبون جديد: ${fullName.trim()}`,
          `Nouveau client : ${fullName.trim()}`
        );
      }
      setModalOpen(false);
      setFeedback({
        type: 'success',
        msg: tr(lang, 'تم حفظ ملف الزبون بنجاح.', 'Dossier client enregistré.'),
      });
    } catch (err) {
      setFeedback({ type: 'error', msg: err instanceof Error ? err.message : String(err) });
      handleFirestoreError(err, OperationType.WRITE, 'customers');
    } finally {
      setSaving(false);
    }
  };

  const reviewDocument = async (
    c: Customer,
    docItem: CustomerDocument,
    decision: 'approved' | 'rejected'
  ) => {
    if (!profile) return;
    const note =
      decision === 'rejected'
        ? window.prompt(tr(lang, 'سبب رفض الوثيقة:', 'Motif du rejet :')) || 'Non conforme'
        : tr(lang, 'تم التحقق من الوثيقة.', 'Document vérifié.');
    try {
      await updateDoc(doc(db, 'customers', c.id, 'documents', docItem.id), {
        status: decision,
        reviewNote: note.slice(0, 500),
        reviewedBy: profile.uid,
        updatedAt: serverTimestamp(),
      });
      if (docItem.docType === 'passport' && decision === 'approved') {
        await updateDoc(doc(db, 'customers', c.id), {
          passportVerified: true,
          updatedBy: profile.uid,
          updatedAt: serverTimestamp(),
        });
      }
      if (c.userId) {
        await createNotification({
          recipientRole: 'customer',
          recipientUid: c.userId,
          type: 'document',
          titleAr: decision === 'approved' ? 'تم قبول وثيقة الجواز' : 'يرجى إعادة رفع الوثيقة',
          titleFr: decision === 'approved' ? 'Document approuvé' : 'Document rejeté',
          bodyAr: note,
          bodyFr: note,
          linkTab: 'documents',
          createdBy: profile.uid,
        });
      }
      await logActivity(
        profile,
        `doc_${decision}`,
        'customerDocuments',
        docItem.id,
        `${decision === 'approved' ? 'اعتماد' : 'رفض'} وثيقة الزبون ${c.fullName}`,
        `Document ${decision === 'approved' ? 'approuvé' : 'rejeté'} pour ${c.fullName}`
      );
      setFeedback({
        type: 'success',
        msg: tr(lang, 'تم تحديث حالة الوثيقة.', 'Statut du document mis à jour.'),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `customers/${c.id}/documents/${docItem.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="relative w-full sm:w-96">
          <Search className="w-5 h-5 text-[#6C5356] absolute start-4 top-1/2 -translate-y-1/2" />
          <input
            className={`${inputClass} ps-12 bg-white`}
            placeholder={tr(lang, 'بحث بالاسم، الهاتف، أو رقم الجواز...', 'Rechercher client, tél, passeport...')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <Button size="lg" onClick={openCreate}>
          <Plus className="w-5 h-5" />
          {tr(lang, 'إضافة زبون', 'Nouveau client')}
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
          icon={Users}
          title={tr(lang, 'لا توجد ملفات زبائن', 'Aucun client trouvé')}
          description={tr(
            lang,
            'أضف ملفات الزبائن لتتبع حجوزاتهم وجوازات سفرهم وأرصدتهم المالية بكل خصوصية.',
            'Créez vos dossiers clients pour suivre réservations, passeports et soldes.'
          )}
          actionLabel={tr(lang, 'إضافة أول زبون', 'Ajouter un client')}
          onAction={openCreate}
        />
      ) : (
        <>
          {/* Mobile Rich Cards */}
          <div className="grid grid-cols-1 gap-4 md:hidden">
            {filtered.map((c) => {
              const st = statsMap.get(c.id) || { bookings: 0, balance: 0, paid: 0 };
              return (
                <div key={c.id} className="tv-card rounded-2xl p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-12 h-12 rounded-2xl bg-[#F6ECEE] text-[#630A13] font-display text-xl font-bold flex items-center justify-center shrink-0">
                        {c.fullName.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-[16px] font-bold text-[#1C080A] truncate">{c.fullName}</h3>
                        <p className="font-mono text-xs text-[#6C5356]">{c.phone || c.email || '—'}</p>
                      </div>
                    </div>
                    <StatusText
                      tone={c.passportVerified ? 'success' : 'warning'}
                      label={c.passportVerified ? tr(lang, 'موثق', 'Vérifié') : tr(lang, 'للمراجعة', 'À vérifier')}
                    />
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-[#EAE1D7]">
                    <div>
                      <span className="text-xs text-[#6C5356] block">{tr(lang, 'الرصيد المتبقي', 'Solde dû')}</span>
                      <span className="font-mono font-semibold text-[#630A13]">{formatDzd(st.balance, lang)}</span>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="secondary" onClick={() => openDetails(c)}>
                        <FileCheck2 className="w-4 h-4" />
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => openEdit(c)}>
                        <Pencil className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Luxury Table */}
          <div className="hidden md:block tv-card rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-[15px]">
                <thead className="bg-[#F9F5F0] text-[13px] font-semibold text-[#6C5356] border-b border-[#EAE1D7]">
                  <tr>
                    <th className="text-start px-6 py-4">{tr(lang, 'الزبون', 'Client')}</th>
                    <th className="text-start px-6 py-4">{tr(lang, 'الاتصال', 'Contact')}</th>
                    <th className="text-start px-6 py-4">{tr(lang, 'جواز السفر', 'Passeport')}</th>
                    <th className="text-end px-6 py-4">{tr(lang, 'الحجوزات', 'Réservations')}</th>
                    <th className="text-end px-6 py-4">{tr(lang, 'الرصيد المتبقي', 'Solde dû')}</th>
                    <th className="text-end px-6 py-4">{tr(lang, 'إجراءات', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E8E0]">
                  {filtered.map((c) => {
                    const st = statsMap.get(c.id) || { bookings: 0, balance: 0, paid: 0 };
                    return (
                      <tr key={c.id} className="hover:bg-[#F9F5F0] transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3.5">
                            <div className="w-11 h-11 rounded-2xl bg-[#F6ECEE] text-[#630A13] font-display text-lg font-bold flex items-center justify-center shrink-0">
                              {c.fullName.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-semibold text-[#1C080A]">{c.fullName}</p>
                              <p className="text-xs text-[#6C5356]">
                                {c.userId ? tr(lang, 'حساب بوابة مفعل', 'Portail actif') : tr(lang, 'ملف وكالة', 'Dossier agence')}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-mono text-[13.5px] text-[#1C080A] tabular-nums">{c.phone || '—'}</p>
                          <p className="text-xs text-[#6C5356]">{c.email || '—'}</p>
                        </td>
                        <td className="px-6 py-4 space-y-1">
                          <p className="font-mono text-[13.5px] text-[#1C080A]">{c.passportNumber || '—'}</p>
                          <StatusText
                            tone={c.passportVerified ? 'success' : 'warning'}
                            label={c.passportVerified ? tr(lang, 'جواز موثق', 'Vérifié') : tr(lang, 'غير موثق', 'À vérifier')}
                          />
                        </td>
                        <td className="px-6 py-4 text-end font-mono tabular-nums font-semibold text-[#1C080A]">
                          {st.bookings}
                        </td>
                        <td className="px-6 py-4 text-end font-mono tabular-nums font-semibold text-[#630A13]">
                          {formatDzd(st.balance, lang)}
                        </td>
                        <td className="px-6 py-4 text-end">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openDetails(c)}
                              className="w-10 h-10 rounded-xl bg-[#F5EFE8] text-[#482E31] hover:bg-[#EAE1D7] flex items-center justify-center cursor-pointer"
                              title={tr(lang, 'الوثائق والتفاصيل', 'Documents')}
                            >
                              <FileCheck2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(c)}
                              className="w-10 h-10 rounded-xl bg-[#F5EFE8] text-[#482E31] hover:bg-[#EAE1D7] flex items-center justify-center cursor-pointer"
                              title={tr(lang, 'تعديل', 'Modifier')}
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          </div>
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editing
            ? tr(lang, 'تعديل بيانات الزبون', 'Modifier le client')
            : tr(lang, 'إضافة ملف زبون جديد', 'Nouveau client')
        }
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-5">
          <Field label={tr(lang, 'الاسم الكامل', 'Nom complet')} required>
            <input className={inputClass} value={fullName} onChange={(e) => setFullName(e.target.value)} required maxLength={140} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={tr(lang, 'رقم الهاتف', 'Téléphone')}>
              <input className={`${inputClass} font-mono`} dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} />
            </Field>
            <Field
              label={tr(
                lang,
                'البريد الإلكتروني الشخصي للزبون (وليس بريد الوكالة)',
                'E-mail personnel du client (pas celui de l’agence)'
              )}
            >
              <input type="email" className={inputClass} dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label={tr(lang, 'رقم جواز السفر', 'N° Passeport')}>
              <input className={`${inputClass} font-mono`} dir="ltr" value={passportNumber} onChange={(e) => setPassportNumber(e.target.value)} maxLength={40} />
            </Field>
            <Field label={tr(lang, 'تاريخ الانتهاء', 'Expiration')}>
              <input type="date" className={`${inputClass} font-mono`} value={passportExpiry} onChange={(e) => setPassportExpiry(e.target.value)} />
            </Field>
            <Field label={tr(lang, 'توثيق الجواز', 'Statut')}>
              <select className={inputClass} value={passportVerified ? '1' : '0'} onChange={(e) => setPassportVerified(e.target.value === '1')}>
                <option value="0">{tr(lang, 'غير موثق', 'À vérifier')}</option>
                <option value="1">{tr(lang, 'موثق', 'Vérifié')}</option>
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={tr(lang, 'العنوان', 'Adresse')}>
              <input className={inputClass} value={address} onChange={(e) => setAddress(e.target.value)} maxLength={250} />
            </Field>
            <Field label={tr(lang, 'الجنسية', 'Nationalité')}>
              <input className={inputClass} value={nationality} onChange={(e) => setNationality(e.target.value)} maxLength={60} />
            </Field>
          </div>
          <Field label={tr(lang, 'ملاحظات خاصة', 'Notes')}>
            <textarea className={inputClass} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />
          </Field>
          <div className="flex items-center justify-end gap-3 pt-5 border-t border-[#EAE1D7]">
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)}>
              {tr(lang, 'إلغاء', 'Annuler')}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? tr(lang, 'جاري الحفظ...', 'Enregistrement...') : tr(lang, 'حفظ', 'Enregistrer')}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!detailCustomer}
        onClose={() => setDetailCustomer(null)}
        title={detailCustomer?.fullName || ''}
        subtitle={detailCustomer ? `${detailCustomer.phone || '—'} · ${detailCustomer.email || '—'}` : undefined}
        maxWidth="max-w-3xl"
      >
        {detailCustomer && (
          <div className="space-y-6">
            <div>
              <h4 className="text-[15px] font-bold text-[#1C080A] mb-3">
                {tr(lang, 'الوثائق وجوازات السفر', 'Documents & passeports')}
              </h4>
              {customerDocs.length === 0 ? (
                <p className="text-[14.5px] text-[#6C5356] bg-[#F9F5F0] rounded-2xl p-5">
                  {tr(lang, 'لم يرفع الزبون أي وثائق بعد.', 'Aucun document déposé.')}
                </p>
              ) : (
                <div className="space-y-3">
                  {customerDocs.map((d) => (
                    <div key={d.id} className="p-4 bg-[#F9F5F0] rounded-2xl flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="text-[15px] font-semibold text-[#1C080A]">{d.fileName}</p>
                        <div className="flex items-center gap-2.5 mt-1">
                          <span className="text-xs text-[#6C5356]">{d.docType}</span>
                          <StatusText
                            tone={d.status === 'approved' ? 'success' : d.status === 'rejected' ? 'danger' : 'warning'}
                            label={VERIFICATION_LABELS[d.status][lang]}
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {d.fileUrl && (
                          <a
                            href={d.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#4A070D] bg-white border border-[#D9CCC0] rounded-xl hover:bg-[#F5EFE8]"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            {tr(lang, 'عرض', 'Ouvrir')}
                          </a>
                        )}
                        {d.status === 'pending' && (
                          <>
                            <Button size="sm" onClick={() => void reviewDocument(detailCustomer, d, 'approved')}>
                              <Check className="w-3.5 h-3.5" />
                              {tr(lang, 'اعتماد', 'Valider')}
                            </Button>
                            <Button size="sm" variant="danger" onClick={() => void reviewDocument(detailCustomer, d, 'rejected')}>
                              <X className="w-3.5 h-3.5" />
                              {tr(lang, 'رفض', 'Rejeter')}
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="text-[15px] font-bold text-[#1C080A] mb-3">
                {tr(lang, 'سجل حجوزات الزبون', 'Historique des réservations')}
              </h4>
              {bookings.filter((b) => b.customerId === detailCustomer.id).length === 0 ? (
                <p className="text-[14.5px] text-[#6C5356]">
                  {tr(lang, 'لا توجد حجوزات مرتبطة بهذا الزبون.', 'Aucune réservation.')}
                </p>
              ) : (
                <div className="space-y-3">
                  {bookings
                    .filter((b) => b.customerId === detailCustomer.id)
                    .map((b) => (
                      <div key={b.id} className="p-4 bg-[#F9F5F0] rounded-2xl flex items-center justify-between gap-4">
                        <div>
                          <p className="font-semibold text-[#1C080A]">{b.destination || b.offerTitleAr}</p>
                          <p className="font-mono text-xs text-[#6C5356] mt-0.5">
                            {b.bookingRef} · {b.travelDate}
                          </p>
                        </div>
                        <div className="text-end font-mono tabular-nums">
                          <p className="font-semibold text-[#1C080A]">{formatDzd(b.totalAmount, lang)}</p>
                          <p className="text-xs text-[#630A13]">
                            {tr(lang, 'المتبقي', 'Reste')} {formatDzd(b.remainingBalance, lang)}
                          </p>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
