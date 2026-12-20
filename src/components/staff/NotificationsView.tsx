import React, { useState } from 'react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { Bell, CheckCheck, Megaphone, Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { logActivity } from '../../lib/activity';
import { db, generateSafeId, handleFirestoreError, OperationType } from '../../lib/firebase';
import { tr } from '../../lib/i18n';
import { TRAVEL_MEDIA } from '../../lib/media';
import type { Announcement, AppNotification } from '../../types/models';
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

export function NotificationsView({
  notifications,
  announcements,
}: {
  notifications: AppNotification[];
  announcements: Announcement[];
}) {
  const { lang, profile } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const [titleAr, setTitleAr] = useState('');
  const [titleFr, setTitleFr] = useState('');
  const [bodyAr, setBodyAr] = useState('');
  const [bodyFr, setBodyFr] = useState('');
  const [audience, setAudience] = useState<'all' | 'staff'>('all');

  const markRead = async (n: AppNotification) => {
    if (n.read) return;
    try {
      await updateDoc(doc(db, 'notifications', n.id), { read: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${n.id}`);
    }
  };

  const publishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setFeedback(null);
    const id = generateSafeId('ann');
    try {
      await setDoc(doc(db, 'announcements', id), {
        id,
        titleAr: titleAr.trim().slice(0, 160),
        titleFr: (titleFr.trim() || titleAr.trim()).slice(0, 160),
        bodyAr: bodyAr.trim().slice(0, 1500),
        bodyFr: (bodyFr.trim() || bodyAr.trim()).slice(0, 1500),
        audience,
        pinned: false,
        createdBy: profile.uid,
        createdByName: profile.displayName.slice(0, 120),
        createdAt: serverTimestamp(),
      });
      await logActivity(
        profile,
        'publish_announcement',
        'announcements',
        id,
        `نشر إعلان جديد: ${titleAr.trim()}`,
        `Annonce publiée : ${(titleFr.trim() || titleAr.trim())}`
      );
      setModalOpen(false);
      setTitleAr('');
      setTitleFr('');
      setBodyAr('');
      setBodyFr('');
      setFeedback({
        type: 'success',
        msg: tr(lang, 'تم نشر الإعلان بنجاح.', 'Annonce publiée.'),
      });
    } catch (err) {
      setFeedback({ type: 'error', msg: err instanceof Error ? err.message : String(err) });
      handleFirestoreError(err, OperationType.CREATE, `announcements/${id}`);
    } finally {
      setSaving(false);
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-8">
      <LuxuryBanner
        compact
        image={TRAVEL_MEDIA.flight}
        kicker={tr(lang, 'التواصل الداخلي وإعلانات الزبائن', 'Communications & alertes')}
        title={tr(lang, 'الإشعارات وإعلانات الوكالة', 'Notifications et annonces')}
        subtitle={tr(
          lang,
          'تابع تنبيهات الحجوزات ووصولات الدفع وانشر التحديثات الرسمية مباشرة لبوابات الزبائن.',
          'Suivez les alertes opérationnelles et diffusez vos annonces vers le portail client.'
        )}
        action={
          <Button variant="brass" size="lg" onClick={() => setModalOpen(true)}>
            <Plus className="w-5 h-5" />
            {tr(lang, 'نشر إعلان للزبائن', 'Nouvelle annonce')}
          </Button>
        }
      />

      {feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.msg}
          onClose={() => setFeedback(null)}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <div className="lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-3xl font-bold text-[#1C080A]">
              {tr(lang, 'إشعارات العمليات', 'Notifications opérationnelles')}
            </h2>
            {unreadCount > 0 && (
              <StatusText
                tone="brand"
                label={tr(lang, `${unreadCount} غير مقروء`, `${unreadCount} non lues`)}
              />
            )}
          </div>
          {notifications.length === 0 ? (
            <EmptyState
              icon={Bell}
              title={tr(lang, 'لا توجد إشعارات حالياً', 'Aucune notification')}
              description={tr(
                lang,
                'ستصلك هنا تنبيهات فورية عند تقديم حجز جديد أو رفع وصل دفع أو وثيقة جواز.',
                'Vous recevrez ici les alertes lors des réservations, reçus et documents soumis.'
              )}
            />
          ) : (
            <div className="tv-card rounded-3xl divide-y divide-[#EFE8E0] overflow-hidden">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-6 flex items-start justify-between gap-5 transition-colors ${
                    n.read ? 'bg-white' : 'bg-[#FAF5EE]'
                  }`}
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                        n.read ? 'bg-[#F5EFE8] text-[#6C5356]' : 'bg-[#F6ECEE] text-[#630A13]'
                      }`}
                    >
                      <Bell className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[15.5px] font-bold text-[#1C080A]">
                        {tr(lang, n.titleAr, n.titleFr)}
                      </p>
                      <p className="text-[14.5px] text-[#482E31] mt-1 leading-relaxed">
                        {tr(lang, n.bodyAr, n.bodyFr)}
                      </p>
                      <p className="font-mono tabular-nums text-[12.5px] text-[#6C5356] mt-2">
                        {n.createdAt?.toDate
                          ? n.createdAt.toDate().toLocaleString(lang === 'ar' ? 'ar-DZ' : 'fr-FR')
                          : ''}
                      </p>
                    </div>
                  </div>
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => void markRead(n)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13.5px] font-semibold text-[#630A13] bg-white border border-[#E8DFD5] hover:bg-[#F6ECEE] rounded-xl shrink-0 cursor-pointer transition-colors"
                    >
                      <CheckCheck className="w-4 h-4" />
                      {tr(lang, 'تحديد كمقروء', 'Lu')}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-5">
          <h2 className="font-display text-3xl font-bold text-[#1C080A]">
            {tr(lang, 'إعلانات الوكالة المنشورة', 'Annonces publiées')}
          </h2>
          {announcements.length === 0 ? (
            <div className="tv-card rounded-3xl p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#F6ECEE] text-[#630A13] flex items-center justify-center mx-auto">
                <Megaphone className="w-6 h-6" />
              </div>
              <p className="text-[15px] text-[#6C5356]">
                {tr(lang, 'لم يتم نشر أي إعلانات بعد.', 'Aucune annonce publiée.')}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {announcements.map((a) => (
                <div key={a.id} className="tv-card tv-card-hover rounded-3xl p-6 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <StatusText
                      tone={a.audience === 'all' ? 'brand' : 'neutral'}
                      label={
                        a.audience === 'all'
                          ? tr(lang, 'للزبائن والفريق', 'Clients & équipe')
                          : tr(lang, 'داخلي للفريق فقط', 'Équipe interne')
                      }
                    />
                    <span className="font-mono text-[12.5px] text-[#6C5356]">{a.createdByName}</span>
                  </div>
                  <h3 className="font-display text-2xl font-bold text-[#1C080A]">
                    {tr(lang, a.titleAr, a.titleFr)}
                  </h3>
                  <p className="text-[14.5px] text-[#482E31] leading-relaxed whitespace-pre-line">
                    {tr(lang, a.bodyAr, a.bodyFr)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={tr(lang, 'نشر إعلان جديد', 'Publier une annonce')}
        subtitle={tr(lang, 'سيصل الإعلان فوراً إلى الفئة المختارة.', 'Diffusion immédiate vers l’audience choisie.')}
      >
        <form onSubmit={(e) => void publishAnnouncement(e)} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <Field label={tr(lang, 'العنوان (عربي)', 'Titre (AR)')} required>
              <input className={inputClass} value={titleAr} onChange={(e) => setTitleAr(e.target.value)} required maxLength={160} />
            </Field>
            <Field label={tr(lang, 'العنوان (فرنسي)', 'Titre (FR)')}>
              <input className={inputClass} dir="ltr" value={titleFr} onChange={(e) => setTitleFr(e.target.value)} maxLength={160} />
            </Field>
          </div>
          <Field label={tr(lang, 'نص الإعلان (عربي)', 'Message (AR)')} required>
            <textarea className={inputClass} rows={3} value={bodyAr} onChange={(e) => setBodyAr(e.target.value)} required maxLength={1500} />
          </Field>
          <Field label={tr(lang, 'نص الإعلان (فرنسي)', 'Message (FR)')}>
            <textarea className={inputClass} dir="ltr" rows={3} value={bodyFr} onChange={(e) => setBodyFr(e.target.value)} maxLength={1500} />
          </Field>
          <Field label={tr(lang, 'الفئة المستهدفة', 'Audience')}>
            <select className={inputClass} value={audience} onChange={(e) => setAudience(e.target.value as 'all' | 'staff')}>
              <option value="all">{tr(lang, 'جميع الزبائن والفريق', 'Tous les clients & l’équipe')}</option>
              <option value="staff">{tr(lang, 'الفريق الداخلي فقط', 'Équipe interne uniquement')}</option>
            </select>
          </Field>
          <div className="flex items-center justify-end gap-3 pt-5 border-t border-[#E8DFD5]">
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)}>
              {tr(lang, 'إلغاء', 'Annuler')}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? tr(lang, 'جاري النشر...', 'Publication...') : tr(lang, 'نشر الآن', 'Publier')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
