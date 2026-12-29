import React, { useEffect, useState } from 'react';
import { cva } from 'class-variance-authority';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:pointer-events-none disabled:opacity-50 cursor-pointer active:scale-[0.98]',
  {
    variants: {
      variant: {
        primary: 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-sm hover:brightness-105',
        secondary: 'bg-[var(--card)] text-[var(--fg)] border border-[var(--border)] hover:border-[var(--border-strong)] hover:bg-[var(--card-hover)]',
        ghost: 'text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--bg-subtle)]',
        dark: 'bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200'
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        md: 'h-9 px-4 text-xs sm:text-sm',
        lg: 'h-11 px-5 text-sm'
      }
    },
    defaultVariants: { variant: 'secondary', size: 'md' }
  }
);

export function Button({ className, variant, size, ...props }) {
  return <button type="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export function Badge({ className, variant = 'default', children }) {
  const styles = {
    default: 'bg-[var(--bg-subtle)] text-[var(--fg-muted)] border border-[var(--border)]',
    accent: 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/25',
    warm: 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20'
  };
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium tracking-wide', styles[variant], className)}>
      {children}
    </span>
  );
}

export function Switch({ checked, onChange, label, id }) {
  return (
    <label htmlFor={id} className="inline-flex items-center gap-2 cursor-pointer select-none text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)]">
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer',
          checked ? 'bg-[var(--accent)] border-[var(--accent)]' : 'bg-[var(--bg-subtle)] border-[var(--border-strong)]'
        )}
      >
        <span
          className={cn(
            'pointer-events-none block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform',
            checked ? 'translate-x-4.5' : 'translate-x-0.5'
          )}
        />
      </button>
      {label && <span>{label}</span>}
    </label>
  );
}

/**
 * MagicUI-inspired NumberTicker: animates a numeric metric smoothly on mount.
 */
export function NumberTicker({ value, format = v => String(Math.round(v)), duration = 900, className }) {
  const target = Number(value) || 0;
  const [display, setDisplay] = useState(target);

  useEffect(() => {
    if (typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const from = 0;
    const step = now => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(from + (target - from) * eased);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  return <span className={className}>{format(display)}</span>;
}

export function SectionHeader({ eyebrow, title, sub, action }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-6">
      <div className="space-y-1.5">
        <div className="font-mono text-[11px] font-semibold tracking-[0.16em] uppercase text-[var(--accent)]">{eyebrow}</div>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--fg)] leading-tight">{title}</h2>
        {sub && <p className="text-sm text-[var(--fg-muted)] max-w-2xl leading-relaxed">{sub}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function Toast({ message }) {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] rounded-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 px-4 py-2 text-xs font-semibold shadow-xl border border-white/10 animate-in fade-in"
    >
      {message}
    </div>
  );
}
