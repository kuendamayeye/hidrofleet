import {
  useEffect,
  forwardRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  RefreshCw,
  X,
  XCircle,
} from 'lucide-react';
import { statusTone, titleCase, toneClasses, type Tone } from '../lib/format';

export { clsx };

/* ------------------------------- Page header ------------------------------- */

export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
}: {
  title: string;
  description?: string;
  eyebrow?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-teal-600 dark:text-brand-teal">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="font-display text-2xl font-bold tracking-tight text-app-text sm:text-[28px]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-app-muted">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function SectionHeading({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <h2 className="font-display text-base font-bold text-app-text">{title}</h2>
        {description ? <p className="mt-0.5 text-xs text-app-muted">{description}</p> : null}
      </div>
      {actions}
    </div>
  );
}

/* --------------------------------- Buttons --------------------------------- */

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'emerald';
type ButtonSize = 'sm' | 'md' | 'lg';

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    'bg-brand-navy text-white hover:bg-brand-navy-700 shadow-sm dark:bg-brand-teal dark:text-brand-navy dark:hover:bg-brand-teal/90',
  secondary:
    'bg-brand-teal-50 text-brand-teal-600 hover:bg-brand-teal-50/70 dark:bg-brand-teal/15 dark:text-brand-teal dark:hover:bg-brand-teal/25',
  outline:
    'border border-app-border bg-app-panel text-app-text hover:border-brand-teal/50 hover:bg-app-panel-2',
  ghost: 'text-app-muted hover:bg-app-panel-2 hover:text-app-text',
  danger: 'bg-danger text-white hover:bg-danger/90',
  emerald: 'bg-brand-emerald text-white hover:bg-brand-emerald-600',
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'h-8 gap-1.5 rounded-lg px-2.5 text-xs',
  md: 'h-10 gap-2 rounded-xl px-4 text-sm',
  lg: 'h-11 gap-2 rounded-xl px-5 text-sm',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={clsx(
        'inline-flex select-none items-center justify-center font-semibold transition focus-ring disabled:cursor-not-allowed disabled:opacity-50',
        buttonSizes[size],
        buttonVariants[variant],
        className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
    </button>
  );
}

/* ---------------------------------- Badges --------------------------------- */

export function Badge({
  children,
  tone = 'neutral',
  dot = false,
  className,
}: {
  children: ReactNode;
  tone?: Tone;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span className={clsx('chip', toneClasses[tone], className)}>
      {dot ? <span className="h-1.5 w-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  );
}

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return (
    <Badge tone={statusTone[status] ?? 'neutral'} dot>
      {label ?? titleCase(status)}
    </Badge>
  );
}

export function EnergyBadge({ source }: { source: string }) {
  const tone: Tone = source === 'hydrogen' ? 'emerald' : source === 'hybrid' ? 'teal' : 'amber';
  return (
    <Badge tone={tone}>
      {source === 'hydrogen' ? 'H₂' : titleCase(source)}
    </Badge>
  );
}

/* ---------------------------------- Cards ---------------------------------- */

export function Card({
  children,
  className,
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'article';
}) {
  return <Tag className={clsx('card', className)}>{children}</Tag>;
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'teal',
  delta,
  deltaLabel,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: Tone;
  delta?: number | null;
  deltaLabel?: string;
}) {
  const positive = delta !== undefined && delta !== null && delta >= 0;
  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-app-subtle">
          {label}
        </p>
        {icon ? (
          <span className={clsx('flex h-8 w-8 items-center justify-center rounded-lg', toneClasses[tone])}>
            {icon}
          </span>
        ) : null}
      </div>
      <p className="mt-2 font-display text-xl font-bold leading-tight text-app-text sm:text-2xl">
        {value}
      </p>
      <div className="mt-1 flex items-center gap-2">
        {delta !== undefined && delta !== null ? (
          <span
            className={clsx(
              'text-[11px] font-semibold',
              positive ? 'text-brand-emerald' : 'text-danger',
            )}
          >
            {positive ? '+' : ''}
            {delta.toFixed(1)}%
          </span>
        ) : null}
        {hint ? <span className="text-[11px] text-app-muted">{hint}</span> : null}
        {deltaLabel ? <span className="text-[11px] text-app-subtle">{deltaLabel}</span> : null}
      </div>
    </div>
  );
}

export function KeyValue({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-[0.07em] text-app-subtle">
        {label}
      </dt>
      <dd className="mt-0.5 truncate text-sm font-medium text-app-text">{value}</dd>
    </div>
  );
}

/* ---------------------------------- Forms ---------------------------------- */

export function Field({
  label,
  error,
  hint,
  required,
  children,
  className,
}: {
  label?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      {label ? (
        <label className="label">
          {label}
          {required ? <span className="ml-0.5 text-danger">*</span> : null}
        </label>
      ) : null}
      {children}
      {error ? <p className="mt-1 text-xs font-medium text-danger">{error}</p> : null}
      {!error && hint ? <p className="mt-1 text-xs text-app-subtle">{hint}</p> : null}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => {
    return <input ref={ref} className={clsx('hf-input', className)} {...props} />;
  }
);
Input.displayName = 'Input';

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={clsx('hf-select', className)} {...props}>
      {children}
    </select>
  );
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={clsx('hf-textarea', className)} {...props} />;
}

export function Checkbox({
  label,
  description,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; description?: string }) {
  return (
    <label className={clsx('flex cursor-pointer items-start gap-2.5', className)}>
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4 rounded border-app-border text-brand-teal accent-brand-teal focus:ring-brand-teal/30"
        {...props}
      />
      <span>
        <span className="block text-sm font-medium text-app-text">{label}</span>
        {description ? <span className="block text-xs text-app-muted">{description}</span> : null}
      </span>
    </label>
  );
}

/* ---------------------------------- Table ---------------------------------- */

export function TableShell({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={clsx('overflow-x-auto', className)}>
      <table className="hf-table">{children}</table>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  compact = false,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={clsx(
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-app-border text-center',
        compact ? 'px-4 py-8' : 'px-6 py-14',
      )}
    >
      {icon ? (
        <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-app-panel-2 text-app-subtle">
          {icon}
        </span>
      ) : null}
      <p className="text-sm font-semibold text-app-text">{title}</p>
      {description ? <p className="mt-1 max-w-md text-xs text-app-muted">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

/* --------------------------------- Feedback -------------------------------- */

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={clsx('h-5 w-5 animate-spin text-brand-teal', className)} />;
}

export function PageLoader({ label = 'Loading workspace…' }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3">
      <Spinner className="h-7 w-7" />
      <p className="text-sm text-app-muted">{label}</p>
    </div>
  );
}

export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2.5 p-1">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="skeleton h-10 w-full" style={{ opacity: 1 - index * 0.12 }} />
      ))}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-danger/30 bg-danger/5 px-6 py-10 text-center">
      <XCircle className="mb-2 h-7 w-7 text-danger" />
      <p className="text-sm font-semibold text-app-text">{title}</p>
      {message ? <p className="mt-1 max-w-md text-xs text-app-muted">{message}</p> : null}
      {onRetry ? (
        <Button variant="outline" size="sm" className="mt-3" onClick={onRetry} icon={<RefreshCw className="h-3.5 w-3.5" />}>
          Retry
        </Button>
      ) : null}
    </div>
  );
}

const alertStyles = {
  info: { wrap: 'border-brand-teal/30 bg-brand-teal-50/60 dark:bg-brand-teal/10', icon: <Info className="h-4 w-4 text-brand-teal-600 dark:text-brand-teal" /> },
  success: { wrap: 'border-brand-emerald/30 bg-brand-emerald-50/70 dark:bg-brand-emerald/10', icon: <CheckCircle2 className="h-4 w-4 text-brand-emerald" /> },
  warning: { wrap: 'border-warning/35 bg-amber-50/80 dark:bg-warning/10', icon: <AlertTriangle className="h-4 w-4 text-warning" /> },
  danger: { wrap: 'border-danger/30 bg-red-50/70 dark:bg-danger/10', icon: <XCircle className="h-4 w-4 text-danger" /> },
} as const;

export function Alert({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: keyof typeof alertStyles;
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  const style = alertStyles[tone];
  return (
    <div className={clsx('flex items-start gap-2.5 rounded-xl border px-3.5 py-3', style.wrap, className)}>
      <div className="mt-0.5 shrink-0">{style.icon}</div>
      <div className="min-w-0 text-xs leading-relaxed text-app-muted">
        {title ? <p className="mb-0.5 text-sm font-semibold text-app-text">{title}</p> : null}
        {children}
      </div>
    </div>
  );
}

/* ---------------------------------- Modal ---------------------------------- */

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  const widths = {
    sm: 'max-w-md',
    md: 'max-w-xl',
    lg: 'max-w-3xl',
    xl: 'max-w-5xl',
  };

  return createPortal(
    <div className="fixed inset-0 z-[9998] flex items-start justify-center overflow-y-auto bg-brand-navy/45 p-4 backdrop-blur-sm sm:p-8 no-print">
      <div
        className={clsx(
          'relative my-auto w-full rounded-2xl border border-app-border bg-app-panel shadow-pop animate-fade-in',
          widths[size],
        )}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="flex items-start justify-between gap-4 border-b border-app-border px-5 py-4">
          <div>
            <h3 className="font-display text-base font-bold text-app-text">{title}</h3>
            {description ? <p className="mt-0.5 text-xs text-app-muted">{description}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-app-subtle transition hover:bg-app-panel-2 hover:text-app-text"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto px-5 py-4">{children}</div>
        {footer ? (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-app-border px-5 py-3.5">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

/* ----------------------------------- Tabs ---------------------------------- */

export function Tabs({
  items,
  value,
  onChange,
  className,
}: {
  items: { value: string; label: string; count?: number }[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <div className={clsx('flex flex-wrap gap-1 rounded-xl border border-app-border bg-app-panel p-1', className)}>
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          onClick={() => onChange(item.value)}
          className={clsx(
            'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition',
            value === item.value
              ? 'bg-brand-navy text-white shadow-sm dark:bg-brand-teal dark:text-brand-navy'
              : 'text-app-muted hover:bg-app-panel-2 hover:text-app-text',
          )}
        >
          {item.label}
          {item.count !== undefined ? (
            <span
              className={clsx(
                'rounded-full px-1.5 py-0.5 text-[10px]',
                value === item.value ? 'bg-white/20' : 'bg-app-panel-2 text-app-subtle',
              )}
            >
              {item.count}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

/* -------------------------------- Progress --------------------------------- */

export function ProgressBar({
  value,
  tone = 'teal',
  className,
}: {
  value: number;
  tone?: 'teal' | 'emerald' | 'amber' | 'red';
  className?: string;
}) {
  const colors = {
    teal: 'bg-brand-teal',
    emerald: 'bg-brand-emerald',
    amber: 'bg-warning',
    red: 'bg-danger',
  };
  return (
    <div className={clsx('h-1.5 w-full overflow-hidden rounded-full bg-app-border', className)}>
      <div
        className={clsx('h-full rounded-full transition-all', colors[tone])}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

export function Divider({ className }: { className?: string }) {
  return <div className={clsx('h-px w-full bg-app-border', className)} />;
}

export function InfoList({ items }: { items: { label: string; value: ReactNode; note?: string }[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.label}>
          <dt className="text-[11px] font-semibold uppercase tracking-[0.07em] text-app-subtle">
            {item.label}
          </dt>
          <dd className="mt-0.5 text-sm text-app-text">
            {item.value}
            {item.note ? <span className="ml-1 text-[11px] text-app-subtle">{item.note}</span> : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}
