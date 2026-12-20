import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, Globe2, LogOut, Menu, X } from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABELS, tr } from '../lib/i18n';
import { LUXE_EASE, PageTransition } from './ui/MotionPrimitives';
import { BrandLogo } from './ui/Primitives';

export interface NavItem {
  id: string;
  labelAr: string;
  labelFr: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  badge?: number;
  sectionAr?: string;
  sectionFr?: string;
}

export function SidebarLayout({
  navItems,
  activeId,
  onSelect,
  pageTitle,
  pageSubtitle,
  unreadNotifications = 0,
  onOpenNotifications,
  headerAction,
  children,
}: {
  navItems: NavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  pageTitle: string;
  pageSubtitle?: string;
  unreadNotifications?: number;
  onOpenNotifications?: () => void;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { lang, toggleLang, profile, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Group nav items cleanly while preserving order
  const groups: { label: string; items: NavItem[] }[] = [];
  navItems.forEach((item) => {
    const label = tr(lang, item.sectionAr || '', item.sectionFr || '');
    const last = groups[groups.length - 1];
    if (last && last.label === label) {
      last.items.push(item);
    } else {
      groups.push({ label, items: [item] });
    }
  });

  const sidebarContent = (
    <div className="flex flex-col h-full tv-wine-surface text-[#FAF5EE] relative overflow-hidden">
      {/* Subtle metallic ambient highlight */}
      <div
        className="pointer-events-none absolute -top-24 -end-24 w-64 h-64 rounded-full opacity-20 blur-3xl"
        style={{ background: '#D8BE90' }}
      />

      {/* Brand Lockup */}
      <div className="relative px-6 py-6 border-b border-white/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <BrandLogo className="w-11 h-11" rounded="rounded-xl" />
          <div className="min-w-0">
            <p className="font-display text-[1.15rem] font-extrabold text-[#FAF5EE] leading-tight truncate">
              THORIYA VOYAGES
            </p>
            <p className="text-[12px] text-[#D8BE90] truncate mt-0.5 font-semibold">
              {profile ? ROLE_LABELS[profile.role][lang] : ''}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden w-9 h-9 rounded-xl flex items-center justify-center text-[#E8CDD0] hover:bg-white/10 cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" strokeWidth={1.75} />
        </button>
      </div>

      {/* Grouped Executive Navigation */}
      <nav className="relative flex-1 overflow-y-auto px-4 py-5 space-y-5 no-scrollbar">
        {groups.map((group, gIdx) => (
          <div key={`${group.label}-${gIdx}`} className="space-y-1">
            {group.label && (
              <p className="px-3.5 pb-1.5 text-[11.5px] font-bold text-[#D8BE90]/75 tracking-wide">
                {group.label}
              </p>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = activeId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelect(item.id);
                    setMobileOpen(false);
                  }}
                  className={clsx(
                    'relative w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-[14.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[46px]',
                    active
                      ? 'text-[#FAF5EE]'
                      : 'text-[#E8CDD0]/78 hover:text-[#FAF5EE] hover:bg-white/[0.06]'
                  )}
                >
                  {active && (
                    <motion.div
                      layoutId="tv-active-nav"
                      transition={{ duration: 0.28, ease: LUXE_EASE }}
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#8C111C] to-[#5F0912] border border-[#D8BE90]/30 shadow-md"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-3 min-w-0">
                    <Icon
                      className={clsx(
                        'w-[19px] h-[19px] shrink-0',
                        active ? 'text-[#D8BE90]' : 'text-[#E8CDD0]/70'
                      )}
                      strokeWidth={1.75}
                    />
                    <span className="truncate">{tr(lang, item.labelAr, item.labelFr)}</span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="relative z-10 font-mono tabular-nums text-[11.5px] font-bold px-2 py-0.5 rounded-md bg-[#D8BE90] text-[#1A0204] shrink-0">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Bottom Profile & Actions */}
      <div className="relative px-5 py-5 border-t border-white/10 space-y-4">
        {profile && (
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#4A070D] border border-[#D8BE90]/35 flex items-center justify-center text-sm font-bold text-[#FAF5EE] shrink-0 overflow-hidden">
              {profile.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                profile.displayName.charAt(0).toUpperCase()
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-bold text-[#FAF5EE] truncate">
                {profile.displayName}
              </p>
              <p className="text-[11.5px] text-[#E8CDD0]/68 truncate">
                {profile.email}
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={toggleLang}
            className="inline-flex items-center justify-center gap-2 px-3 py-2.5 min-h-[42px] text-[13px] font-bold text-[#FAF5EE] bg-white/[0.08] hover:bg-white/[0.14] rounded-xl transition-colors cursor-pointer"
          >
            <Globe2 className="w-4 h-4 text-[#D8BE90]" strokeWidth={1.75} />
            <span>{lang === 'ar' ? 'FR' : 'عربي'}</span>
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center justify-center gap-2 px-3 py-2.5 min-h-[42px] text-[13px] font-bold text-[#E8CDD0] bg-white/[0.08] hover:bg-[#8C111C] hover:text-white rounded-xl transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" strokeWidth={1.75} />
            <span>{tr(lang, 'خروج', 'Quitter')}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF6F1] text-[#1C080A] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[288px] shrink-0 sticky top-0 h-screen no-print shadow-2xl">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-[#140204]/72 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: lang === 'ar' ? 290 : -290 }}
              animate={{ x: 0 }}
              exit={{ x: lang === 'ar' ? 290 : -290 }}
              transition={{ duration: 0.28, ease: LUXE_EASE }}
              className="relative w-[296px] max-w-[86vw] h-full z-10 shadow-2xl"
            >
              {sidebarContent}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 min-h-[76px] bg-[#FAF6F1]/92 backdrop-blur-xl border-b border-[#E8DFD5] px-4 sm:px-6 lg:px-10 py-3 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden w-11 h-11 rounded-xl bg-white border border-[#E5DACD] flex items-center justify-center text-[#4A070D] hover:bg-[#F5EFE8] cursor-pointer shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" strokeWidth={1.75} />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-[1.7rem] font-extrabold text-[#1C080A] leading-tight truncate">
                {pageTitle}
              </h1>
              {pageSubtitle && (
                <p className="hidden sm:block text-[13px] text-[#6C5356] truncate mt-0.5">
                  {pageSubtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {onOpenNotifications && (
              <button
                type="button"
                onClick={onOpenNotifications}
                className="relative w-11 h-11 rounded-xl bg-white border border-[#E5DACD] flex items-center justify-center text-[#482E31] hover:border-[#630A13]/40 hover:text-[#630A13] transition-colors cursor-pointer"
                aria-label={tr(lang, 'الإشعارات', 'Notifications')}
              >
                <Bell className="w-5 h-5" strokeWidth={1.75} />
                {unreadNotifications > 0 && (
                  <span className="absolute -top-1 -end-1 min-w-[20px] h-[20px] px-1 rounded-md bg-[#8C111C] text-white text-[11px] font-mono font-bold flex items-center justify-center shadow-sm">
                    {unreadNotifications > 9 ? '9+' : unreadNotifications}
                  </span>
                )}
              </button>
            )}
            {headerAction}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-10 max-w-[1460px] w-full mx-auto">
          <PageTransition transitionKey={activeId}>{children}</PageTransition>
        </main>
      </div>
    </div>
  );
}
