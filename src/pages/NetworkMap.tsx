import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Fuel,
  Map as MapIcon,
  MapPin,
  Route as RouteIcon,
  Search,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import { useDebounced, useLocations, useRoutes, useStationSummary, useStations } from '../lib/hooks';
import { fmtKm, fmtNumber, titleCase } from '../lib/format';
import type { StationStatus } from '../lib/types';
import {
  Alert,
  Badge,
  Button,
  Card,
  EnergyBadge,
  ErrorState,
  Input,
  PageHeader,
  Select,
  SkeletonRows,
  StatCard,
  StatusBadge,
} from '../components/ui';
import { MapView } from '../components/MapView';

const STATUSES: StationStatus[] = ['existing', 'confirmed', 'proposed', 'simulated'];

export function NetworkMapPage() {
  const navigate = useNavigate();
  const [energyType, setEnergyType] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [selectedRouteId, setSelectedRouteId] = useState('rte_luanda_huambo');
  const debounced = useDebounced(search);

  const routesQuery = useRoutes();
  const stationsQuery = useStations();
  const locationsQuery = useLocations();
  const summaryQuery = useStationSummary();

  const stations = useMemo(() => {
    const term = debounced.trim().toLowerCase();
    return (stationsQuery.data ?? []).filter((station) => {
      if (energyType && station.energyType !== energyType) return false;
      if (status && station.status !== status) return false;
      if (term) {
        const haystack = `${station.name} ${station.province} ${station.status} ${station.energyType}`.toLowerCase();
        if (!haystack.includes(term)) return false;
      }
      return true;
    });
  }, [stationsQuery.data, energyType, status, debounced]);

  const routes = routesQuery.data ?? [];
  const selectedRoute = routes.find((route) => route.id === selectedRouteId) ?? routes[0];
  const summary = summaryQuery.data;
  const loading = routesQuery.isLoading || stationsQuery.isLoading || locationsQuery.isLoading;

  if (routesQuery.isError || stationsQuery.isError) {
    return (
      <div>
        <PageHeader title="Network Map" />
        <ErrorState
          message="The network geometry could not be loaded."
          onRetry={() => {
            void routesQuery.refetch();
            void stationsQuery.refetch();
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Operations"
        title="Network Map"
        description="Corridor geometry, energy stations and operating locations. Proposed and simulated hydrogen stations are planning assumptions, not operational infrastructure."
        actions={
          <>
            <Button variant="outline" icon={<MapPin className="h-4 w-4" />} onClick={() => navigate('/infrastructure')}>
              Infrastructure
            </Button>
            <Button icon={<Zap className="h-4 w-4" />} onClick={() => navigate('/simulator')}>
              Run route simulator
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Energy stations" value={fmtNumber(summary?.total)} hint={`${fmtNumber(summary?.provinces.length)} provinces`} icon={<Fuel className="h-4 w-4" />} tone="teal" />
        <StatCard label="Diesel stations" value={fmtNumber(summary?.dieselExisting)} hint="Existing retail / depot" icon={<Fuel className="h-4 w-4" />} tone="amber" />
        <StatCard label="H₂ proposed" value={fmtNumber(summary?.hydrogenProposed)} hint="Planning only — not operational" icon={<ShieldAlert className="h-4 w-4" />} tone="teal" />
        <StatCard label="H₂ simulated" value={fmtNumber(summary?.hydrogenSimulated)} hint="Modelled sites — not operational" icon={<MapIcon className="h-4 w-4" />} tone="slate" />
      </div>

      <div className="grid grid-cols-1 gap-4">
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-2 border-b border-app-border px-3 py-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-app-subtle" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search stations by name or province…"
                className="pl-9"
              />
            </div>
            <Select value={energyType} onChange={(event) => setEnergyType(event.target.value)} className="sm:w-[140px]">
              <option value="">All energy</option>
              <option value="diesel">Diesel</option>
              <option value="hydrogen">Hydrogen</option>
            </Select>
            <Select value={status} onChange={(event) => setStatus(event.target.value)} className="sm:w-[140px]">
              <option value="">All statuses</option>
              {STATUSES.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
            </Select>
            <Select value={selectedRouteId} onChange={(event) => setSelectedRouteId(event.target.value)} className="sm:w-[220px]">
              {routes.map((route) => <option key={route.id} value={route.id}>{route.name}</option>)}
            </Select>
          </div>
          {loading ? (
            <div className="p-5"><SkeletonRows rows={10} /></div>
          ) : (
            <MapView
              routes={routes}
              locations={locationsQuery.data ?? []}
              stations={stations}
              selectedRouteId={selectedRoute?.id}
              height={560}
              fitKey={`${selectedRoute?.id ?? 'all'}-${energyType}-${status}`}
            />
          )}
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-bold text-app-text">Corridors</h2>
              <p className="mt-0.5 text-[11px] text-app-muted">{routes.length} saved routes</p>
            </div>
            <RouteIcon className="h-4 w-4 text-app-subtle" />
          </div>
          <div className="mt-3 space-y-2">
            {routes.map((route) => (
              <button
                key={route.id}
                type="button"
                onClick={() => setSelectedRouteId(route.id)}
                className={`w-full rounded-xl border px-3 py-2 text-left transition ${
                  route.id === selectedRoute?.id
                    ? 'border-brand-teal/50 bg-brand-teal-50/60 dark:bg-brand-teal/10'
                    : 'border-app-border hover:bg-app-panel-2'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-app-text">{route.name}</p>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-app-subtle" />
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <Badge tone="neutral">{fmtKm(route.distanceKm)}</Badge>
                  <Badge tone={route.source === 'osrm' ? 'emerald' : 'amber'}>{titleCase(route.source)}</Badge>
                  <Badge tone="neutral">{route.tripCount ?? 0} trips</Badge>
                </div>
              </button>
            ))}
          </div>
        </Card>
      </div>



      <Alert tone="warning" title="Infrastructure status">
        Diesel stations are existing retail or depot facilities. No hydrogen station in this dataset is confirmed operational:
        all hydrogen sites are proposed or simulated planning assumptions. Station opportunities are screening candidates only.
      </Alert>
    </div>
  );
}
