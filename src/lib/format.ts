import type { Role } from './types';

const numberFormatter = new Intl.NumberFormat('en-US');
const compactFormatter = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

export function fmtNumber(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function fmtCompact(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  if (Math.abs(value) < 1000) return numberFormatter.format(Math.round(value));
  return compactFormatter.format(value);
}

export function fmtAoa(value: number | null | undefined, compact = false): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `${compact ? fmtCompact(value) : fmtNumber(value)} AOA`;
}

export function fmtAoaCompact(value: number | null | undefined): string {
  return fmtAoa(value, true);
}

export function fmtPct(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `${fmtNumber(value, digits)}%`;
}

export function fmtDelta(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `${value > 0 ? '+' : ''}${fmtNumber(value, digits)}%`;
}

export function fmtKg(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `${fmtNumber(value, digits)} kg`;
}

export function fmtLitres(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `${fmtNumber(value, digits)} L`;
}

export function fmtKm(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `${fmtNumber(value, digits)} km`;
}

export function fmtHours(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `${fmtNumber(value, digits)} h`;
}

export function fmtCo2(value: number | null | undefined, compact = false): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const base = compact ? fmtCompact(value) : fmtNumber(value, 0);
  return `${base} kg CO₂`;
}

export function fmtDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function fmtShortDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

export function fmtDateTime(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function fmtInputDate(value: string | Date | null | undefined): string {
  if (!value) return '';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

export function timeAgo(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  const diff = Date.now() - date.getTime();
  if (Number.isNaN(diff)) return '—';
  const minutes = Math.round(diff / 60000);
  if (Math.abs(minutes) < 1) return 'just now';
  if (Math.abs(minutes) < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 30) return `${days}d ago`;
  return fmtDate(date);
}

export function titleCase(value: string | null | undefined): string {
  if (!value) return '—';
  return value
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function initials(name: string | null | undefined): string {
  if (!name) return '??';
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return `${fmtNumber(count)} ${count === 1 ? singular : plural ?? `${singular}s`}`;
}

export type Tone = 'neutral' | 'teal' | 'emerald' | 'amber' | 'red' | 'blue' | 'slate';

export const toneClasses: Record<Tone, string> = {
  neutral: 'bg-app-panel-2 text-app-muted border border-app-border',
  teal: 'bg-brand-teal-50 text-brand-teal-600 dark:bg-brand-teal/15 dark:text-brand-teal',
  emerald: 'bg-brand-emerald-50 text-brand-emerald-600 dark:bg-brand-emerald/15 dark:text-brand-emerald',
  amber: 'bg-dieselbg text-diesel dark:bg-diesel/15 dark:text-amber-300',
  red: 'bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300',
  blue: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300',
  slate: 'bg-slate-100 text-slate-600 dark:bg-slate-500/20 dark:text-slate-300',
};

export const statusTone: Record<string, Tone> = {
  active: 'emerald',
  in_transit: 'teal',
  idle: 'slate',
  maintenance: 'amber',
  archived: 'neutral',
  available: 'emerald',
  on_trip: 'teal',
  off_duty: 'slate',
  draft: 'neutral',
  scheduled: 'blue',
  assigned: 'teal',
  delayed: 'amber',
  completed: 'emerald',
  cancelled: 'red',
  in_progress: 'teal',
  overdue: 'red',
  existing: 'amber',
  confirmed: 'emerald',
  proposed: 'teal',
  simulated: 'slate',
  good: 'emerald',
  fair: 'amber',
  poor: 'red',
  critical: 'red',
  warning: 'amber',
  info: 'blue',
  success: 'emerald',
  high: 'red',
  medium: 'amber',
  low: 'emerald',
  moderate: 'amber',
  elevated: 'amber',
  diesel: 'amber',
  hydrogen: 'emerald',
  hybrid: 'teal',
  preventive: 'blue',
  corrective: 'amber',
  inspection: 'slate',
};

export function roleLabel(role: Role): string {
  const labels: Record<Role, string> = {
    administrator: 'Administrator',
    fleet_manager: 'Fleet Manager',
    operations_manager: 'Operations Manager',
    energy_analyst: 'Energy Analyst',
    viewer: 'Viewer',
  };
  return labels[role] ?? titleCase(role);
}

export function canManageFleet(role?: Role): boolean {
  return role === 'administrator' || role === 'fleet_manager';
}

export function canManageOperations(role?: Role): boolean {
  return (
    role === 'administrator' ||
    role === 'fleet_manager' ||
    role === 'operations_manager'
  );
}

export function canManageEnergy(role?: Role): boolean {
  return role === 'administrator' || role === 'energy_analyst';
}

export function canGenerateReports(role?: Role): boolean {
  return role !== undefined && role !== 'viewer';
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
