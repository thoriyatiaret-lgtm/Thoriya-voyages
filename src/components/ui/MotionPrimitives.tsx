import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion';

export const LUXE_EASE = [0.16, 1, 0.3, 1] as const;

export function PageTransition({
  transitionKey,
  children,
}: {
  transitionKey: string;
  children: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      key={transitionKey}
      initial={reduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0 : 0.34, ease: LUXE_EASE }}
      className="w-full"
    >
      {children}
    </motion.div>
  );
}

export function RevealOnScroll({
  children,
  delay = 0,
  className = '',
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.12 });
  const reduced = useReducedMotion();

  return (
    <motion.div
      ref={ref}
      initial={reduced ? false : { opacity: 0, y: 22 }}
      animate={inView || reduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 22 }}
      transition={{ duration: reduced ? 0 : 0.56, delay, ease: LUXE_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function MaskReveal({
  children,
  delay = 0,
  className = '',
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.14 });
  const reduced = useReducedMotion();

  return (
    <motion.div
      ref={ref}
      initial={
        reduced
          ? false
          : { opacity: 0, clipPath: 'inset(8% 0% 0% 0% round 28px)', scale: 1.03 }
      }
      animate={
        inView || reduced
          ? { opacity: 1, clipPath: 'inset(0% 0% 0% 0% round 28px)', scale: 1 }
          : { opacity: 0, clipPath: 'inset(8% 0% 0% 0% round 28px)', scale: 1.03 }
      }
      transition={{ duration: reduced ? 0 : 0.8, delay, ease: LUXE_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function ParallaxMedia({
  src,
  alt,
  className = '',
  imgClassName = '',
  offset = 32,
}: {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  offset?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const y = useTransform(scrollYProgress, [0, 1], [-offset, offset]);

  return (
    <div ref={ref} className={`relative overflow-hidden ${className}`}>
      <motion.img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        style={reduced ? undefined : { y, scale: 1.12 }}
        className={`w-full h-full object-cover ${imgClassName}`}
      />
    </div>
  );
}

export function AnimatedNumber({
  value,
  formatter,
  className = '',
}: {
  value: number;
  formatter?: (n: number) => string;
  className?: string;
}) {
  const [display, setDisplay] = useState(0);
  const prevRef = useRef(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    const end = Number.isFinite(value) ? value : 0;
    if (reduced) {
      setDisplay(end);
      prevRef.current = end;
      return;
    }
    const start = prevRef.current;
    const duration = 560;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = start + (end - start) * eased;
      setDisplay(current);
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        prevRef.current = end;
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced]);

  return (
    <span className={`tabular-nums ${className}`}>
      {formatter ? formatter(Math.round(display)) : Math.round(display)}
    </span>
  );
}

export function LuxuryBanner({
  image,
  kicker,
  title,
  subtitle,
  action,
  compact = false,
}: {
  image: string;
  kicker?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-[1.75rem] tv-wine-surface text-[#FAF5EE] shadow-[0_20px_50px_-24px_rgba(26,2,4,0.45)] border border-[#D8BE90]/18 ${
        compact ? 'min-h-[164px]' : 'min-h-[208px]'
      }`}
    >
      <img
        src={image}
        alt={title}
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center opacity-45"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(108deg, rgba(20,2,4,0.95) 0%, rgba(56,5,10,0.78) 56%, rgba(20,2,4,0.46) 100%)',
        }}
      />
      <div className="relative z-10 h-full px-7 py-8 lg:px-10 lg:py-9 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="max-w-2xl">
          {kicker && (
            <p className="text-[13.5px] font-semibold text-[#D8BE90] mb-2">{kicker}</p>
          )}
          <h2 className="font-display text-2xl sm:text-3xl lg:text-[2.25rem] font-extrabold leading-tight text-[#FAF5EE]">
            {title}
          </h2>
          {subtitle && (
            <p className="text-[15px] text-[#EDDDE0]/90 mt-2.5 leading-relaxed max-w-xl">
              {subtitle}
            </p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </div>
  );
}
