import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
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
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { useDebounced, useLocations, useRoutes, useStationSummary, useStations } from '../lib/hooks';
import { fmtKm, fmtNumber, titleCase, canManageFleet } from '../lib/format';
import type { Location, Route, StationStatus } from '../lib/types';
import {
  Alert,
  Badge,
  Button,
  Card,
  ErrorState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  SkeletonRows,
  StatCard,
  Textarea,
} from '../components/ui';
import { MapView } from '../components/MapView';

const STATUSES: StationStatus[] = ['existing', 'confirmed', 'proposed', 'simulated'];
const DEFAULT_ROUTE_ID = 'rte_luanda_huambo';

type NewLocationDraft = { name: string; province: string; type: Location['type']; lat: string; lng: string; description: string };
const EMPTY_LOC: NewLocationDraft = { name: '', province: '', type: 'custom', lat: '', lng: '', description: '' };

export function NetworkMapPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { success, error: toastError } = useToast();
  const qc = useQueryClient();
  const [energyType, setEnergyType] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [selectedRouteId, setSelectedRouteId] = useState(DEFAULT_ROUTE_ID);
  const [addRouteOpen, setAddRouteOpen] = useState(false);
  const [routeName, setRouteName] = useState('');
  const [originId, setOriginId] = useState('');
  const [destinationId, setDestinationId] = useState('');
  const [distanceKm, setDistanceKm] = useState('');
  const [durationHours, setDurationHours] = useState('');
  const [routeNotes, setRouteNotes] = useState('');
  const [createOrigin, setCreateOrigin] = useState(false);
  const [createDestination, setCreateDestination] = useState(false);
  const [originDraft, setOriginDraft] = useState<NewLocationDraft>({ ...EMPTY_LOC });
  const [destinationDraft, setDestinationDraft] = useState<NewLocationDraft>({ ...EMPTY_LOC });
  const debounced = useDebounced(search);

  const routesQuery = useRoutes();
  const stationsQuery = useStations();
  const locationsQuery = useLocations();
  const summaryQuery = useStationSummary();

  const locations = locationsQuery.data ?? [];
  const canManage = canManageFleet(user?.role) || user?.role === 'energy_analyst';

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
  const selectedRoute = routes.find((route) => route.id === selectedRouteId) ?? routes.find((r) => r.id === DEFAULT_ROUTE_ID) ?? routes[0];
  const summary = summaryQuery.data;
  const loading = routesQuery.isLoading || stationsQuery.isLoading || locationsQuery.isLoading;

  const ensureLocation = async (draft: NewLocationDraft): Promise<string> => {
    const lat = Number(draft.lat);
    const lng = Number(draft.lng);
    if (!draft.name.trim() || !draft.province.trim() || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw new Error('New location requires name, province, latitude and longitude.');
    }
    const created = await api.post<Location>('/locations', {
      name: draft.name.trim(),
      province: draft.province.trim(),
      type: draft.type,
      lat,
      lng,
      description: draft.description.trim() || 'Custom corridor location.',
    });
    return created.id;
  };

  const estimateMutation = useMutation({
    mutationFn: async () => {
      const o = createOrigin ? await ensureLocation(originDraft) : originId;
      const d = createDestination ? await ensureLocation(destinationDraft) : destinationId;
      if (!o || !d) throw new Error('Select origin and destination.');
      if (o === d) throw new Error('Origin and destination must differ.');
      const est = await api.post<{ distanceKm: number; durationHours: number; geometry: [number, number][]; source: string; notice?: string; originName?: string; destinationName?: string }>('/routes/estimate', {
        originId: o,
        destinationId: d,
      });
      return { ...est, originId: o, destinationId: d };
    },
    onSuccess: (est) => {
      setDistanceKm(String(est.distanceKm));
      setDurationHours(String(est.durationHours));
      if (createOrigin) { setOriginId(est.originId); setCreateOrigin(false); }
      if (createDestination) { setDestinationId(est.destinationId); setCreateDestination(false); }
      if (!routeName.trim() && est.originName && est.destinationName) setRouteName(`${est.originName} → ${est.destinationName}`);
      void qc.invalidateQueries({ queryKey: ['locations'] });
      success('Route estimated', est.notice || `Distance ${fmtKm(est.distanceKm)} (${titleCase(est.source)}).`);
    },
    onError: (e: unknown) => toastError('Estimate failed', e instanceof Error ? e.message : 'Could not estimate route.'),
  });

  const createRouteMutation = useMutation({
    mutationFn: async () => {
      const o = createOrigin ? await ensureLocation(originDraft) : originId;
      const d = createDestination ? await ensureLocation(destinationDraft) : destinationId;
      if (!o || !d) throw new Error('Select origin and destination.');
      if (o === d) throw new Error('Origin and destination must differ.');
      const dist = Number(distanceKm);
      if (!Number.isFinite(dist) || dist <= 0) throw new Error('Distance must be greater than zero.');
      const payload: Record<string, unknown> = {
        name: routeName.trim() || undefined,
        originId: o,
        destinationId: d,
        distanceKm: dist,
      };
      const dur = Number(durationHours);
      if (Number.isFinite(dur) && dur > 0) payload.durationHours = dur;
      if (routeNotes.trim()) payload.notes = routeNotes.trim();
      return api.post<Route>('/routes', payload);
    },
    onSuccess: (route) => {
      void qc.invalidateQueries({ queryKey: ['routes'] });
      void qc.invalidateQueries({ queryKey: ['locations'] });
      setSelectedRouteId(route.id);
      setAddRouteOpen(false);
      setRouteName(''); setOriginId(''); setDestinationId(''); setDistanceKm(''); setDurationHours(''); setRouteNotes('');
      setCreateOrigin(false); setCreateDestination(false); setOriginDraft({ ...EMPTY_LOC }); setDestinationDraft({ ...EMPTY_LOC });
      success('Corridor added', `${route.name} saved with ${fmtKm(route.distanceKm)}.`);
    },
    onError: (e: unknown) => toastError('Could not add corridor', e instanceof Error ? e.message : 'Check inputs and try again.'),
  });

  if (routesQuery.isError || stationsQuery.isError) {
    return (
      <div>
        <PageHeader title="Network Map" />
        <ErrorState
          message="The network geometry could not be loaded."
          onRetry={() => { void routesQuery.refetch(); void stationsQuery.refetch(); }}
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
            <Button variant="outline" icon={<MapPin className="h-4 w-4" />} onClick={() => navigate('/infrastructure')}>Infrastructure</Button>
            <Button icon={<Zap className="h-4 w-4" />} onClick={() => navigate('/simulator')}>Run route simulator</Button>
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setAddRouteOpen(true)} disabled={!canManage}>Add corridor</Button>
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
              <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search stations by name or province…" className="pl-9" />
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
          {loading ? <div className="p-5"><SkeletonRows rows={10} /></div> : (
            <MapView
              routes={routes}
              locations={locations}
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
              <p className="mt-0.5 text-[11px] text-app-muted">{routes.length} saved routes. Select one to highlight on the map.</p>
            </div>
            <RouteIcon className="h-4 w-4 text-app-subtle" />
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {routes.map((route) => (
              <button
                key={route.id}
                type="button"
                onClick={() => setSelectedRouteId(route.id)}
                className={`w-full rounded-xl border px-3 py-2 text-left transition ${route.id === selectedRoute?.id ? 'border-brand-teal/50 bg-brand-teal-50/60 dark:bg-brand-teal/10' : 'border-app-border hover:bg-app-panel-2'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-app-text">{route.name}</p>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-app-subtle" />
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <Badge tone="neutral">{fmtKm(route.distanceKm)}</Badge>
                  <Badge tone={route.source === 'osrm' ? 'emerald' : route.source === 'demo' ? 'teal' : 'amber'}>{titleCase(route.source)}</Badge>
                  <Badge tone="neutral">{route.tripCount ?? 0} trips</Badge>
                </div>
              </button>
            ))}
          </div>
        </Card>
      </div>

      <Alert tone="warning" title="Infrastructure status">
        Diesel stations are existing retail or depot facilities. No hydrogen station in this dataset is confirmed operational: all hydrogen sites are proposed or simulated planning assumptions. Station opportunities are screening candidates only.
      </Alert>

      <Modal
        open={addRouteOpen}
        onClose={() => setAddRouteOpen(false)}
        title="Add corridor"
        description="Create a real route record. Pick existing locations, or create a new custom location. Use Estimate to fetch OSRM road distance/geometry."
        size="xl"
        footer={
          <>
            <Button variant="ghost" onClick={() => setAddRouteOpen(false)}>Cancel</Button>
            <Button variant="outline" loading={estimateMutation.isPending} onClick={() => estimateMutation.mutate()} disabled={(!createOrigin && !originId) || (!createDestination && !destinationId)}>Estimate route (OSRM)</Button>
            <Button icon={<Plus className="h-4 w-4" />} loading={createRouteMutation.isPending} onClick={() => createRouteMutation.mutate()} disabled={(!createOrigin && !originId) || (!createDestination && !destinationId) || !distanceKm}>Save corridor</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Corridor name" hint="Optional — defaults to Origin → Destination">
            <Input value={routeName} onChange={(e) => setRouteName(e.target.value)} placeholder="e.g., Luanda → Lubango" />
          </Field>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-app-border p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-app-text">Origin</p>
                <label className="flex items-center gap-2 text-[11px] text-app-muted"><input type="checkbox" checked={createOrigin} onChange={(e) => setCreateOrigin(e.target.checked)} /> New location</label>
              </div>
              {!createOrigin ? (
                <Select value={originId} onChange={(e) => setOriginId(e.target.value)}>
                  <option value="">Select origin…</option>
                  {locations.map((l) => <option key={l.id} value={l.id}>{l.name} · {l.province}</option>)}
                </Select>
              ) : (
                <LocationDraftFields draft={originDraft} onChange={setOriginDraft} />
              )}
            </div>

            <div className="space-y-2 rounded-xl border border-app-border p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-app-text">Destination</p>
                <label className="flex items-center gap-2 text-[11px] text-app-muted"><input type="checkbox" checked={createDestination} onChange={(e) => setCreateDestination(e.target.checked)} /> New location</label>
              </div>
              {!createDestination ? (
                <Select value={destinationId} onChange={(e) => setDestinationId(e.target.value)}>
                  <option value="">Select destination…</option>
                  {locations.map((l) => <option key={l.id} value={l.id}>{l.name} · {l.province}</option>)}
                </Select>
              ) : (
                <LocationDraftFields draft={destinationDraft} onChange={setDestinationDraft} />
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Distance (km)" required hint="Use Estimate route to auto-fill from OSRM road geometry.">
              <Input type="number" min={0.1} step={0.1} value={distanceKm} onChange={(e) => setDistanceKm(e.target.value)} placeholder="e.g., 595.3" />
            </Field>
            <Field label="Duration (hours)" hint="Optional. Truck duration is simulated separately.">
              <Input type="number" min={0.1} step={0.1} value={durationHours} onChange={(e) => setDurationHours(e.target.value)} placeholder="e.g., 9.7" />
            </Field>
          </div>
          <Field label="Notes">
            <Textarea value={routeNotes} onChange={(e) => setRouteNotes(e.target.value)} rows={2} placeholder="Assumptions, source, corridor notes…" />
          </Field>
          <p className="text-[11px] text-app-muted">Estimate uses OSRM when available and falls back to a clearly labelled geodesic estimate. Saving stores a real route in the workspace for trips and simulations.</p>
        </div>
      </Modal>
    </div>
  );
}

function LocationDraftFields({ draft, onChange }: { draft: NewLocationDraft; onChange: (v: NewLocationDraft) => void }) {
  return (
    <div className="grid gap-2">
      <Input value={draft.name} onChange={(e) => onChange({ ...draft, name: e.target.value })} placeholder="Location name" />
      <div className="grid grid-cols-2 gap-2">
        <Input value={draft.province} onChange={(e) => onChange({ ...draft, province: e.target.value })} placeholder="Province" />
        <Select value={draft.type} onChange={(e) => onChange({ ...draft, type: e.target.value as Location['type'] })}>
          {(['city','depot','warehouse','port','industrial','custom'] as const).map((t) => <option key={t} value={t}>{titleCase(t)}</option>)}
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Input type="number" step="0.0001" value={draft.lat} onChange={(e) => onChange({ ...draft, lat: e.target.value })} placeholder="Latitude (e.g. -8.8390)" />
        <Input type="number" step="0.0001" value={draft.lng} onChange={(e) => onChange({ ...draft, lng: e.target.value })} placeholder="Longitude (e.g. 13.2894)" />
      </div>
      <Input value={draft.description} onChange={(e) => onChange({ ...draft, description: e.target.value })} placeholder="Description (optional)" />
    </div>
  );
}
