import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  CircleDollarSign,
  Fuel,
  Gauge,
  Leaf,
  MapPin,
  RotateCcw,
  SlidersHorizontal,
  TrendingUp,
  Truck,
  Zap,
} from 'lucide-react';
import { useDetailedAnalytics, useFleet, useRegions } from '../lib/hooks';
import {
  fmtAoa,
  fmtAoaCompact,
  fmtCo2,
  fmtKg,
  fmtKm,
  fmtLitres,
  fmtNumber,
  fmtPct,
} from '../lib/format';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  EnergyBadge,
  ErrorState,
  Field,
  PageHeader,
  ProgressBar,
  SectionHeading,
  Select,
  SkeletonRows,
  StatCard,
  TableShell,
} from '../components/ui';
import { ChartCard, SeriesChart } from '../components/charts';

const PERIODS = [
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: '12m', label: 'Last 12 months' },
];

interface Filters {
  period: string;
  vehicleId: string;
  energyType: string;
  cargo: string;
  region: string;
}

const DEFAULT_FILTERS: Filters = {
  period: '30d',
  vehicleId: '',
  energyType: '',
  cargo: '',
  region: '',
};

export function AnalyticsPage() {
  const navigate = useNavigate();
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [applied, setApplied] = useState<Filters>(DEFAULT_FILTERS);

  const query = useDetailedAnalytics({
    period: applied.period,
    vehicleId: applied.vehicleId || undefined,
    energyType: applied.energyType || undefined,
    cargo: applied.cargo || undefined,
    region: applied.region || undefined,
  });
  const fleetQuery = useFleet();
  const regionsQuery = useRegions();

  const data = query.data;
  const update = (key: keyof Filters, value: string) =>
    setFilters((current) => ({ ...current, [key]: value }));

  const cargoOptions = data?.filters.cargoOptions ?? [];
  const regions = regionsQuery.data ?? [];

  const trend = data?.charts.monthlyTrend ?? [];
  const byVehicle = data?.charts.byVehicle ?? [];
  const byRoute = data?.charts.byRoute ?? [];
  const byCargo = data?.charts.byCargo ?? [];
  const byRegion = data?.charts.byRegion ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Operations · performance analysis"
        title="Analytics"
        description="Operational, energy, financial and environmental performance across the synthetic demonstration fleet. Filter the period and fleet dimensions to explore the corridor economics."
        actions={
          <>
            <Button variant="outline" icon={<TrendingUp className="h-4 w-4" />} onClick={() => navigate('/reports')}>
              Reports
            </Button>
            <Button icon={<MapPin className="h-4 w-4" />} onClick={() => navigate('/map')}>
              Network map
            </Button>
          </>
        }
      />

      <Card className="p-4">
        <div className="flex items-start justify-between gap-3">
          <SectionHeading title="Analysis filters" description="Apply filters to recalculate every panel." />
          <Badge tone="teal">{data?.range.label ?? 'Loading'}</Badge>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Field label="Period">
            <Select value={filters.period} onChange={(event) => update('period', event.target.value)}>
              {PERIODS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </Select>
          </Field>
          <Field label="Vehicle">
            <Select value={filters.vehicleId} onChange={(event) => update('vehicleId', event.target.value)}>
              <option value="">All vehicles</option>
              {(fleetQuery.data ?? []).map((vehicle) => (
                <option key={vehicle.id} value={vehicle.id}>
                  {vehicle.code} · {vehicle.model}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Energy type">
            <Select value={filters.energyType} onChange={(event) => update('energyType', event.target.value)}>
              <option value="">All energy</option>
              <option value="diesel">Diesel</option>
              <option value="hydrogen">Hydrogen</option>
              <option value="hybrid">Hybrid</option>
            </Select>
          </Field>
          <Field label="Cargo">
            <Select value={filters.cargo} onChange={(event) => update('cargo', event.target.value)}>
              <option value="">All cargo</option>
              {cargoOptions.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </Select>
          </Field>
          <Field label="Region">
            <Select value={filters.region} onChange={(event) => update('region', event.target.value)}>
              <option value="">All regions</option>
              {regions.map((region) => (
                <option key={region} value={region}>{region}</option>
              ))}
            </Select>
          </Field>
          <div className="flex items-end gap-2">
            <Button
              className="flex-1"
              icon={<SlidersHorizontal className="h-4 w-4" />}
              loading={query.isFetching}
              onClick={() => setApplied(filters)}
            >
              Apply
            </Button>
            <Button
              variant="outline"
              icon={<RotateCcw className="h-4 w-4" />}
              aria-label="Reset filters"
              onClick={() => {
                setFilters(DEFAULT_FILTERS);
                setApplied(DEFAULT_FILTERS);
              }}
            />
          </div>
        </div>
      </Card>

      {query.isLoading ? (
        <div className="card p-5"><SkeletonRows rows={10} /></div>
      ) : query.isError || !data ? (
        <ErrorState message="Analytics could not be loaded for the selected filters." onRetry={() => void query.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Trips completed" value={fmtNumber(data.operational.trips)} hint={`${fmtKm(data.operational.totalDistanceKm)} total`} icon={<Truck className="h-4 w-4" />} tone="teal" />
            <StatCard label="Tonne-km" value={fmtNumber(data.operational.tonneKm)} hint={`${fmtNumber(data.operational.cargoT, 1)} t cargo`} icon={<Activity className="h-4 w-4" />} tone="emerald" />
            <StatCard label="Revenue" value={fmtAoaCompact(data.financial.revenueAoa)} hint={`${fmtPct(data.financial.marginPct)} margin`} icon={<CircleDollarSign className="h-4 w-4" />} tone="amber" />
            <StatCard label="CO₂ avoided TTW" value={fmtCo2(data.environmental.avoidedTtwKg, true)} hint={`${fmtCo2(data.environmental.avoidedWtwKg, true)} WTW`} icon={<Leaf className="h-4 w-4" />} tone="teal" />
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <StatCard label="On-time" value={fmtPct(data.operational.onTimePct)} hint={`${fmtPct(data.operational.availabilityPct)} availability`} icon={<Gauge className="h-4 w-4" />} tone="emerald" />
            <StatCard label="Utilisation" value={fmtPct(data.operational.utilisationPct)} hint={`${fmtPct(data.operational.averageLoadFactorPct)} load factor`} icon={<Activity className="h-4 w-4" />} tone="teal" />
            <StatCard label="Diesel" value={fmtLitres(data.energy.dieselL)} hint={`${fmtNumber(data.energy.dieselEfficiencyL100km, 1)} L/100 km`} icon={<Fuel className="h-4 w-4" />} tone="amber" />
            <StatCard label="Hydrogen" value={fmtKg(data.energy.hydrogenKg, 1)} hint={`${fmtNumber(data.energy.hydrogenEfficiencyKg100km, 2)} kg/100 km`} icon={<Zap className="h-4 w-4" />} tone="emerald" />
            <StatCard label="Operating cost" value={fmtAoaCompact(data.financial.operatingCostAoa)} hint={`${fmtAoa(data.financial.costPerKm, true)}/km`} icon={<CircleDollarSign className="h-4 w-4" />} tone="teal" />
            <StatCard label="CO₂ TTW" value={fmtCo2(data.environmental.co2TtwKg, true)} hint={`${fmtNumber(data.environmental.intensityKgPerTonneKm, 4)} kg/t-km`} icon={<Leaf className="h-4 w-4" />} tone="slate" />
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <ChartCard title="Monthly energy and emissions" subtitle="Diesel litres, hydrogen kilograms and tank-to-wheel CO₂">
              <SeriesChart
                data={trend}
                xKey="label"
                height={260}
                series={[
                  { key: 'dieselL', label: 'Diesel (L)', kind: 'bar', color: '#D97706' },
                  { key: 'hydrogenKg', label: 'Hydrogen (kg)', kind: 'line', color: '#27AE83' },
                  { key: 'co2TtwKg', label: 'CO₂ TTW (kg)', kind: 'line', color: '#102A36', dashed: true },
                ]}
                valueFormatter={(value) => fmtNumber(value, 0)}
              />
            </ChartCard>

            <ChartCard title="Distance and cost by vehicle" subtitle="Completed-trip distance and operating cost">
              <SeriesChart
                data={byVehicle}
                xKey="code"
                height={260}
                series={[
                  { key: 'distanceKm', label: 'Distance (km)', kind: 'bar', color: '#20A6A1' },
                  { key: 'costAoa', label: 'Cost (AOA)', kind: 'line', color: '#D97706' },
                ]}
                valueFormatter={(value) => fmtNumber(value, 0)}
              />
            </ChartCard>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <ChartCard title="Cost by route" subtitle="Operating cost by corridor">
              <SeriesChart
                data={byRoute}
                xKey="name"
                height={230}
                series={[{ key: 'costAoa', label: 'Cost (AOA)', kind: 'bar', color: '#20A6A1' }]}
                valueFormatter={(value) => fmtAoa(value, true)}
                xTickFormatter={(value) => String(value).split('→')[0].trim()}
              />
            </ChartCard>
            <ChartCard title="Cargo volume" subtitle="Tonnes carried by category">
              <SeriesChart
                data={byCargo}
                xKey="name"
                height={230}
                series={[{ key: 'tonnes', label: 'Tonnes', kind: 'bar', color: '#27AE83' }]}
                valueFormatter={(value) => fmtNumber(value, 1)}
              />
            </ChartCard>
            <ChartCard title="Cost by region" subtitle="Provincial operating cost">
              <SeriesChart
                data={byRegion}
                xKey="name"
                height={230}
                series={[{ key: 'costAoa', label: 'Cost (AOA)', kind: 'bar', color: '#7C3AED' }]}
                valueFormatter={(value) => fmtAoa(value, true)}
              />
            </ChartCard>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_360px]">
            <Card>
              <div className="flex items-start justify-between border-b border-app-border px-4 py-3">
                <div>
                  <h2 className="font-display text-base font-bold text-app-text">Vehicle performance</h2>
                  <p className="mt-0.5 text-xs text-app-muted">Completed trips within the selected period</p>
                </div>
                <Badge tone="neutral">{byVehicle.length} vehicles</Badge>
              </div>
              <TableShell>
                <thead>
                  <tr>
                    <th>Vehicle</th>
                    <th>Energy</th>
                    <th className="text-right">Trips</th>
                    <th className="text-right">Distance</th>
                    <th className="text-right">Diesel</th>
                    <th className="text-right">Hydrogen</th>
                    <th className="text-right">CO₂ TTW</th>
                    <th className="text-right">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {byVehicle.map((row) => (
                    <tr key={row.id}>
                      <td className="max-w-[220px]">
                        <p className="truncate text-xs font-semibold text-app-text">{row.code}</p>
                        <p className="truncate text-[10px] text-app-subtle">{row.name}</p>
                      </td>
                      <td><EnergyBadge source={row.energySource} /></td>
                      <td className="text-right text-xs">{fmtNumber(row.trips)}</td>
                      <td className="text-right text-xs">{fmtKm(row.distanceKm)}</td>
                      <td className="text-right text-xs">{fmtLitres(row.dieselL, 1)}</td>
                      <td className="text-right text-xs">{fmtKg(row.hydrogenKg, 1)}</td>
                      <td className="text-right text-xs">{fmtCo2(row.co2TtwKg)}</td>
                      <td className="whitespace-nowrap text-right text-xs">{fmtAoa(row.costAoa)}</td>
                    </tr>
                  ))}
                </tbody>
              </TableShell>
              {byVehicle.length === 0 ? (
                <div className="p-4"><EmptyState compact title="No vehicle activity" description="No completed trips match the selected filters." /></div>
              ) : null}
            </Card>

            <div className="space-y-4">
              <Card className="p-4">
                <SectionHeading title="Financial snapshot" description="Selected period" />
                <div className="space-y-2">
                  <div className="flex items-center justify-between rounded-lg bg-app-panel-2 px-3 py-2">
                    <span className="text-[11px] text-app-muted">Energy cost</span>
                    <span className="text-[11px] font-semibold text-app-text">{fmtAoa(data.financial.energyCostAoa)}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-app-panel-2 px-3 py-2">
                    <span className="text-[11px] text-app-muted">Maintenance cost</span>
                    <span className="text-[11px] font-semibold text-app-text">{fmtAoa(data.financial.maintenanceCostAoa)}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-app-panel-2 px-3 py-2">
                    <span className="text-[11px] text-app-muted">Cost per tonne-km</span>
                    <span className="text-[11px] font-semibold text-app-text">{fmtAoa(data.financial.costPerTonneKm)}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-app-panel-2 px-3 py-2">
                    <span className="text-[11px] text-app-muted">Diesel / 100 km</span>
                    <span className="text-[11px] font-semibold text-app-text">{fmtAoa(data.financial.dieselCostPer100Km)}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-app-panel-2 px-3 py-2">
                    <span className="text-[11px] text-app-muted">Hydrogen / 100 km</span>
                    <span className="text-[11px] font-semibold text-app-text">{fmtAoa(data.financial.hydrogenCostPer100Km)}</span>
                  </div>
                </div>
              </Card>

              <Card className="p-4">
                <SectionHeading title="Operating quality" description="Utilisation and reliability" />
                <div className="space-y-3">
                  <div>
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="text-app-muted">On-time delivery</span>
                      <span className="font-semibold text-app-text">{fmtPct(data.operational.onTimePct)}</span>
                    </div>
                    <ProgressBar value={data.operational.onTimePct} tone="emerald" />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="text-app-muted">Fleet availability</span>
                      <span className="font-semibold text-app-text">{fmtPct(data.operational.availabilityPct)}</span>
                    </div>
                    <ProgressBar value={data.operational.availabilityPct} tone="teal" />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="text-app-muted">Average load factor</span>
                      <span className="font-semibold text-app-text">{fmtPct(data.operational.averageLoadFactorPct)}</span>
                    </div>
                    <ProgressBar value={data.operational.averageLoadFactorPct} tone="amber" />
                  </div>
                </div>
              </Card>
            </div>
          </div>

          <Alert tone="info" title="Data disclosure">
            All analytics are derived from the synthetic demonstration dataset. Hydrogen quantities are always reported in kilograms.
            {data.energy.hydrogenDemandNote ? <span className="mt-1 block text-app-subtle">{data.energy.hydrogenDemandNote}</span> : null}
            {data.environmental.note ? <span className="mt-1 block text-app-subtle">{data.environmental.note}</span> : null}
          </Alert>
        </>
      )}
    </div>
  );
}
