import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  ChevronRight,
  Clock,
  Fuel,
  Gauge,
  Leaf,
  MapPin,
  Route as RouteIcon,
  Truck,
  Wallet,
  Wrench,
  Zap,
} from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../lib/auth';
import { useDashboard } from '../lib/hooks';
import {
  fmtAoa,
  fmtAoaCompact,
  fmtCo2,
  fmtCompact,
  fmtDate,
  fmtDelta,
  fmtKm,
  fmtKg,
  fmtNumber,
  fmtPct,
  timeAgo,
  toneClasses,
} from '../lib/format';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, PageHeader, ProgressBar, SectionHeading, Select, SkeletonRows, StatCard, StatusBadge, TableShell } from '../components/ui';
import { ChartCard, DonutChart, SeriesChart } from '../components/charts';

const periodOptions = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
];

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function CommandCenterPage() {
  const { user, organization } = useAuth();
  const navigate = useNavigate();
  const [period, setPeriod] = useState('30d');
  const { data, isLoading, isError, error, refetch } = useDashboard(period);
  const firstName = user?.fullName?.split(' ')[0] ?? 'there';

  if (isLoading) {
    return (
      <div>
        <PageHeader title="Command Center" description="Loading operating picture…" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="card h-28 p-4">
              <div className="skeleton h-3 w-24" />
              <div className="skeleton mt-3 h-7 w-32" />
              <div className="skeleton mt-2 h-3 w-20" />
            </div>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="card h-80 p-5 lg:col-span-2"><SkeletonRows rows={6} /></div>
          <div className="card h-80 p-5"><SkeletonRows rows={5} /></div>
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div>
        <PageHeader title="Command Center" description="Fleet operating picture" />
        <ErrorState
          title="Could not load the command center"
          message={error instanceof Error ? error.message : 'The API did not respond.'}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const { fleet, kpis, series, fleetByProvince, topRoutes, recentTrips, alerts, upcomingMaintenance, stations, costPer100Km } = data;
  const energyMix = [
    { name: 'Diesel', value: fleet.diesel, color: '#D97706' },
    { name: 'Hydrogen', value: fleet.hydrogen, color: '#27AE83' },
    { name: 'Hybrid', value: fleet.hybrid, color: '#20A6A1' },
  ].filter((item) => item.value > 0);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`${organization?.name ?? 'Kwanza Logistics'}`}
        title={`${greeting()}, ${firstName}`}
        description="One operating picture for fleet, energy and the green hydrogen transition. All figures are synthetic demonstration data."
        actions={
          <>
            <Select value={period} onChange={(event) => setPeriod(event.target.value)} className="h-10 w-[158px]">
              {periodOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
            <Button variant="outline" icon={<Truck className="h-4 w-4" />} onClick={() => navigate('/fleet')}>
              Open fleet
            </Button>
            <Button icon={<Zap className="h-4 w-4" />} onClick={() => navigate('/simulator')}>
              Run simulation
            </Button>
          </>
        }
      />

      {/* Corridor banner */}
      <div className="relative overflow-hidden rounded-2xl bg-brand-navy p-4 text-white sm:p-5">
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{ background: 'radial-gradient(600px 220px at 88% 0%, rgba(32,166,161,.35), transparent 70%)' }}
        />
        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-brand-teal ring-1 ring-inset ring-white/10">
              <MapPin className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/45">
                Demonstration corridor
              </p>
              <p className="font-display text-base font-bold">Port of Luanda → Huambo Distribution</p>
              <p className="mt-0.5 text-[11px] text-white/55">
                604.8 km · OSRM road geometry · diesel baseline vs green hydrogen comparison
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="mr-2 hidden items-center gap-4 text-[11px] text-white/55 md:flex">
              <span><span className="font-semibold text-white">{fmtNumber(series.length)}</span> periods</span>
              <span><span className="font-semibold text-white">{fmtNumber(kpis.trips)}</span> trips</span>
            </div>
            <button
              type="button"
              onClick={() => navigate('/map')}
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/10"
            >
              View map
            </button>
            <button
              type="button"
              onClick={() => navigate('/simulator')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-teal px-3 py-2 text-xs font-bold text-brand-navy transition hover:bg-brand-teal/90"
            >
              Simulate corridor <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Completed trips"
          value={fmtNumber(kpis.trips)}
          delta={kpis.tripsDeltaPct}
          deltaLabel="vs previous period"
          icon={<RouteIcon className="h-4 w-4" />}
          tone="teal"
        />
        <StatCard
          label="Distance operated"
          value={fmtKm(kpis.distanceKm)}
          delta={kpis.distanceDeltaPct}
          deltaLabel="vs previous period"
          icon={<Gauge className="h-4 w-4" />}
          tone="emerald"
        />
        <StatCard
          label="Operating cost"
          value={fmtAoa(kpis.operatingCostAoa)}
          delta={kpis.operatingCostDeltaPct}
          deltaLabel="vs previous period"
          hint={`Revenue ${fmtAoaCompact(kpis.revenueAoa)}`}
          icon={<Wallet className="h-4 w-4" />}
          tone="amber"
        />
        <StatCard
          label="CO₂ tank-to-wheel"
          value={fmtCo2(kpis.co2TtwKg)}
          delta={kpis.co2DeltaPct}
          deltaLabel="vs previous period"
          hint={`${fmtCo2(kpis.avoidedTtwKg, true)} avoided`}
          icon={<Leaf className="h-4 w-4" />}
          tone="teal"
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Hydrogen consumed" value={fmtKg(kpis.hydrogenKg)} hint="Always in kg" icon={<Fuel className="h-4 w-4" />} tone="emerald" />
        <StatCard label="Diesel consumed" value={`${fmtCompact(kpis.dieselL)} L`} hint={fmtAoa(kpis.energyCostAoa, true)} icon={<Fuel className="h-4 w-4" />} tone="amber" />
        <StatCard label="On-time performance" value={fmtPct(kpis.onTimePct)} hint={`${fmtPct(kpis.emptyReturnPct)} empty returns`} icon={<Clock className="h-4 w-4" />} tone="teal" />
        <StatCard label="Fleet availability" value={fmtPct(fleet.availabilityPct)} hint={`${fleet.available} of ${fleet.total} available`} icon={<Activity className="h-4 w-4" />} tone="emerald" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <ChartCard
          title="Distance operated"
          subtitle="Completed trips per period · km"
          className="xl:col-span-2"
        >
          <SeriesChart data={series} xKey="label" height={264} series={[{ key: 'distanceKm', label: 'Distance (km)', kind: 'area', color: '#20A6A1' }]} yTickFormatter={(value) => fmtCompact(value)} valueFormatter={(value) => fmtKm(value)} />
        </ChartCard>
        <Card className="p-4 sm:p-5">
          <SectionHeading title="Fleet energy mix" description={`${fleet.total} active vehicles`} />
          <DonutChart data={energyMix} height={222} centerValue={String(fleet.total)} centerLabel="vehicles" />
          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            {[
              { label: 'Diesel', value: fleet.diesel, tone: 'amber' as const },
              { label: 'Hydrogen', value: fleet.hydrogen, tone: 'emerald' as const },
              { label: 'Hybrid', value: fleet.hybrid, tone: 'teal' as const },
            ].map((item) => (
              <div key={item.label} className="rounded-lg bg-app-panel-2 py-1.5">
                <p className="text-sm font-bold text-app-text">{item.value}</p>
                <p className="text-[9.5px] uppercase tracking-wide text-app-subtle">{item.label}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <ChartCard title="Diesel vs hydrogen energy" subtitle="Litres of diesel (bars) and kilograms of hydrogen (line)" className="xl:col-span-2">
          <SeriesChart
            data={series}
            xKey="label"
            height={240}
            series={[
              { key: 'dieselL', label: 'Diesel (L)', color: '#D97706' },
              { key: 'hydrogenKg', label: 'Hydrogen (kg)', color: '#27AE83', kind: 'line' },
            ]}
          />
        </ChartCard>

        <Card className="p-4 sm:p-5">
          <SectionHeading title="Hydrogen infrastructure" description="Register status on the demo corridor" />
          <div className="space-y-2.5">
            {[
              { label: 'Diesel stations (operational)', value: stations.dieselExisting, tone: 'amber' as const },
              { label: 'H₂ confirmed operational', value: stations.hydrogenConfirmed, tone: 'emerald' as const },
              { label: 'H₂ proposed (not operational)', value: stations.hydrogenProposed, tone: 'teal' as const },
              { label: 'H₂ simulated (planning)', value: stations.hydrogenSimulated, tone: 'slate' as const },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between rounded-lg border border-app-border px-3 py-2">
                <span className="text-xs text-app-muted">{item.label}</span>
                <span className={clsx('chip', toneClasses[item.tone])}>{item.value}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-lg bg-app-panel-2 px-3 py-2">
            <p className="text-[10px] text-app-subtle">Hydrogen daily capacity (planned + simulated)</p>
            <p className="text-sm font-bold text-app-text">{fmtKg(stations.hydrogenCapacityKg, 0)}/day</p>
          </div>
          <Alert tone="warning" className="mt-3">
            No operational hydrogen refuelling exists on this corridor in the demo dataset. Treat H₂ operations as simulation only.
          </Alert>
        </Card>
      </div>

      {/* Trip + alerts */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="flex items-center justify-between border-b border-app-border px-4 py-3">
            <SectionHeading title="Recent trips" description="Latest operational movements" />
            <Link to="/trips" className="link flex items-center gap-0.5 text-xs">
              All trips <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {recentTrips.length ? (
            <TableShell>
              <thead>
                <tr>
                  <th>Trip</th>
                  <th>Lane</th>
                  <th>Vehicle</th>
                  <th>Departure</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentTrips.map((trip) => (
                  <tr key={trip.id}>
                    <td>
                      <Link to={`/trips/${trip.id}`} className="font-semibold text-brand-teal-600 hover:underline dark:text-brand-teal">
                        {trip.ref}
                      </Link>
                    </td>
                    <td className="max-w-[220px] truncate text-xs">{trip.originName} → {trip.destinationName}</td>
                    <td className="text-xs">{trip.vehicleCode}</td>
                    <td className="whitespace-nowrap text-xs">{fmtDate(trip.plannedDeparture)}</td>
                    <td><StatusBadge status={trip.status} /></td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          ) : (
            <div className="p-4"><EmptyState compact title="No recent trips" /></div>
          )}
        </Card>

        <Card className="p-4">
          <SectionHeading title="Operational alerts" description={`${alerts.length} unread`} />
          <div className="space-y-2">
            {alerts.length ? (
              alerts.slice(0, 5).map((alert) => (
                <Link
                  key={alert.id}
                  to={alert.link ?? '/insights'}
                  className="flex items-start gap-2.5 rounded-lg border border-app-border px-3 py-2 transition hover:bg-app-panel-2"
                >
                  <span
                    className={clsx(
                      'mt-1 h-2 w-2 shrink-0 rounded-full',
                      alert.severity === 'critical' ? 'bg-danger' : alert.severity === 'warning' ? 'bg-warning' : alert.severity === 'success' ? 'bg-brand-emerald' : 'bg-brand-teal',
                    )}
                  />
                  <span className="min-w-0">
                    <span className="block text-[11.5px] font-semibold text-app-text">{alert.title}</span>
                    <span className="mt-0.5 block line-clamp-2 text-[10.5px] text-app-muted">{alert.message}</span>
                    <span className="mt-1 block text-[9.5px] uppercase tracking-wide text-app-subtle">{alert.category} · {timeAgo(alert.createdAt)}</span>
                  </span>
                </Link>
              ))
            ) : (
              <p className="py-4 text-center text-xs text-app-muted">No unread alerts.</p>
            )}
          </div>
          <div className="mt-3 border-t border-app-border pt-3">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold text-app-text">Upcoming maintenance</p>
            </div>
            {upcomingMaintenance.length ? (
              <div className="mt-1.5 space-y-1.5">
                {upcomingMaintenance.slice(0, 3).map((record) => (
                  <div key={record.id} className="flex items-center gap-2 rounded-lg bg-app-panel-2 px-2.5 py-1.5">
                    <Wrench className="h-3 w-3 shrink-0 text-warning" />
                    <span className="min-w-0 flex-1 truncate text-[10.5px] text-app-muted">
                      <span className="font-semibold text-app-text">{record.vehicleCode ?? 'Vehicle'}</span> · {record.description}
                    </span>
                    <span className="whitespace-nowrap text-[9.5px] text-app-subtle">{fmtDate(record.scheduledDate)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-[10.5px] text-app-subtle">Nothing scheduled in the next 21 days.</p>
            )}
          </div>
        </Card>
      </div>

      {/* Bottom row */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="border-b border-app-border px-4 py-3">
            <SectionHeading title="Top routes" description="By completed trips in the selected period" />
          </div>
          {topRoutes.length ? (
            <TableShell>
              <thead>
                <tr>
                  <th>Lane</th>
                  <th className="text-right">Trips</th>
                  <th className="text-right">Distance</th>
                  <th className="text-right">H₂</th>
                  <th className="text-right">CO₂ TTW</th>
                  <th className="text-right">Cost</th>
                </tr>
              </thead>
              <tbody>
                {topRoutes.map((route) => (
                  <tr key={route.name}>
                    <td className="max-w-[340px] truncate text-xs font-medium">{route.name}</td>
                    <td className="text-right text-xs">{route.trips}</td>
                    <td className="whitespace-nowrap text-right text-xs">{fmtKm(route.distanceKm)}</td>
                    <td className="whitespace-nowrap text-right text-xs">{fmtKg(route.hydrogenKg)}</td>
                    <td className="whitespace-nowrap text-right text-xs">{fmtCompact(route.co2TtwKg)} kg</td>
                    <td className="whitespace-nowrap text-right text-xs">{fmtAoaCompact(route.costAoa)}</td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          ) : (
            <div className="p-4"><EmptyState compact title="No completed routes in this period" description="Try a longer reporting period." /></div>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="p-4">
            <SectionHeading title="Fleet status" description="Availability and utilisation" />
            <div className="space-y-2.5">
              {[
                { label: 'On road', value: fleet.onRoad, total: fleet.total, tone: 'teal' as const },
                { label: 'Available', value: fleet.available, total: fleet.total, tone: 'emerald' as const },
                { label: 'Idle', value: fleet.idle, total: fleet.total, tone: 'teal' as const },
                { label: 'Maintenance', value: fleet.maintenance, total: fleet.total, tone: 'amber' as const },
              ].map((item) => (
                <div key={item.label}>
                  <div className="mb-1 flex items-center justify-between text-[11px]">
                    <span className="text-app-muted">{item.label}</span>
                    <span className="font-semibold text-app-text">{item.value}</span>
                  </div>
                  <ProgressBar value={(item.value / Math.max(item.total, 1)) * 100} tone={item.tone} />
                </div>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between rounded-lg bg-app-panel-2 px-3 py-2 text-[11px]">
              <span className="text-app-muted">Fleet utilisation</span>
              <span className="font-bold text-app-text">{fmtPct(fleet.utilisationPct)}</span>
            </div>
          </Card>

          <Card className="p-4">
            <SectionHeading title="Cost per 100 km" description="Representative 30 t heavy-duty" />
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-diesel/30 bg-dieselbg/60 px-3 py-2 dark:bg-diesel/10">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-diesel">Diesel</p>
                <p className="mt-0.5 text-sm font-bold text-app-text">{fmtAoa(costPer100Km.dieselAoa)}</p>
                <p className="text-[9.5px] text-app-subtle">{costPer100Km.dieselLitres} L @ {fmtAoa(costPer100Km.dieselPrice)}/L</p>
              </div>
              <div className="rounded-lg border border-hydrogen/30 bg-hydrogenbg/60 px-3 py-2 dark:bg-hydrogen/10">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-hydrogen">Hydrogen</p>
                <p className="mt-0.5 text-sm font-bold text-app-text">{fmtAoa(costPer100Km.hydrogenAoa)}</p>
                <p className="text-[9.5px] text-app-subtle">{costPer100Km.hydrogenKg} kg @ {fmtAoa(costPer100Km.hydrogenPrice)}/kg</p>
              </div>
            </div>
            <p className="mt-2 text-[9.5px] leading-relaxed text-app-subtle">{costPer100Km.note}</p>
          </Card>
        </div>
      </div>

      <Card className="p-4">
        <div className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <div className="text-[10.5px] leading-relaxed text-app-muted">
            <span className="font-semibold text-app-text">Data notes. </span>
            {data.notes.join(' ')} Avoided emissions compare actual tank-to-wheel CO₂ with a 34.7 L/100 km diesel reference.
            Trip delta indicators compare the selected period with the immediately preceding period.
          </div>
        </div>
      </Card>
    </div>
  );
}
