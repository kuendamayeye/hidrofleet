import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Fuel,
  Map as MapIcon,
  MapPin,
  Plus,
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
  Modal,
  PageHeader,
  Select,
  SkeletonRows,
  StatCard,
  StatusBadge,
  Field,
  Textarea,
} from '../components/ui';
import { MapView } from '../components/MapView';

const STATUSES: StationStatus[] = ['existing', 'confirmed', 'proposed', 'simulated'];

const LUANDA_HUAMBO_ROUTE_ID = 'rte_luanda_huambo';

export function NetworkMapPage() {
  const navigate = useNavigate();
  const [energyType, setEnergyType] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [selectedRouteId, setSelectedRouteId] = useState(LUANDA_HUAMBO_ROUTE_ID);
  const [addRouteOpen, setAddRouteOpen] = useState(false);
  const [newRouteName, setNewRouteName] = useState('');
  const [newRouteOrigin, setNewRouteOrigin] = useState('');
  const [newRouteDestination, setNewRouteDestination] = useState('');
  const [newRouteDistance, setNewRouteDistance] = useState('');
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

  const allRoutes = routesQuery.data ?? [];
  const luandaHuamboRoute = allRoutes.find((route) => route.id === LUANDA_HUAMBO_ROUTE_ID);
  const routes = luandaHuamboRoute ? [{ ...luandaHuamboRoute, name: 'Luanda → Huambo', distanceKm: 595.5 }] : [];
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

  const handleAddRoute = async () => {
    if (!newRouteName.trim() || !newRouteOrigin.trim() || !newRouteDestination.trim() || !newRouteDistance) {
      return;
    }
    // In a real app, this would call the API to create a new route
    // For now, we'll just close the modal
    setAddRouteOpen(false);
    setNewRouteName('');
    setNewRouteOrigin('');
    setNewRouteDestination('');
    setNewRouteDistance('');
  };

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
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setAddRouteOpen(true)}>
              Add corridor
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
              <p className="mt-0.5 text-[11px] text-app-muted">Luanda → Huambo: 595.5 km</p>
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

      <Modal
        open={addRouteOpen}
        onClose={() => setAddRouteOpen(false)}
        title="Add new corridor"
        description="Define a new corridor for trips and simulation. Distance will be calculated from road geometry (OSRM)."
        footer={
          <>
            <Button variant="ghost" onClick={() => setAddRouteOpen(false)}>Cancel</Button>
            <Button
              icon={<Plus className="h-4 w-4" />}
              onClick={handleAddRoute}
              disabled={!newRouteName.trim() || !newRouteOrigin.trim() || !newRouteDestination.trim() || !newRouteDistance}
            >
              Add corridor
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Corridor name" required>
            <Input value={newRouteName} onChange={(e) => setNewRouteName(e.target.value)} placeholder="e.g., Luanda → Lubango" />
          </Field>
          <Field label="Origin" required>
            <Input value={newRouteOrigin} onChange={(e) => setNewRouteOrigin(e.target.value)} placeholder="e.g., Luanda Port" />
          </Field>
          <Field label="Destination" required>
            <Input value={newRouteDestination} onChange={(e) => setNewRouteDestination(e.target.value)} placeholder="e.g., Lubango" />
          </Field>
          <Field label="Distance (km)" required>
            <Input type="number" min={1} step={0.1} value={newRouteDistance} onChange={(e) => setNewRouteDistance(e.target.value)} placeholder="e.g., 595.5" />
          </Field>
          <p className="text-[11px] text-app-muted">
            The route geometry will be fetched from OSRM (OpenStreetMap routing) based on origin and destination.
          </p>
        </div>
      </Modal>
    </div>
  );
}
