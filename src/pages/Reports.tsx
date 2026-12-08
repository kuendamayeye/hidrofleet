import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import {
  CalendarRange,
  FileSpreadsheet,
  FileText,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useDebounced, useReportTypes, useReports } from '../lib/hooks';
import { useToast } from '../lib/toast';
import {
  canGenerateReports,
  fmtDate,
  fmtDateTime,
  fmtInputDate,
  fmtNumber,
  titleCase,
} from '../lib/format';
import type { ReportDetail, ReportSummaryRecord } from '../lib/types';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  SkeletonRows,
  StatCard,
  TableShell,
} from '../components/ui';

const REPORT_ICONS: Record<string, typeof FileText> = {
  fleet_performance: FileText,
  energy_consumption: FileSpreadsheet,
  diesel_hydrogen_comparison: FileText,
  hydrogen_demand: FileText,
  infrastructure_readiness: FileText,
  financial_summary: FileText,
  environmental_impact: FileText,
};

export function downloadTextFile(filename: string, content: string, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

interface GenerateFormValues {
  type: string;
  from: string;
  to: string;
  title: string;
}

export function ReportsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { success, error: toastError } = useToast();
  const canGenerate = canGenerateReports(user?.role);
  const isAdmin = user?.role === 'administrator';

  const [type, setType] = useState('');
  const [search, setSearch] = useState('');
  const [generateOpen, setGenerateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ReportSummaryRecord | null>(null);
  const debounced = useDebounced(search);

  const reportsQuery = useReports({ type: type || undefined, search: debounced.trim() || undefined });
  const typesQuery = useReportTypes();

  const reports = reportsQuery.data ?? [];
  const types = typesQuery.data ?? [];
  const labelFor = useMemo(() => {
    const map: Record<string, string> = {};
    for (const item of types) map[item.value] = item.label;
    return (value: string) => map[value] ?? titleCase(value);
  }, [types]);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/reports/${id}`),
    onSuccess: () => {
      success('Report deleted', 'The report was removed from history.');
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
    onError: (error) => toastError('Could not delete report', error instanceof ApiError ? error.message : 'Try again.'),
  });

  const recentCount = reports.filter((report) => {
    const created = new Date(report.createdAt).getTime();
    return Date.now() - created < 7 * 24 * 60 * 60 * 1000;
  }).length;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Reporting · evidence and assumptions"
        title="Reports"
        description="Generate, review and export operational and hydrogen-transition reports. Every report states its period, assumptions, values and sources; CSV and PDF exports are supported."
        actions={
          canGenerate ? (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setGenerateOpen(true)}>
              Generate report
            </Button>
          ) : (
            <Badge tone="neutral">Read-only role</Badge>
          )
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-2">
        <StatCard label="Reports in history" value={fmtNumber(reports.length)} hint="Saved demo reports" icon={<FileText className="h-4 w-4" />} tone="teal" />
        <StatCard label="Last 7 days" value={fmtNumber(recentCount)} hint="Recently generated" icon={<CalendarRange className="h-4 w-4" />} tone="emerald" />
      </div>

      <Card>
        <div className="flex flex-col gap-2 border-b border-app-border px-4 py-3 lg:flex-row lg:items-center">
          <div className="flex-1">
            <h2 className="font-display text-base font-bold text-app-text">Report history</h2>
            <p className="mt-0.5 text-xs text-app-muted">Reports are generated from synthetic demonstration data and stored per organisation.</p>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-app-subtle" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search reports…"
              className="w-full pl-9 lg:w-[240px]"
            />
          </div>
        </div>

        {reportsQuery.isLoading ? (
          <div className="p-4"><SkeletonRows rows={6} /></div>
        ) : reportsQuery.isError ? (
          <div className="p-4"><ErrorState message="Reports could not be loaded." onRetry={() => void reportsQuery.refetch()} /></div>
        ) : reports.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="No reports yet"
              description={canGenerate ? 'Generate your first report to populate the history.' : 'No reports have been generated for this organisation.'}
              icon={<FileText className="h-5 w-5" />}
              action={canGenerate ? <Button onClick={() => setGenerateOpen(true)} icon={<Plus className="h-4 w-4" />}>Generate report</Button> : undefined}
            />
          </div>
        ) : (
          <TableShell>
            <thead>
              <tr>
                <th>Report</th>
                <th>Type</th>
                <th>Period</th>
                <th>Generated</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((report) => {
                const Icon = REPORT_ICONS[report.type] ?? FileText;
                return (
                  <tr key={report.id}>
                    <td className="max-w-[340px]">
                      <Link to={`/reports/${report.id}`} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-teal-50 text-brand-teal-600 dark:bg-brand-teal/10 dark:text-brand-teal">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-semibold text-app-text">{report.title}</span>
                          <span className="mt-0.5 block truncate text-[10px] text-app-subtle">{report.summary}</span>
                        </span>
                      </Link>
                    </td>
                    <td><Badge tone="teal">{labelFor(report.type)}</Badge></td>
                    <td className="whitespace-nowrap text-xs">{fmtDate(report.periodStart)} – {fmtDate(report.periodEnd)}</td>
                    <td className="whitespace-nowrap text-[11px] text-app-muted">{fmtDateTime(report.createdAt)}</td>
                    <td>
                      <div className="flex items-center justify-end gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => navigate(`/reports/${report.id}`)}>Open</Button>
                        {isAdmin ? (
                          <button
                            type="button"
                            aria-label="Delete report"
                            title="Delete report"
                            className="rounded p-1.5 text-app-subtle hover:bg-danger/10 hover:text-danger"
                            onClick={() => setDeleteTarget(report)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableShell>
        )}
      </Card>

      <Alert tone="info" title="Report content">
        Reports include a period, stated assumptions, computed values, charts, tables and source notes. Hydrogen is always reported in kilograms.
        Tank-to-wheel (TTW) and well-to-wheel (WTW) emissions are reported separately, and proposed or simulated hydrogen stations are labelled as planning assumptions.
      </Alert>

      {generateOpen ? (
        <GenerateReportModal
          open={generateOpen}
          types={types}
          onClose={() => setGenerateOpen(false)}
          onGenerated={(report) => {
            setGenerateOpen(false);
            void queryClient.invalidateQueries({ queryKey: ['reports'] });
            if (report.id) {
              navigate(`/reports/${report.id}`);
            } else {
              success('Report generated', 'The report was generated but not saved.');
            }
          }}
        />
      ) : null}

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete report"
        description={deleteTarget?.title}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="danger" loading={deleteMutation.isPending} onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}>
              Delete
            </Button>
          </>
        }
      >
        <p className="text-sm text-app-muted">This removes the saved report from history. Generated content can be recreated at any time.</p>
      </Modal>
    </div>
  );
}

function GenerateReportModal({
  open,
  types,
  onClose,
  onGenerated,
}: {
  open: boolean;
  types: { value: string; label: string }[];
  onClose: () => void;
  onGenerated: (report: ReportDetail) => void;
}) {
  const { success, error: toastError } = useToast();
  const today = new Date();
  const start = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<GenerateFormValues>({
    defaultValues: {
      type: types[0]?.value ?? 'fleet_performance',
      from: fmtInputDate(start),
      to: fmtInputDate(today),
      title: '',
    },
  });

  const selectedType = watch('type');

  const mutation = useMutation({
    mutationFn: (values: GenerateFormValues) =>
      api.post<ReportDetail>('/reports/generate', {
        type: values.type,
        from: new Date(values.from).toISOString(),
        to: new Date(`${values.to}T23:59:59`).toISOString(),
        title: values.title.trim() || undefined,
        save: true,
      }),
    onSuccess: (report) => {
      success('Report generated', 'The report has been saved to history.');
      onGenerated(report);
    },
    onError: (error) => toastError('Could not generate report', error instanceof ApiError ? error.message : 'Try again.'),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Generate report"
      description="Choose the report type and period. The report will be saved to history."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button form="report-form" type="submit" loading={mutation.isPending} icon={<FileText className="h-4 w-4" />}>
            Generate
          </Button>
        </>
      }
    >
      <form id="report-form" className="space-y-3" onSubmit={handleSubmit((values) => mutation.mutate(values))}>
        <Field label="Report type" required>
          <Select {...register('type', { required: true })}>
            {types.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="From" required error={errors.from?.message}>
            <Input type="date" {...register('from', { required: 'Start date is required' })} />
          </Field>
          <Field label="To" required error={errors.to?.message}>
            <Input type="date" {...register('to', { required: 'End date is required' })} />
          </Field>
        </div>
        <Field label="Title" hint="Optional — a descriptive title is generated automatically">
          <Input {...register('title')} placeholder={`e.g. ${titleCase(selectedType)} Q4`} />
        </Field>
        <Alert tone="info">
          Reports use the current synthetic fleet, trip and energy data for the selected period. Proposed and simulated stations are never treated as operational.
        </Alert>
      </form>
    </Modal>
  );
}
