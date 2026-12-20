import React, { useState } from 'react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  Building2,
  Compass,
  Globe2,
  Layers,
  Moon,
  Pencil,
  Plane,
  Plus,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { logActivity } from '../../lib/activity';
import { db, generateSafeId, handleFirestoreError, OperationType } from '../../lib/firebase';
import { DEFAULT_SERVICE_CATEGORIES, tr } from '../../lib/i18n';
import { getCategoryImage, TRAVEL_MEDIA } from '../../lib/media';
import type { ServiceCategory } from '../../types/models';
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

const ICON_OPTIONS = [
  { key: 'moon', labelAr: 'عمرة وحج', labelFr: 'Omra & Hajj', Icon: Moon },
  { key: 'globe', labelAr: 'دولي', labelFr: 'International', Icon: Globe2 },
  { key: 'compass', labelAr: 'داخلي وجولات', labelFr: 'National & Circuits', Icon: Compass },
  { key: 'plane', labelAr: 'طيران', labelFr: 'Vols', Icon: Plane },
  { key: 'building', labelAr: 'فنادق', labelFr: 'Hôtels', Icon: Building2 },
];

export function ServicesView({ categories }: { categories: ServiceCategory[] }) {
  const { lang, profile } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceCategory | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const [nameAr, setNameAr] = useState('');
  const [nameFr, setNameFr] = useState('');
  const [descriptionAr, setDescriptionAr] = useState('');
  const [descriptionFr, setDescriptionFr] = useState('');
  const [iconKey, setIconKey] = useState('globe');
  const [sortOrder, setSortOrder] = useState(1);
  const [active, setActive] = useState(true);

  const openCreate = () => {
    setEditing(null);
    setNameAr('');
    setNameFr('');
    setDescriptionAr('');
    setDescriptionFr('');
    setIconKey('globe');
    setSortOrder(categories.length + 1);
    setActive(true);
    setModalOpen(true);
  };

  const openEdit = (cat: ServiceCategory) => {
    setEditing(cat);
    setNameAr(cat.nameAr);
    setNameFr(cat.nameFr);
    setDescriptionAr(cat.descriptionAr || '');
    setDescriptionFr(cat.descriptionFr || '');
    setIconKey(cat.iconKey || 'globe');
    setSortOrder(cat.sortOrder || 1);
    setActive(cat.active);
    setModalOpen(true);
  };

  const handleInitDefaults = async () => {
    if (!profile) return;
    setSaving(true);
    setFeedback(null);
    try {
      for (const c of DEFAULT_SERVICE_CATEGORIES) {
        const ref = doc(db, 'serviceCategories', c.id);
        await setDoc(ref, {
          ...c,
          active: true,
          createdBy: profile.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await logActivity(
        profile,
        'init_categories',
        'serviceCategories',
        'default',
        'تم تهيئة تصنيفات الخدمات الأساسية',
        'Catégories de services initialisées'
      );
      setFeedback({
        type: 'success',
        msg: tr(lang, 'تمت إضافة التصنيفات الأساسية الخمسة بنجاح.', 'Les 5 pôles ont été ajoutés.'),
      });
    } catch (err) {
      setFeedback({ type: 'error', msg: err instanceof Error ? err.message : String(err) });
      handleFirestoreError(err, OperationType.WRITE, 'serviceCategories');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !nameAr.trim() || !nameFr.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      if (editing) {
        await updateDoc(doc(db, 'serviceCategories', editing.id), {
          nameAr: nameAr.trim().slice(0, 120),
          nameFr: nameFr.trim().slice(0, 120),
          descriptionAr: descriptionAr.trim().slice(0, 400),
          descriptionFr: descriptionFr.trim().slice(0, 400),
          iconKey,
          sortOrder: Number(sortOrder) || 1,
          active,
          updatedAt: serverTimestamp(),
        });
        await logActivity(
          profile,
          'update_category',
          'serviceCategories',
          editing.id,
          `تعديل فئة الخدمة: ${nameAr.trim()}`,
          `Catégorie modifiée : ${nameFr.trim()}`
        );
      } else {
        const id = generateSafeId('cat');
        await setDoc(doc(db, 'serviceCategories', id), {
          id,
          nameAr: nameAr.trim().slice(0, 120),
          nameFr: nameFr.trim().slice(0, 120),
          descriptionAr: descriptionAr.trim().slice(0, 400),
          descriptionFr: descriptionFr.trim().slice(0, 400),
          iconKey,
          sortOrder: Number(sortOrder) || 1,
          active,
          createdBy: profile.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await logActivity(
          profile,
          'create_category',
          'serviceCategories',
          id,
          `إضافة فئة خدمة جديدة: ${nameAr.trim()}`,
          `Nouvelle catégorie : ${nameFr.trim()}`
        );
      }
      setModalOpen(false);
      setFeedback({
        type: 'success',
        msg: tr(lang, 'تم حفظ فئة الخدمة بنجاح.', 'Catégorie enregistrée.'),
      });
    } catch (err) {
      setFeedback({ type: 'error', msg: err instanceof Error ? err.message : String(err) });
      handleFirestoreError(err, OperationType.WRITE, 'serviceCategories');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-7">
      <LuxuryBanner
        compact
        image={TRAVEL_MEDIA.djanet}
        title={tr(lang, 'أقسام السفر والخدمات', 'Pôles de services')}
        subtitle={tr(
          lang,
          'تنظيم أقسام العمرة والحج، الرحلات الدولية والداخلية، الطيران، والفنادق مع إمكانية إضافة فئات جديدة.',
          'Structurez vos pôles Omra, voyages, billetterie et hôtellerie en toute liberté.'
        )}
        action={
          <div className="flex flex-wrap items-center gap-3">
            {categories.length === 0 && (
              <Button
                variant="secondary"
                className="bg-white/10 text-[#FAF5EE] border-white/25 hover:bg-white/20"
                onClick={() => void handleInitDefaults()}
                disabled={saving}
              >
                <Layers className="w-4 h-4" strokeWidth={1.75} />
                {tr(lang, 'الأقسام الخمسة', 'Charger les 5 pôles')}
              </Button>
            )}
            <Button variant="brass" onClick={openCreate}>
              <Plus className="w-4 h-4" />
              {tr(lang, 'إضافة خدمة', 'Nouvelle catégorie')}
            </Button>
          </div>
        }
      />

      {feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.msg}
          onClose={() => setFeedback(null)}
        />
      )}

      {categories.length === 0 ? (
        <EmptyState
          image={TRAVEL_MEDIA.medina}
          icon={Compass}
          title={tr(lang, 'لم تتم إضافة تصنيفات بعد', 'Aucune catégorie enregistrée')}
          description={tr(
            lang,
            'ابدأ بإضافة الأقسام الخمسة الأساسية بضغطة واحدة أو أنشئ تصنيفات مخصصة.',
            'Chargez les 5 pôles principaux en un clic ou créez vos propres catégories.'
          )}
          actionLabel={tr(lang, 'إضافة الأقسام الافتراضية', 'Charger les 5 pôles')}
          onAction={() => void handleInitDefaults()}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="group tv-card tv-card-hover rounded-3xl overflow-hidden flex flex-col"
            >
              <div className="relative h-48 overflow-hidden bg-[#2A0407]">
                <img
                  src={getCategoryImage(cat.id)}
                  alt={tr(lang, cat.nameAr, cat.nameFr)}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(26,2,4,0.1) 0%, rgba(26,2,4,0.8) 100%)',
                  }}
                />
                <div className="absolute top-4 end-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(cat)}
                    className="w-10 h-10 rounded-xl bg-white/90 text-[#4A070D] hover:bg-white flex items-center justify-center shadow-md cursor-pointer"
                    aria-label={tr(lang, 'تعديل', 'Modifier')}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>
                <div className="absolute bottom-4 inset-x-5">
                  <h3 className="font-display text-2xl font-bold text-[#FAF5EE]">
                    {tr(lang, cat.nameAr, cat.nameFr)}
                  </h3>
                </div>
              </div>

              <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                <p className="text-[14.5px] text-[#482E31] leading-relaxed">
                  {tr(lang, cat.descriptionAr || '', cat.descriptionFr || '')}
                </p>
                <div className="pt-4 border-t border-[#EAE1D7] flex items-center justify-between">
                  <StatusText
                    tone={cat.active ? 'success' : 'neutral'}
                    label={cat.active ? tr(lang, 'مفعل', 'Actif') : tr(lang, 'مخفي', 'Inactif')}
                  />
                  <span className="font-mono text-xs text-[#6C5356]">
                    {tr(lang, 'الترتيب', 'Ordre')} {cat.sortOrder}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editing
            ? tr(lang, 'تعديل فئة الخدمة', 'Modifier la catégorie')
            : tr(lang, 'إضافة فئة خدمة جديدة', 'Nouvelle catégorie')
        }
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={tr(lang, 'الاسم بالعربية', 'Nom en arabe')} required>
              <input className={inputClass} value={nameAr} onChange={(e) => setNameAr(e.target.value)} required maxLength={120} />
            </Field>
            <Field label={tr(lang, 'الاسم بالفرنسية', 'Nom en français')} required>
              <input className={inputClass} dir="ltr" value={nameFr} onChange={(e) => setNameFr(e.target.value)} required maxLength={120} />
            </Field>
          </div>
          <Field label={tr(lang, 'الوصف بالعربية', 'Description en arabe')}>
            <textarea className={inputClass} rows={2} value={descriptionAr} onChange={(e) => setDescriptionAr(e.target.value)} maxLength={400} />
          </Field>
          <Field label={tr(lang, 'الوصف بالفرنسية', 'Description en français')}>
            <textarea className={inputClass} dir="ltr" rows={2} value={descriptionFr} onChange={(e) => setDescriptionFr(e.target.value)} maxLength={400} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label={tr(lang, 'الرمز', 'Icône')}>
              <select className={inputClass} value={iconKey} onChange={(e) => setIconKey(e.target.value)}>
                {ICON_OPTIONS.map((i) => (
                  <option key={i.key} value={i.key}>
                    {tr(lang, i.labelAr, i.labelFr)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={tr(lang, 'الترتيب', 'Ordre')}>
              <input type="number" className={`${inputClass} font-mono tabular-nums`} min={0} max={999} value={sortOrder} onChange={(e) => setSortOrder(Number(e.target.value))} />
            </Field>
            <Field label={tr(lang, 'الحالة', 'Visibilité')}>
              <select className={inputClass} value={active ? '1' : '0'} onChange={(e) => setActive(e.target.value === '1')}>
                <option value="1">{tr(lang, 'مفعل', 'Actif')}</option>
                <option value="0">{tr(lang, 'مخفي', 'Masqué')}</option>
              </select>
            </Field>
          </div>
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
    </div>
  );
}
