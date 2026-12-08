import { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ArrowLeft,
  BookOpen,
  Download,
  FileText,
  Info,
  Printer,
  Trash2,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useReportDetail, useReportTypes } from '../lib/hooks';
import { useToast } from '../lib/toast';
import {
  fmtAoa,
  fmtDate,
  fmtDateTime,
  fmtKg,
  fmtKm,
  fmtNumber,
  fmtPct,
  titleCase,
} from '../lib/format';
import type { ReportChart, ReportDetail, ReportTable } from '../lib/types';
import {
  Alert,
  Badge,
  Button,
  Card,
  Divider,
  ErrorState,
  PageHeader,
  SkeletonRows,
  TableShell,
} from '../components/ui';
import { ChartCard, DonutChart, SeriesChart } from '../components/charts';
import { downloadTextFile } from './Reports';

const NAVY = '#102A36';
const TEAL = '#20A6A1';

function formatCell(value: string | number | null, key: string): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value;
  if (/pct/i.test(key)) return fmtPct(value);
  if (/aoa/i.test(key)) return fmtAoa(value);
  if (/co2|kg/i.test(key)) return fmtKg(value, Number.isInteger(value) ? 0 : 1);
  if (/km/i.test(key)) return fmtKm(value);
  if (/hours/i.test(key)) return `${fmtNumber(value, 1)} h`;
  return fmtNumber(value, Number.isInteger(value) ? 0 : 2);
}

export function ReportDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { success, error: toastError } = useToast();
  const reportQuery = useReportDetail(id);
  const typesQuery = useReportTypes();

  const report = reportQuery.data;

  const typeLabel = useMemo(() => {
    const match = (typesQuery.data ?? []).find((item) => item.value === report?.type);
    return match?.label ?? titleCase(report?.type);
  }, [typesQuery.data, report?.type]);

  const exportMutation = useMutation({
    mutationFn: () => api.get<{ filename: string; csv: string }>(`/reports/${id}/export`),
    onSuccess: (data) => {
      downloadTextFile(data.filename, data.csv);
      success('CSV exported', data.filename);
    },
    onError: (error) => toastError('Export failed', error instanceof ApiError ? error.message : 'Try again.'),
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.delete(`/reports/${id}`),
    onSuccess: () => {
      success('Report deleted', 'The report was removed from history.');
      void queryClient.invalidateQueries({ queryKey: ['reports'] });
      navigate('/reports');
    },
    onError: (error) => toastError('Could not delete report', error instanceof ApiError ? error.message : 'Try again.'),
  });

  if (reportQuery.isLoading) {
    return (
      <div>
        <PageHeader title="Report" description="Loading report…" />
        <div className="card p-5"><SkeletonRows rows={10} /></div>
      </div>
    );
  }

  if (reportQuery.isError || !report) {
    return (
      <div>
        <PageHeader title="Report" />
        <ErrorState
          title="Report not found"
          message="The report may have been deleted or does not belong to this organisation."
          onRetry={() => void reportQuery.refetch()}
        />
        <Button variant="outline" className="mt-3" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => navigate('/reports')}>
          Back to reports
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`Reports · ${typeLabel}`}
        title={report.title}
        description={`Period ${report.range.label} · ${fmtDate(report.periodStart)} to ${fmtDate(report.periodEnd)} · generated ${fmtDateTime(report.generatedAt)} by ${report.generatedBy?.name ?? 'demo user'}.`}
        actions={
          <>
            <Button variant="outline" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => navigate('/reports')}>
              Back
            </Button>
            <Button variant="outline" icon={<Download className="h-4 w-4" />} loading={exportMutation.isPending} onClick={() => exportMutation.mutate()}>
              CSV
            </Button>
            <Button icon={<Printer className="h-4 w-4" />} onClick={() => exportReportPdf(report, typeLabel)}>
              PDF
            </Button>
            {user?.role === 'administrator' ? (
              <Button variant="danger" icon={<Trash2 className="h-4 w-4" />} loading={deleteMutation.isPending} onClick={() => deleteMutation.mutate()}>
                Delete
              </Button>
            ) : null}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="teal">{typeLabel}</Badge>
        <Badge tone={report.saved ? 'emerald' : 'amber'}>{report.saved ? 'Saved report' : 'Preview'}</Badge>
        <Badge tone="neutral">{report.range.days} days</Badge>
        <Badge tone="neutral">{report.tables.length} tables · {report.charts.length} charts</Badge>
      </div>

      <Card className="p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-teal-50 text-brand-teal-600 dark:bg-brand-teal/10 dark:text-brand-teal">
            <FileText className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-app-text">Executive summary</h2>
            <p className="mt-1 text-sm leading-relaxed text-app-muted">{report.summary}</p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {report.highlights.map((highlight) => (
          <div key={highlight.label} className="card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-app-subtle">{highlight.label}</p>
            <p className="mt-1 font-display text-lg font-bold text-app-text">{highlight.value}</p>
            {highlight.note ? <p className="mt-0.5 text-[10.5px] text-app-muted">{highlight.note}</p> : null}
          </div>
        ))}
      </div>

      {report.charts.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {report.charts.map((chart) => (
            <ReportChartPanel key={chart.title} chart={chart} />
          ))}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          {report.sections.map((section) => (
            <Card key={section.title} className="p-5">
              <h2 className="font-display text-base font-bold text-app-text">{section.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-app-muted">{section.body}</p>
              {section.bullets?.length ? (
                <ul className="mt-2 space-y-1">
                  {section.bullets.map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2 text-[12px] leading-relaxed text-app-muted">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brand-teal" />
                      {bullet}
                    </li>
                  ))}
                </ul>
              ) : null}
            </Card>
          ))}

          {report.tables.map((table) => (
            <ReportTablePanel key={table.title} table={table} />
          ))}
        </div>

        <div className="space-y-4">
          <Card className="p-4">
            <h2 className="font-display text-sm font-bold text-app-text">Report metadata</h2>
            <dl className="mt-3 space-y-2 text-[11px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-app-subtle">Type</dt>
                <dd className="text-right font-semibold text-app-text">{typeLabel}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-app-subtle">Period</dt>
                <dd className="text-right font-semibold text-app-text">{report.range.label}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-app-subtle">From</dt>
                <dd className="text-right font-semibold text-app-text">{fmtDate(report.periodStart)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-app-subtle">To</dt>
                <dd className="text-right font-semibold text-app-text">{fmtDate(report.periodEnd)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-app-subtle">Generated</dt>
                <dd className="text-right font-semibold text-app-text">{fmtDateTime(report.generatedAt)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-app-subtle">Author</dt>
                <dd className="text-right font-semibold text-app-text">{report.generatedBy?.name ?? '—'}</dd>
              </div>
            </dl>
          </Card>

          <Card className="p-4">
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 text-brand-teal" />
              <h2 className="font-display text-sm font-bold text-app-text">Assumptions</h2>
            </div>
            <div className="mt-3 space-y-1.5">
              {report.assumptions.map((assumption) => (
                <div key={assumption.label} className="rounded-lg bg-app-panel-2 px-3 py-2">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-[11px] text-app-muted">{assumption.label}</span>
                    <span className="text-right text-[11px] font-semibold text-app-text">{assumption.value}</span>
                  </div>
                  {assumption.note ? <p className="mt-0.5 text-[10px] text-app-subtle">{assumption.note}</p> : null}
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-brand-teal" />
              <h2 className="font-display text-sm font-bold text-app-text">Sources & notes</h2>
            </div>
            <div className="mt-3 space-y-2">
              {report.sources.map((source) => (
                <p key={source} className="text-[10.5px] leading-relaxed text-app-muted">
                  <span className="font-semibold text-app-text">Source: </span>{source}
                </p>
              ))}
              <Divider className="my-1" />
              {report.notes.map((note) => (
                <p key={note} className="text-[10.5px] leading-relaxed text-app-subtle">• {note}</p>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <Alert tone="warning" title="Demonstration data">
        This report was generated from synthetic HYDROFLEET demonstration data. It is not a real Kwanza Logistics result.
        Hydrogen quantities are in kilograms; proposed and simulated hydrogen stations are planning assumptions and are not operational infrastructure.
      </Alert>
    </div>
  );
}

function ReportChartPanel({ chart }: { chart: ReportChart }) {
  if (chart.kind === 'pie') {
    const key = chart.series[0]?.key;
    const data = chart.data.map((row, index) => ({
      name: String(row[chart.xKey] ?? `Item ${index + 1}`),
      value: Number(row[key] ?? 0),
    }));
    return (
      <ChartCard title={chart.title} subtitle={chart.unit ? `Unit: ${chart.unit}` : undefined}>
        <DonutChart data={data} height={250} unit={chart.unit} />
      </ChartCard>
    );
  }
  return (
    <ChartCard title={chart.title} subtitle={chart.unit ? `Unit: ${chart.unit}` : undefined}>
      <SeriesChart
        data={chart.data}
        xKey={chart.xKey}
        height={250}
        series={chart.series.map((entry, index) => ({
          key: entry.key,
          label: entry.label,
          color: entry.color,
          kind: chart.kind === 'bar' ? 'bar' : chart.kind === 'line' ? 'line' : 'area',
          dashed: index > 1 && chart.kind === 'line',
        }))}
        valueFormatter={(value) => fmtNumber(value, Math.abs(value) < 10 ? 2 : 0)}
        xTickFormatter={(value) => String(value).split('→')[0].trim()}
      />
    </ChartCard>
  );
}

function ReportTablePanel({ table }: { table: ReportTable }) {
  return (
    <Card>
      <div className="border-b border-app-border px-4 py-3">
        <h2 className="font-display text-base font-bold text-app-text">{table.title}</h2>
      </div>
      <TableShell>
        <thead>
          <tr>
            {table.columns.map((column) => (
              <th key={column.key} className={column.align === 'right' ? 'text-right' : column.align === 'center' ? 'text-center' : undefined}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, index) => (
            <tr key={index}>
              {table.columns.map((column) => (
                <td
                  key={column.key}
                  className={
                    column.align === 'right'
                      ? 'whitespace-nowrap text-right text-xs'
                      : column.align === 'center'
                        ? 'whitespace-nowrap text-center text-xs'
                        : 'text-xs'
                  }
                >
                  {formatCell(row[column.key], column.key)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </TableShell>
    </Card>
  );
}

/* ------------------------------ PDF export ------------------------------ */

function exportReportPdf(report: ReportDetail, typeLabel: string) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 42;

  // Header band
  doc.setFillColor(NAVY);
  doc.rect(0, 0, pageWidth, 74, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('HYDROFLEET', margin, 30);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(190, 220, 218);
  doc.text('Fleet energy & hydrogen transition — demonstration report', margin, 46);
  doc.text(`Generated ${fmtDateTime(report.generatedAt)}`, margin, 60);

  doc.setTextColor(NAVY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  const titleLines = doc.splitTextToSize(report.title, pageWidth - margin * 2);
  let y = 100;
  doc.text(titleLines, margin, y);
  y += titleLines.length * 20 + 4;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(90, 110, 116);
  doc.text(`${typeLabel}  ·  Period: ${report.range.label}`, margin, y);
  y += 13;
  doc.text(`${fmtDate(report.periodStart)} to ${fmtDate(report.periodEnd)}  ·  Author: ${report.generatedBy?.name ?? 'Demo user'}`, margin, y);
  y += 20;

  doc.setTextColor(NAVY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Executive summary', margin, y);
  y += 14;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(60, 80, 86);
  const summary = doc.splitTextToSize(report.summary, pageWidth - margin * 2);
  doc.text(summary, margin, y);
  y += summary.length * 12 + 12;

  if (report.highlights.length) {
    autoTable(doc, {
      startY: y,
      head: [['Highlight', 'Value', 'Note']],
      body: report.highlights.map((item) => [item.label, item.value, item.note ?? '']),
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 4, textColor: [60, 80, 86] },
      headStyles: { fillColor: [16, 42, 54], textColor: 255 },
      margin: { left: margin, right: margin },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;
  }

  for (const section of report.sections) {
    if (y > 730) {
      doc.addPage();
      y = 50;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(NAVY);
    doc.text(section.title, margin, y);
    y += 14;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(60, 80, 86);
    const lines = doc.splitTextToSize(section.body, pageWidth - margin * 2);
    doc.text(lines, margin, y);
    y += lines.length * 12 + 4;
    for (const bullet of section.bullets ?? []) {
      const bulletLines = doc.splitTextToSize(`• ${bullet}`, pageWidth - margin * 2 - 10);
      if (y > 760) {
        doc.addPage();
        y = 50;
      }
      doc.text(bulletLines, margin + 8, y);
      y += bulletLines.length * 11 + 2;
    }
    y += 10;
  }

  for (const table of report.tables) {
    if (y > 690) {
      doc.addPage();
      y = 50;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(NAVY);
    doc.text(table.title, margin, y);
    y += 8;
    autoTable(doc, {
      startY: y,
      head: [table.columns.map((column) => column.label)],
      body: table.rows.map((row) =>
        table.columns.map((column) => formatCell(row[column.key], column.key)),
      ),
      theme: 'striped',
      styles: { fontSize: 7.5, cellPadding: 3.5, textColor: [60, 80, 86] },
      headStyles: { fillColor: [32, 166, 161], textColor: 255 },
      alternateRowStyles: { fillColor: [244, 248, 248] },
      margin: { left: margin, right: margin },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;
  }

  for (const chart of report.charts) {
    if (y > 660) {
      doc.addPage();
      y = 50;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(NAVY);
    doc.text(`${chart.title} (chart data)`, margin, y);
    y += 8;
    autoTable(doc, {
      startY: y,
      head: [[chart.xKey, ...chart.series.map((entry) => entry.label)]],
      body: chart.data.map((row) => [
        String(row[chart.xKey] ?? ''),
        ...chart.series.map((entry) => formatCell(Number(row[entry.key] ?? 0), entry.key)),
      ]),
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 3.5, textColor: [60, 80, 86] },
      headStyles: { fillColor: [16, 42, 54], textColor: 255 },
      margin: { left: margin, right: margin },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;
  }

  if (y > 640) {
    doc.addPage();
    y = 50;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(NAVY);
  doc.text('Assumptions', margin, y);
  y += 8;
  autoTable(doc, {
    startY: y,
    head: [['Item', 'Value']],
    body: report.assumptions.map((assumption) => [assumption.label, assumption.value]),
    theme: 'striped',
    styles: { fontSize: 8, cellPadding: 3.5, textColor: [60, 80, 86] },
    headStyles: { fillColor: [32, 166, 161], textColor: 255 },
    margin: { left: margin, right: margin },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;

  if (y > 640) {
    doc.addPage();
    y = 50;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(NAVY);
  doc.text('Sources & notes', margin, y);
  y += 14;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(90, 110, 116);
  for (const source of report.sources) {
    const lines = doc.splitTextToSize(`Source: ${source}`, pageWidth - margin * 2);
    if (y > 770) {
      doc.addPage();
      y = 50;
    }
    doc.text(lines, margin, y);
    y += lines.length * 10 + 3;
  }
  for (const note of report.notes) {
    const lines = doc.splitTextToSize(`• ${note}`, pageWidth - margin * 2);
    if (y > 770) {
      doc.addPage();
      y = 50;
    }
    doc.text(lines, margin, y);
    y += lines.length * 10 + 3;
  }

  // Footer page numbers
  const pages = (doc as unknown as { getNumberOfPages: () => number }).getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFontSize(7.5);
    doc.setTextColor(140, 160, 166);
    doc.text(
      `HYDROFLEET · synthetic demonstration data · page ${page} of ${pages}`,
      margin,
      doc.internal.pageSize.getHeight() - 20,
    );
  }

  const safeTitle = report.title.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase();
  doc.save(`${safeTitle || 'hydrofleet-report'}.pdf`);
}
