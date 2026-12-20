import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { clsx } from 'clsx';
import { BRAND_LOGO_PATH } from '../../lib/i18n';
import { LUXE_EASE } from './MotionPrimitives';

export function BrandLogo({
  className = 'w-12 h-12',
  rounded = 'rounded-xl',
}: {
  className?: string;
  rounded?: string;
}) {
  return (
    <div
      className={clsx(
        'overflow-hidden bg-[#4A070D] shrink-0 border border-[#D8BE90]/35 shadow-md',
        rounded,
        className
      )}
    >
      <img
        src={BRAND_LOGO_PATH}
        alt="THORIYA VOYAGES"
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover object-center"
      />
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidth = 'max-w-2xl',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="absolute inset-0 bg-[#140204]/76 backdrop-blur-md"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.99 }}
            transition={{ duration: 0.28, ease: LUXE_EASE }}
            className={clsx(
              'relative w-full bg-[#FFFFFF] border border-[#E5DACD] rounded-[1.75rem] sm:rounded-[2rem] shadow-[0_32px_90px_-28px_rgba(20,2,4,0.55)] max-h-[92vh] flex flex-col overflow-hidden',
              maxWidth
            )}
          >
            <div className="flex items-start justify-between gap-4 px-6 sm:px-8 py-5 sm:py-6 bg-[#FAF6F1] border-b border-[#EAE1D7]">
              <div className="min-w-0">
                <h3 className="font-display text-2xl sm:text-[1.75rem] font-extrabold text-[#1C080A] leading-tight">
                  {title}
                </h3>
                {subtitle && (
                  <p className="text-[14.5px] text-[#6C5356] mt-1.5 leading-relaxed">
                    {subtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-10 h-10 rounded-xl flex items-center justify-center text-[#5A4245] hover:text-[#1C080A] hover:bg-[#EAE1D7] transition-colors cursor-pointer shrink-0 tv-focus"
                aria-label="Close"
              >
                <X className="w-5 h-5" strokeWidth={1.75} />
              </button>
            </div>
            <div className="p-6 sm:p-8 overflow-y-auto">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function Field({
  label,
  required,
  hint,
  children,
  className,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={clsx('block space-y-2', className)}>
      <span className="block text-[14px] font-bold text-[#1C080A]">
        {label}
        {required && <span className="text-[#8C111C] ms-1">*</span>}
      </span>
      {children}
      {hint && <span className="block text-xs text-[#6C5356]">{hint}</span>}
    </label>
  );
}

export const inputClass =
  'w-full min-h-[50px] px-4 py-3 bg-[#FAF6F1] border border-[#D8CABB] rounded-xl text-[15px] text-[#1C080A] placeholder:text-[#9A8386] focus:outline-none focus:border-[#630A13] focus:bg-white focus:ring-4 focus:ring-[#630A13]/10 transition-all';

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'brass';
  size?: 'sm' | 'md' | 'lg';
}) {
  const base =
    'inline-flex items-center justify-center gap-2.5 font-bold rounded-xl transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.985] tv-focus';
  const variants = {
    primary:
      'bg-gradient-to-b from-[#730D17] to-[#4A070D] text-[#FAF5EE] shadow-[0_10px_24px_-10px_rgba(74,7,13,0.68)] hover:from-[#8C111C] hover:to-[#5A0911] hover:shadow-[0_14px_30px_-10px_rgba(74,7,13,0.78)]',
    brass:
      'bg-gradient-to-r from-[#B8935A] to-[#D8BE90] text-[#1A0204] shadow-[0_10px_26px_-10px_rgba(184,147,90,0.62)] hover:brightness-105',
    secondary:
      'bg-white text-[#1C080A] border border-[#D8CABB] hover:bg-[#F5EFE8] hover:border-[#B8935A]/60',
    ghost: 'text-[#482E31] hover:bg-[#F3ECE3] hover:text-[#1C080A]',
    danger:
      'bg-[#991B1B] text-white shadow-[0_8px_20px_-10px_rgba(153,27,27,0.6)] hover:bg-[#7F1D1D]',
  };
  const sizes = {
    sm: 'px-4 py-2 text-[13.5px] min-h-[42px]',
    md: 'px-5 py-2.5 text-[14.5px] min-h-[48px]',
    lg: 'px-7 py-3.5 text-[15.5px] min-h-[54px]',
  };
  return (
    <button
      className={clsx(base, variants[variant], sizes[size], className)}
      {...props}
    />
  );
}

/**
 * Refined unboxed tonal status label without dot or pill clutter.
 */
export function StatusText({
  tone,
  label,
}: {
  tone: 'success' | 'warning' | 'danger' | 'neutral' | 'brand';
  label: string;
}) {
  const tones = {
    success: 'text-[#14532D] bg-[#ECFDF5] border-[#BBF7D0]',
    warning: 'text-[#78350F] bg-[#FFFBEB] border-[#FDE68A]',
    danger: 'text-[#7F1D1D] bg-[#FEF2F2] border-[#FECACA]',
    neutral: 'text-[#5A4245] bg-[#F5EFE8] border-[#E5DACD]',
    brand: 'text-[#630A13] bg-[#F6ECEE] border-[#E9D1D5]',
  };
  return (
    <span
      className={clsx(
        'inline-flex items-center px-2.5 py-1 rounded-lg border text-[12.5px] font-bold whitespace-nowrap',
        tones[tone]
      )}
    >
      {label}
    </span>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  image,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  image?: string;
}) {
  return (
    <div className="tv-card rounded-[1.75rem] overflow-hidden text-center">
      {image && (
        <div className="h-44 w-full relative overflow-hidden">
          <img
            src={image}
            alt={title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-white via-white/30 to-transparent" />
        </div>
      )}
      <div className={clsx('px-8 pb-12', image ? 'pt-2' : 'pt-14')}>
        <div className="w-14 h-14 rounded-2xl bg-[#F6ECEE] text-[#630A13] flex items-center justify-center mx-auto mb-5">
          <Icon className="w-7 h-7" strokeWidth={1.75} />
        </div>
        <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C080A] mb-2.5">
          {title}
        </h3>
        <p className="text-[15.5px] text-[#6C5356] max-w-lg mx-auto leading-relaxed mb-7">
          {description}
        </p>
        {actionLabel && onAction && (
          <Button size="lg" onClick={onAction}>
            {actionLabel}
          </Button>
        )}
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="tv-card rounded-[1.75rem] overflow-hidden p-6 space-y-4">
      <div className="h-12 bg-[#F5EFE8] rounded-xl animate-pulse" />
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div
          key={rIdx}
          className="grid gap-4 py-3"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: cols }).map((__, cIdx) => (
            <div key={cIdx} className="h-5 bg-[#F5EFE8] rounded-lg animate-pulse" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function FeedbackBanner({
  type,
  message,
  onClose,
}: {
  type: 'success' | 'error' | 'info';
  message: string;
  onClose?: () => void;
}) {
  const styles = {
    success: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#14532D]',
    error: 'bg-[#FEF2F2] border-[#FECACA] text-[#7F1D1D]',
    info: 'bg-[#FAF6F1] border-[#D8CABB] text-[#482E31]',
  };
  const Icon =
    type === 'success' ? CheckCircle2 : type === 'error' ? AlertCircle : Info;
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      className={clsx(
        'flex items-center justify-between gap-4 px-5 py-4 border rounded-2xl text-[14.5px] font-semibold shadow-sm',
        styles[type]
      )}
      role="status"
    >
      <div className="flex items-center gap-3 min-w-0">
        <Icon className="w-5 h-5 shrink-0" strokeWidth={1.75} />
        <span className="whitespace-normal">{message}</span>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg opacity-70 hover:opacity-100 cursor-pointer shrink-0"
          aria-label="Dismiss"
        >
          <X className="w-4 h-4" strokeWidth={1.75} />
        </button>
      )}
    </motion.div>
  );
}
