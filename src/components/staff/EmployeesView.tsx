import React, { useState } from 'react';
import { deleteDoc, doc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { History, Plus, ShieldCheck, Trash2, UserCog } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { logActivity } from '../../lib/activity';
import { BOOTSTRAP_ADMIN_EMAIL, db, generateSafeId, handleFirestoreError, OperationType } from '../../lib/firebase';
import { ROLE_LABELS, tr } from '../../lib/i18n';
import { TRAVEL_MEDIA } from '../../lib/media';
import type { ActivityLog, StaffAccessSettings, StaffDirectoryEntry } from '../../types/models';
import { LuxuryBanner } from '../ui/MotionPrimitives';
import {
  Button,
  FeedbackBanner,
  Field,
  inputClass,
  Modal,
  StatusText,
} from '../ui/Primitives';

export function EmployeesView({
  staffDirectory,
  staffAccess,
  activityLogs,
}: {
  staffDirectory: StaffDirectoryEntry[];
  staffAccess: StaffAccessSettings | null;
  activityLogs: ActivityLog[];
}) {
  const { lang, profile, isAdmin } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const [slotLabel, setSlotLabel] = useState('Employee 1');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  const syncStaffAllowlist = async (nextEmails: string[]) => {
    if (!profile) return;
    const unique = Array.from(
      new Set(nextEmails.map((e) => e.trim().toLowerCase()).filter(Boolean))
    ).slice(0, 10);
    await setDoc(doc(db, 'settings', 'staff'), {
      employeeEmails: unique,
      updatedBy: profile.uid,
      updatedAt: serverTimestamp(),
    });
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !isAdmin) return;
    const emailLower = email.trim().toLowerCase();
    if (!emailLower.includes('@')) return;

    setSaving(true);
    setFeedback(null);
    const id = generateSafeId('emp');
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'staffDirectory', id), {
        id,
        slotLabel: slotLabel.trim().slice(0, 60),
        fullName: fullName.trim().slice(0, 120),
        email: emailLower.slice(0, 200),
        phone: phone.trim().slice(0, 30),
        role: 'employee',
        status: 'active',
        createdBy: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      const currentEmails = staffAccess?.employeeEmails || [];
      await syncStaffAllowlist([...currentEmails, emailLower]);

      await logActivity(
        profile,
        'add_employee',
        'staffDirectory',
        id,
        `تخويل حساب الموظف: ${fullName.trim()} (${emailLower})`,
        `Agent autorisé : ${fullName.trim()} (${emailLower})`
      );

      setModalOpen(false);
      setFullName('');
      setEmail('');
      setPhone('');
      setSlotLabel(`Employee ${staffDirectory.length + 2}`);
      setFeedback({
        type: 'success',
        msg: tr(
          lang,
          'تمت إضافة الموظف وتخويل بريده الإلكتروني بصلاحيات العمليات الكاملة.',
          'Agent ajouté et autorisé avec les permissions opérationnelles.'
        ),
      });
    } catch (err) {
      setFeedback({ type: 'error', msg: err instanceof Error ? err.message : String(err) });
      handleFirestoreError(err, OperationType.WRITE, 'staffDirectory');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveEmployee = async (emp: StaffDirectoryEntry) => {
    if (!profile || !isAdmin) return;
    try {
      await deleteDoc(doc(db, 'staffDirectory', emp.id));
      const remaining = (staffAccess?.employeeEmails || []).filter(
        (e) => e.toLowerCase() !== emp.email.toLowerCase()
      );
      await syncStaffAllowlist(remaining);
      await logActivity(
        profile,
        'remove_employee',
        'staffDirectory',
        emp.id,
        `إلغاء صلاحيات الموظف: ${emp.fullName}`,
        `Accès révoqué pour : ${emp.fullName}`
      );
      setFeedback({
        type: 'success',
        msg: tr(lang, 'تم سحب صلاحيات الموظف بنجاح.', 'Accès de l’employé révoqué.'),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `staffDirectory/${emp.id}`);
    }
  };

  return (
    <div className="space-y-8">
      <LuxuryBanner
        compact
        image={TRAVEL_MEDIA.medina}
        kicker={tr(lang, 'إدارة الصلاحيات والرقابة', 'Accès et gouvernance d’équipe')}
        title={tr(lang, 'فريق الوكالة وسجل التدقيق', 'Équipe et journal d’audit')}
        subtitle={tr(
          lang,
          'حساب واحد للمدير العام مع حسابين للموظفين بصلاحيات تشغيلية متطابقة وتتبع فوري لكل عملية.',
          'Un administrateur principal et deux agents opérationnels avec traçabilité intégrale des actions.'
        )}
        action={
          isAdmin ? (
            <Button
              variant="brass"
              size="lg"
              onClick={() => {
                setSlotLabel(
                  staffDirectory.length === 0 ? 'Employee 1' : `Employee ${staffDirectory.length + 1}`
                );
                setModalOpen(true);
              }}
            >
              <Plus className="w-5 h-5" />
              {tr(lang, 'تخويل حساب موظف', 'Autoriser un employé')}
            </Button>
          ) : undefined
        }
      />

      {feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.msg}
          onClose={() => setFeedback(null)}
        />
      )}

      {/* Staff Accounts Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Administrator Card */}
        <div className="tv-wine-surface text-[#FAF5EE] rounded-3xl p-7 flex flex-col justify-between gap-6 shadow-xl border border-[#D8BE90]/25 min-h-[240px]">
          <div className="flex items-center justify-between">
            <div className="w-12 h-12 rounded-2xl bg-[#D8BE90]/20 text-[#D8BE90] flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <span className="text-[13.5px] font-medium text-[#D8BE90]">
              {tr(lang, 'الحساب الرئيسي', 'Compte principal')}
            </span>
          </div>
          <div>
            <h3 className="font-display text-3xl font-bold text-[#FAF5EE]">{ROLE_LABELS.admin[lang]}</h3>
            <p className="font-mono text-[13.5px] text-[#E8CDD0] mt-2 break-all" dir="ltr">
              {BOOTSTRAP_ADMIN_EMAIL}
            </p>
          </div>
          <p className="text-[14px] text-[#E8CDD0]/85 pt-4 border-t border-white/15 leading-relaxed">
            {tr(
              lang,
              'صلاحيات كاملة لإدارة الموظفين، حسابات الدفع، الصندوق، الحجوزات، والتقارير.',
              'Accès complet : employés, comptes CCP/BaridiMob, caisse, réservations et rapports.'
            )}
          </p>
        </div>

        {/* Employee Cards */}
        {staffDirectory.map((emp) => (
          <div
            key={emp.id}
            className="tv-card tv-card-hover rounded-3xl p-7 flex flex-col justify-between gap-6 min-h-[240px]"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#F6ECEE] text-[#630A13] font-display text-2xl font-bold flex items-center justify-center shrink-0">
                {emp.fullName.charAt(0)}
              </div>
              <div className="flex items-center gap-2">
                <StatusText
                  tone={emp.status === 'active' ? 'success' : 'neutral'}
                  label={emp.status === 'active' ? tr(lang, 'نشط', 'Actif') : tr(lang, 'موقوف', 'Inactif')}
                />
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => void handleRemoveEmployee(emp)}
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6C5356] hover:text-[#7F1D1D] hover:bg-[#FEF2F2] cursor-pointer transition-colors"
                    title={tr(lang, 'سحب الصلاحية', 'Révoquer')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
            <div>
              <p className="text-[13.5px] font-medium text-[#6C5356]">{emp.slotLabel}</p>
              <h3 className="font-display text-3xl font-bold text-[#1C080A] mt-0.5">{emp.fullName}</h3>
              <p className="font-mono text-[13.5px] text-[#482E31] mt-1.5 break-all" dir="ltr">{emp.email}</p>
              {emp.phone && <p className="font-mono text-[13.5px] text-[#6C5356] mt-0.5" dir="ltr">{emp.phone}</p>}
            </div>
            <p className="text-[14px] text-[#6C5356] pt-4 border-t border-[#EFE8E0] leading-relaxed">
              {tr(
                lang,
                'صلاحيات تشغيلية كاملة للعروض والزبائن والحجوزات ومراجعة الإيصالات والصندوق.',
                'Permissions opérationnelles identiques : offres, clients, réservations, reçus et caisse.'
              )}
            </p>
          </div>
        ))}

        {staffDirectory.length < 2 && isAdmin && (
          <button
            type="button"
            onClick={() => {
              setSlotLabel(`Employee ${staffDirectory.length + 1}`);
              setModalOpen(true);
            }}
            className="bg-[#FAF5EE] border border-[#D9CCC0] rounded-3xl p-7 flex flex-col items-center justify-center text-center gap-3.5 text-[#482E31] hover:border-[#630A13]/45 hover:bg-white transition-all cursor-pointer min-h-[240px] shadow-sm"
          >
            <div className="w-12 h-12 rounded-2xl bg-white border border-[#E8DFD5] text-[#630A13] flex items-center justify-center shadow-sm">
              <UserCog className="w-6 h-6" />
            </div>
            <span className="font-display text-2xl font-bold text-[#1C080A]">
              {tr(
                lang,
                `إضافة الموظف ${staffDirectory.length + 1}`,
                `Configurer Employé ${staffDirectory.length + 1}`
              )}
            </span>
            <span className="text-[14px] text-[#6C5356] max-w-xs">
              {tr(
                lang,
                'أضف البريد الإلكتروني لحساب Google ليحصل الموظف على صلاحيات العمليات فوراً.',
                'Autorisez l’adresse Google de l’agent pour activer son accès immédiatement.'
              )}
            </span>
          </button>
        )}
      </div>

      {/* Audit Activity Table */}
      <div className="tv-card rounded-3xl overflow-hidden">
        <div className="px-7 py-5 border-b border-[#EFE8E0] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F6ECEE] text-[#630A13] flex items-center justify-center">
              <History className="w-5 h-5" />
            </div>
            <h3 className="font-display text-2xl lg:text-3xl font-bold text-[#1C080A]">
              {tr(lang, 'سجل تدقيق نشاط الموظفين والمدير', 'Journal d’audit des opérations')}
            </h3>
          </div>
          <span className="text-[14px] text-[#6C5356] tabular-nums">
            {activityLogs.length}
          </span>
        </div>

        {activityLogs.length === 0 ? (
          <div className="p-10 text-center text-[15px] text-[#6C5356]">
            {tr(lang, 'لا توجد عمليات مسجلة بعد.', 'Aucune activité enregistrée.')}
          </div>
        ) : (
          <>
            <div className="md:hidden divide-y divide-[#EFE8E0]">
              {activityLogs.slice(0, 40).map((l) => (
                <div key={l.id} className="p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[15px] font-bold text-[#1C080A]">{l.actorName}</span>
                    <StatusText tone="brand" label={ROLE_LABELS[l.actorRole]?.[lang]} />
                  </div>
                  <p className="text-[14.5px] text-[#482E31] leading-snug">{tr(lang, l.summaryAr, l.summaryFr)}</p>
                  <p className="font-mono tabular-nums text-[12.5px] text-[#6C5356]">
                    {l.createdAt?.toDate
                      ? l.createdAt.toDate().toLocaleString(lang === 'ar' ? 'ar-DZ' : 'fr-FR')
                      : ''}
                  </p>
                </div>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-[15px]">
                <thead className="bg-[#FAF5EE] text-[13.5px] text-[#6C5356] border-b border-[#E8DFD5]">
                  <tr>
                    <th className="text-start font-semibold px-6 py-4">{tr(lang, 'المستخدم', 'Utilisateur')}</th>
                    <th className="text-start font-semibold px-6 py-4">{tr(lang, 'الدور', 'Rôle')}</th>
                    <th className="text-start font-semibold px-6 py-4">{tr(lang, 'العملية', 'Action')}</th>
                    <th className="text-start font-semibold px-6 py-4">{tr(lang, 'الوقت', 'Horodatage')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8E0]">
                  {activityLogs.slice(0, 40).map((l) => (
                    <tr key={l.id} className="hover:bg-[#FAF5EE]/60 transition-colors">
                      <td className="px-6 py-4 font-semibold text-[#1C080A]">{l.actorName}</td>
                      <td className="px-6 py-4">
                        <StatusText tone={l.actorRole === 'admin' ? 'brand' : 'neutral'} label={ROLE_LABELS[l.actorRole]?.[lang]} />
                      </td>
                      <td className="px-6 py-4 text-[#482E31]">{tr(lang, l.summaryAr, l.summaryFr)}</td>
                      <td className="px-6 py-4 font-mono tabular-nums text-[13.5px] text-[#6C5356]">
                        {l.createdAt?.toDate
                          ? l.createdAt.toDate().toLocaleString(lang === 'ar' ? 'ar-DZ' : 'fr-FR')
                          : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={tr(lang, 'تخويل حساب موظف جديد', 'Autoriser un nouvel employé')}
        subtitle={tr(
          lang,
          'بمجرد تسجيل دخول الموظف بحساب Google المضاف، تتفعل صلاحياته تلقائياً.',
          'Les droits opérationnels s’activent dès la connexion Google avec cet e-mail.'
        )}
      >
        <form onSubmit={(e) => void handleAddEmployee(e)} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <Field label={tr(lang, 'الخانة / المسمى', 'Poste')} required>
              <input className={inputClass} value={slotLabel} onChange={(e) => setSlotLabel(e.target.value)} required maxLength={60} />
            </Field>
            <Field label={tr(lang, 'الاسم الكامل', 'Nom complet')} required>
              <input className={inputClass} value={fullName} onChange={(e) => setFullName(e.target.value)} required maxLength={120} />
            </Field>
          </div>
          <Field label={tr(lang, 'البريد الإلكتروني (Google)', 'E-mail Google')} required>
            <input type="email" className={inputClass} dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={200} />
          </Field>
          <Field label={tr(lang, 'رقم الهاتف', 'Téléphone')}>
            <input className={`${inputClass} font-mono`} dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} />
          </Field>
          <div className="flex items-center justify-end gap-3 pt-5 border-t border-[#E8DFD5]">
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)}>
              {tr(lang, 'إلغاء', 'Annuler')}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? tr(lang, 'جاري الحفظ...', 'Enregistrement...') : tr(lang, 'تخويل الموظف', 'Autoriser')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
