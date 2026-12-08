import type { ReactNode } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import clsx from 'clsx';
import { useTheme } from '../lib/theme';
import { fmtCompact, fmtNumber } from '../lib/format';

export const chartPalette = [
  '#20A6A1',
  '#27AE83',
  '#102A36',
  '#D97706',
  '#2563EB',
  '#7C3AED',
  '#DC2626',
  '#64748B',
  '#0EA5E9',
  '#84CC16',
];

export interface ChartSeries {
  key: string;
  label: string;
  color?: string;
  kind?: 'bar' | 'line' | 'area';
  dashed?: boolean;
  stackId?: string;
}

export function ChartCard({
  title,
  subtitle,
  actions,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx('card p-4 sm:p-5', className)}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-sm font-bold text-app-text">{title}</h3>
          {subtitle ? <p className="mt-0.5 text-[11px] text-app-muted">{subtitle}</p> : null}
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}

interface HfTooltipProps {
  active?: boolean;
  payload?: { name?: string; value?: number; color?: string; dataKey?: string | number }[];
  label?: string | number;
  unit?: string;
  valueFormatter?: (value: number) => string;
}

function HfTooltip({ active, payload, label, unit, valueFormatter }: HfTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-lg border border-app-border bg-app-panel px-3 py-2 shadow-pop">
      {label !== undefined && label !== '' ? (
        <p className="mb-1 text-[11px] font-semibold text-app-text">{label}</p>
      ) : null}
      <div className="space-y-0.5">
        {payload.map((entry, index) => (
          <div key={`${entry.dataKey}-${index}`} className="flex items-center gap-2 text-[11px]">
            <span className="h-2 w-2 rounded-full" style={{ background: entry.color }} />
            <span className="text-app-muted">{entry.name}:</span>
            <span className="font-semibold text-app-text">
              {valueFormatter
                ? valueFormatter(Number(entry.value ?? 0))
                : `${fmtNumber(Number(entry.value ?? 0), Math.abs(Number(entry.value ?? 0)) < 10 ? 2 : 0)}${unit ? ` ${unit}` : ''}`}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SeriesChart({
  data,
  xKey,
  series,
  height = 260,
  unit,
  stacked = false,
  xTickFormatter,
  yTickFormatter,
  valueFormatter,
  className,
}: {
  data: Record<string, string | number>[];
  xKey: string;
  series: ChartSeries[];
  height?: number;
  unit?: string;
  stacked?: boolean;
  xTickFormatter?: (value: string | number) => string;
  yTickFormatter?: (value: number) => string;
  valueFormatter?: (value: number) => string;
  className?: string;
}) {
  const { theme } = useTheme();
  const axisColor = theme === 'dark' ? '#93ABB1' : '#6B8188';
  const gridColor = theme === 'dark' ? '#234451' : '#E7EEEE';

  return (
    <div className={className} style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 10, left: -8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
          <XAxis
            dataKey={xKey}
            tick={{ fontSize: 10.5, fill: axisColor }}
            axisLine={{ stroke: gridColor }}
            tickLine={false}
            tickFormatter={xTickFormatter}
            interval="preserveStartEnd"
            minTickGap={12}
          />
          <YAxis
            tick={{ fontSize: 10.5, fill: axisColor }}
            axisLine={false}
            tickLine={false}
            tickFormatter={yTickFormatter ?? ((value: number) => fmtCompact(value))}
            width={46}
          />
          <Tooltip
            content={(props) => (
              <HfTooltip
                {...(props as HfTooltipProps)}
                unit={unit}
                valueFormatter={valueFormatter}
              />
            )}
            cursor={{ fill: theme === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(16,42,54,0.04)' }}
          />
          <Legend
            iconType="circle"
            iconSize={7}
            wrapperStyle={{ fontSize: 11, color: axisColor, paddingTop: 6 }}
          />
          {series.map((entry, index) => {
            const color = entry.color ?? chartPalette[index % chartPalette.length];
            if (entry.kind === 'line') {
              return (
                <Line
                  key={entry.key}
                  type="monotone"
                  dataKey={entry.key}
                  name={entry.label}
                  stroke={color}
                  strokeWidth={2.2}
                  dot={false}
                  strokeDasharray={entry.dashed ? '5 4' : undefined}
                  activeDot={{ r: 4 }}
                />
              );
            }
            if (entry.kind === 'area') {
              return (
                <Area
                  key={entry.key}
                  type="monotone"
                  dataKey={entry.key}
                  name={entry.label}
                  stroke={color}
                  strokeWidth={2}
                  fill={color}
                  fillOpacity={0.14}
                  stackId={entry.stackId}
                />
              );
            }
            return (
              <Bar
                key={entry.key}
                dataKey={entry.key}
                name={entry.label}
                fill={color}
                stackId={stacked ? entry.stackId ?? 'stack' : entry.stackId}
                radius={[4, 4, 0, 0]}
                maxBarSize={46}
              />
            );
          })}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DonutChart({
  data,
  height = 240,
  unit,
  centerLabel,
  centerValue,
}: {
  data: { name: string; value: number; color?: string }[];
  height?: number;
  unit?: string;
  centerLabel?: string;
  centerValue?: string;
}) {
  const { theme } = useTheme();
  const axisColor = theme === 'dark' ? '#93ABB1' : '#6B8188';
  const total = data.reduce((sum, item) => sum + item.value, 0);

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius="58%"
            outerRadius="82%"
            paddingAngle={2}
            strokeWidth={0}
          >
            {data.map((entry, index) => (
              <Cell key={entry.name} fill={entry.color ?? chartPalette[index % chartPalette.length]} />
            ))}
          </Pie>
          <Tooltip
            content={(props) => <HfTooltip {...(props as HfTooltipProps)} unit={unit} />}
          />
          <Legend
            iconType="circle"
            iconSize={7}
            wrapperStyle={{ fontSize: 11, color: axisColor }}
          />
          {total > 0 && (centerLabel || centerValue) ? (
            <text x="50%" y="46%" textAnchor="middle" dominantBaseline="middle">
              <tspan x="50%" y="44%" style={{ fontSize: 18, fontWeight: 700, fill: theme === 'dark' ? '#E9F2F2' : '#102A36' }}>
                {centerValue ?? fmtCompact(total)}
              </tspan>
              <tspan x="50%" y="53%" style={{ fontSize: 10, fill: axisColor }}>
                {centerLabel ?? ''}
              </tspan>
            </text>
          ) : null}
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MiniBar({
  values,
  color = '#20A6A1',
  height = 34,
}: {
  values: number[];
  color?: string;
  height?: number;
}) {
  const max = Math.max(...values, 1);
  return (
    <div className="flex items-end gap-0.5" style={{ height }}>
      {values.map((value, index) => (
        <div
          key={index}
          className="flex-1 rounded-sm"
          style={{
            height: `${Math.max(8, (value / max) * 100)}%`,
            background: color,
            opacity: 0.35 + (value / max) * 0.65,
          }}
        />
      ))}
    </div>
  );
}
