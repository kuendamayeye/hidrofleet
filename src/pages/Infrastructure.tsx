import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import {
  CheckCircle2,
  Fuel,
  MapPin,
  Pencil,
  Plus,
  Route as RouteIcon,
  ShieldAlert,
  Trash2,
  Zap,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useLocations, useRoutes, useStationSummary, useStations } from '../lib/hooks';
import { useToast } from '../lib/toast';
import { canManageEnergy, fmtKg, fmtKm, fmtNumber, fmtPct, titleCase } from '../lib/format';
import type { EnergyStation, Feasibility, StationStatus } from '../lib/types';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  EnergyBadge,
  Field,
  Input,
  Modal,
  PageHeader,
  SectionHeading,
  Select,
  SkeletonRows,
  StatCard,
  StatusBadge,
  TableShell,
  Textarea,
} from '../components/ui';
import { MapView } from '../components/MapView';

const STATION_STATUSES: StationStatus[] = ['existing', 'confirmed', 'proposed', 'simulated'];

interface FeasibilityForm {
  routeId: string;
  tankKg: string;
  consumptionKg100km: string;
  startLevelPct: string;
  reservePct: string;
  rangeKm: string;
  includeProposed: boolean;
}

const FEASIBILITY_DEFAULT: FeasibilityForm = {
  routeId: 'rte_luanda_huambo',
  tankKg: '31.08', // Hyundai XCIENT Fuel Cell (7x350-bar tanks, nominal)
  consumptionKg100km: '8', // doc planning estimate (7.5–8.5 kg/100km real world)
  startLevelPct: '100',
  reservePct: '10',
  rangeKm: '389', // informational (31.08/8*100)
  includeProposed: true,
};

interface StationFormValues {
  name: string;
  energyType: 'diesel' | 'hydrogen';
  status: StationStatus;
  lat: number;
  lng: number;
  province: string;
  storageCapacity: number;
  dailyCapacity: number;
  priceAoaPerUnit: number;
  operatingHours: string;
  hydrogenPathway: 'green' | 'blue' | 'grey' | '';
  notes: string;
}

export function InfrastructurePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { success, error: toastError } = useToast();
  const stationsQuery = useStations();
  const summaryQuery = useStationSummary();
  const routesQuery = useRoutes();
  const locationsQuery = useLocations();
  const canEdit = canManageEnergy(user?.role);

  const [energyType, setEnergyType] = useState('');
  const [status, setStatus] = useState('');
  const [selectedRouteId, setSelectedRouteId] = useState('rte_luanda_huambo');
  const [form, setForm] = useState<FeasibilityForm>(FEASIBILITY_DEFAULT);
  const [feasibility, setFeasibility] = useState<Feasibility | null>(null);
  const [stationModal, setStationModal] = useState<EnergyStation | 'new' | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EnergyStation | null>(null);

  const stations = useMemo(
    () => (stationsQuery.data ?? []).filter((station) => {
      if (energyType && station.energyType !== energyType) return false;
      if (status && station.status !== status) return false;
      return true;
    }),
    [stationsQuery.data, energyType, status],
  );

  const routes = routesQuery.data ?? [];
  const route = routes.find((item) => item.id === form.routeId) ?? routes[0];

  const toNum = (v: string, fallback: number) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  };
  const feasibilityMutation = useMutation({
    mutationFn: (payload: FeasibilityForm) =>
      api.post<Feasibility>('/energy-stations/feasibility', {
        routeId: payload.routeId,
        tankKg: toNum(payload.tankKg, 31.08),
        consumptionKg100km: toNum(payload.consumptionKg100km, 8),
        startLevelPct: Math.min(100, Math.max(0, Number(payload.startLevelPct) || 0)),
        reservePct: Math.min(50, Math.max(0, Number(payload.reservePct) || 0)),
        rangeKm: toNum(payload.rangeKm, 389),
        includeProposed: payload.includeProposed,
      }),
    onSuccess: (data) => setFeasibility(data),
    onError: (error) => toastError('Feasibility check failed', error instanceof ApiError ? error.message : 'Try again.'),
  });

  useEffect(() => {
    feasibilityMutation.mutate(FEASIBILITY_DEFAULT);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = (key: keyof FeasibilityForm, value: string | boolean) =>
    setForm((current) => ({ ...current, [key]: value } as FeasibilityForm));

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/energy-stations/${id}`),
    onSuccess: () => {
      success('Station removed', 'The station was removed from the demo register.');
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['stations'] });
      void queryClient.invalidateQueries({ queryKey: ['station-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => toastError('Could not remove station', error instanceof ApiError ? error.message : 'Try again.'),
  });

  const summary = summaryQuery.data;
  const selectedRoute = routes.find((item) => item.id === selectedRouteId);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Hydrogen planning · infrastructure"
        title="Infrastructure"
        description="Energy-station register and corridor feasibility. No hydrogen station in this dataset is confirmed operational: proposed and simulated sites are planning assumptions."
        actions={
          canEdit ? (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setStationModal('new')}>Add station</Button>
          ) : (
            <Badge tone="neutral">Read-only role</Badge>
          )
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Stations" value={fmtNumber(summary?.total)} hint={`${summary?.provinces.length ?? 0} provinces`} icon={<Fuel className="h-4 w-4" />} tone="teal" />
        <StatCard label="Diesel existing" value={fmtNumber(summary?.dieselExisting)} hint="Retail or depot facilities" icon={<Fuel className="h-4 w-4" />} tone="amber" />
        <StatCard label="H₂ proposed" value={fmtNumber(summary?.hydrogenProposed)} hint="Planning assumptions" icon={<ShieldAlert className="h-4 w-4" />} tone="teal" />
        <StatCard label="H₂ simulated" value={fmtNumber(summary?.hydrogenSimulated)} hint="Modelled, not built" icon={<Zap className="h-4 w-4" />} tone="slate" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_390px]">
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-app-border px-3 py-2.5">
            <Select value={energyType} onChange={(event) => setEnergyType(event.target.value)} className="w-[150px]">
              <option value="">All energy</option>
              <option value="diesel">Diesel</option>
              <option value="hydrogen">Hydrogen</option>
            </Select>
            <Select value={status} onChange={(event) => setStatus(event.target.value)} className="w-[150px]">
              <option value="">All statuses</option>
              {STATION_STATUSES.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
            </Select>
            <Select value={selectedRouteId} onChange={(event) => setSelectedRouteId(event.target.value)} className="w-[230px]">
              {routes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </Select>
            <span className="ml-auto text-[10px] text-app-subtle">{stations.length} shown</span>
          </div>
          {stationsQuery.isLoading ? (
            <div className="p-5"><SkeletonRows rows={8} /></div>
          ) : (
            <MapView
              routes={routes}
              locations={locationsQuery.data ?? []}
              stations={stations}
              selectedRouteId={selectedRoute?.id}
              height={470}
              fitKey={`${selectedRoute?.id ?? 'all'}-${energyType}-${status}`}
            />
          )}
        </Card>

        <Card className="p-4">
          <SectionHeading title="Corridor feasibility" description="Assess hydrogen refuelling for a heavy truck." />
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <Field label="Route">
                <Select value={form.routeId} onChange={(event) => update('routeId', event.target.value)}>
                  {routes.map((item) => <option key={item.id} value={item.id}>{item.name} · {fmtKm(item.distanceKm)}</option>)}
                </Select>
              </Field>
            </div>
            <Field label="Tank (kg)" hint="Use the truck's real tank (XCIENT: 31.08 kg)"><Input type="number" min={0} step="0.01" value={form.tankKg} onFocus={(e) => e.target.select()} onChange={(e) => update('tankKg', e.target.value)} /></Field>
            <Field label="Consumption (kg/100 km)" hint="XCIENT planning: 8.0"><Input type="number" min={0} step="0.1" value={form.consumptionKg100km} onFocus={(e) => e.target.select()} onChange={(e) => update('consumptionKg100km', e.target.value)} /></Field>
            <Field label="Start level (%)"><Input type="number" min={0} max={100} step="1" value={form.startLevelPct} onFocus={(e) => e.target.select()} onChange={(e) => update('startLevelPct', e.target.value)} /></Field>
            <Field label="Reserve (%)"><Input type="number" min={0} max={50} step="1" value={form.reservePct} onFocus={(e) => e.target.select()} onChange={(e) => update('reservePct', e.target.value)} /></Field>
            <Field label="Nominal range (km)" hint="Info only; coverage uses tank/consumption"><Input type="number" min={0} step="1" value={form.rangeKm} onFocus={(e) => e.target.select()} onChange={(e) => update('rangeKm', e.target.value)} /></Field>
            <div className="flex items-end">
              <div className="w-full pb-1">
                <Checkbox label="Include planned" description="Proposed/simulated" checked={form.includeProposed} onChange={(e) => update('includeProposed', e.target.checked)} />
              </div>
            </div>
          </div>
          <Button className="mt-3 w-full" icon={<RouteIcon className="h-4 w-4" />} loading={feasibilityMutation.isPending} onClick={() => feasibilityMutation.mutate(form)}>
            Assess coverage
          </Button>

          {feasibility ? (
            <div className="mt-4 space-y-3">
              <div className="rounded-xl border border-app-border bg-app-panel-2 px-3 py-2.5">
                <p className="text-[10px] uppercase tracking-wide text-app-subtle">Usable range</p>
                <p className="text-lg font-bold text-app-text">{fmtKm(feasibility.inputs.usableRangeKm)}</p>
                <p className="text-[10px] text-app-muted">{fmtNumber(feasibility.inputs.tankKg)} kg tank · {fmtPct(feasibility.inputs.reservePct)} reserve</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge tone={feasibility.feasibleWithOperational ? 'emerald' : 'red'}>
                  {feasibility.feasibleWithOperational ? 'Operational feasible' : 'No operational coverage'}
                </Badge>
                <Badge tone={feasibility.feasibleWithPlanned ? 'teal' : 'amber'}>
                  {feasibility.feasibleWithPlanned ? 'Planned feasible' : 'Planned insufficient'}
                </Badge>
                <Badge tone="neutral">{feasibility.refuelsRequired} refuel(s)</Badge>
              </div>
              {feasibility.operationalGaps.length ? (
                <div>
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-app-subtle">Operational gaps</p>
                  {feasibility.operationalGaps.map((gap) => (
                    <p key={`${gap.fromKm}-${gap.toKm}`} className="rounded-lg border border-danger/25 bg-danger/5 px-2.5 py-1.5 text-[10.5px] text-app-muted">
                      {fmtKm(gap.fromKm)} → {fmtKm(gap.toKm)} · {fmtKm(gap.lengthKm)} gap
                    </p>
                  ))}
                </div>
              ) : null}
              {feasibility.plannedStops.length ? (
                <div>
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-app-subtle">Planned stops</p>
                  {feasibility.plannedStops.map((stop) => (
                    <div key={stop.stationId} className="mb-1 flex items-center justify-between rounded-lg border border-app-border px-2.5 py-1.5">
                      <span className="truncate text-[10.5px] font-medium text-app-text">{stop.name}</span>
                      <StatusBadge status={stop.status} />
                    </div>
                  ))}
                </div>
              ) : null}
              <p className="text-[10px] leading-relaxed text-app-subtle">{feasibility.disclaimer}</p>
            </div>
          ) : null}
        </Card>
      </div>

      <Card>
        <div className="flex items-center justify-between border-b border-app-border px-4 py-3">
          <div>
            <h2 className="font-display text-base font-bold text-app-text">Station register</h2>
            <p className="mt-0.5 text-xs text-app-muted">Synthetic infrastructure data for the demonstration network.</p>
          </div>
          <Badge tone="amber">Status matters</Badge>
        </div>
        {stationsQuery.isLoading ? (
          <div className="p-4"><SkeletonRows rows={8} /></div>
        ) : (
          <TableShell>
            <thead>
              <tr>
                <th>Station</th>
                <th>Energy</th>
                <th>Status</th>
                <th>Province</th>
                <th className="text-right">Storage</th>
                <th className="text-right">Daily capacity</th>
                <th className="text-right">Price</th>
                <th>Hours</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {stations.map((station) => (
                <tr key={station.id}>
                  <td className="max-w-[290px]">
                    <p className="truncate text-xs font-semibold text-app-text">{station.name}</p>
                    <p className="text-[10px] text-app-subtle">{station.lat.toFixed(4)}, {station.lng.toFixed(4)}</p>
                  </td>
                  <td><EnergyBadge source={station.energyType} /></td>
                  <td><StatusBadge status={station.status} /></td>
                  <td className="text-xs">{station.province}</td>
                  <td className="whitespace-nowrap text-right text-xs">{fmtNumber(station.storageCapacity)} {station.capacityUnit}</td>
                  <td className="whitespace-nowrap text-right text-xs">{fmtNumber(station.dailyCapacity)} {station.capacityUnit}/day</td>
                  <td className="whitespace-nowrap text-right text-xs">{fmtNumber(station.priceAoaPerUnit)} AOA/{station.capacityUnit}</td>
                  <td className="whitespace-nowrap text-xs">{station.operatingHours}</td>
                  <td>
                    {canEdit ? (
                      <div className="flex items-center gap-1">
                        <button type="button" aria-label="Edit station" className="rounded p-1 text-app-subtle hover:bg-app-panel-2 hover:text-app-text" onClick={() => setStationModal(station)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" aria-label="Delete station" className="rounded p-1 text-app-subtle hover:bg-danger/10 hover:text-danger" onClick={() => setDeleteTarget(station)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}
      </Card>

      <Alert tone="warning" title="Not operational infrastructure">
        Proposed and simulated hydrogen stations are planning placeholders. They do not represent built, permitted, supplied or operational facilities. Always verify station status before planning a real movement.
      </Alert>

      {stationModal ? (
        <StationModal
          open={Boolean(stationModal)}
          station={stationModal === 'new' ? null : stationModal}
          onClose={() => setStationModal(null)}
          onSaved={() => {
            setStationModal(null);
            void queryClient.invalidateQueries({ queryKey: ['stations'] });
            void queryClient.invalidateQueries({ queryKey: ['station-summary'] });
            void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
            void queryClient.invalidateQueries({ queryKey: ['feasibility'] });
          }}
        />
      ) : null}

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Remove station"
        description={deleteTarget?.name}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="danger" loading={deleteMutation.isPending} onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}>Remove</Button>
          </>
        }
      >
        <p className="text-sm text-app-muted">This removes the station from the synthetic register. Existing scenario results are not changed.</p>
      </Modal>
    </div>
  );
}

function StationModal({
  open,
  station,
  onClose,
  onSaved,
}: {
  open: boolean;
  station: EnergyStation | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { success, error: toastError } = useToast();
  const { register, handleSubmit, watch, setValue } = useForm<StationFormValues>({
    defaultValues: {
      name: station?.name ?? '',
      energyType: station?.energyType ?? 'hydrogen',
      status: station?.status ?? 'proposed',
      lat: station?.lat ?? -12.7761,
      lng: station?.lng ?? 15.7392,
      province: station?.province ?? 'Huambo',
      storageCapacity: station?.storageCapacity ?? 500,
      dailyCapacity: station?.dailyCapacity ?? 400,
      priceAoaPerUnit: station?.priceAoaPerUnit ?? 6500,
      operatingHours: station?.operatingHours ?? '06:00–20:00',
      hydrogenPathway: station?.hydrogenPathway ?? 'green',
      notes: station?.notes ?? '',
    },
  });

  const energyType = watch('energyType');
  const capacityUnit = energyType === 'hydrogen' ? 'kg' : 'L';
  const mutation = useMutation({
    mutationFn: (values: StationFormValues) => {
      const payload = {
        ...values,
        capacityUnit,
        hydrogenPathway: values.energyType === 'hydrogen' ? values.hydrogenPathway || undefined : undefined,
        notes: values.notes || undefined,
      };
      return station ? api.patch(`/energy-stations/${station.id}`, payload) : api.post('/energy-stations', payload);
    },
    onSuccess: () => {
      success(station ? 'Station updated' : 'Station added', 'The synthetic register has been updated.');
      onSaved();
    },
    onError: (error) => toastError('Could not save station', error instanceof ApiError ? error.message : 'Try again.'),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={station ? 'Edit station' : 'Add station'}
      description="Station records are synthetic planning data, not verified facilities."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button form="station-form" type="submit" loading={mutation.isPending}>{station ? 'Save changes' : 'Add station'}</Button>
        </>
      }
    >
      <form id="station-form" className="grid grid-cols-1 gap-3 sm:grid-cols-2" onSubmit={handleSubmit((values) => mutation.mutate(values))}>
        <div className="sm:col-span-2">
          <Field label="Station name" required><Input {...register('name', { required: true, minLength: 2 })} /></Field>
        </div>
        <Field label="Energy type" required>
          <Select
            {...register('energyType')}
            onChange={(event) => {
              const value = event.target.value as 'diesel' | 'hydrogen';
              setValue('energyType', value);
              setValue('priceAoaPerUnit', value === 'hydrogen' ? 6500 : 265);
            }}
          >
            <option value="hydrogen">Hydrogen</option>
            <option value="diesel">Diesel</option>
          </Select>
        </Field>
        <Field label="Status" required>
          <Select {...register('status')}>
            {STATION_STATUSES.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
          </Select>
        </Field>
        <Field label="Province" required><Input {...register('province', { required: true })} /></Field>
        <Field label="Operating hours" required><Input {...register('operatingHours', { required: true })} /></Field>
        <Field label="Latitude" required><Input type="number" step="0.0001" {...register('lat', { valueAsNumber: true })} /></Field>
        <Field label="Longitude" required><Input type="number" step="0.0001" {...register('lng', { valueAsNumber: true })} /></Field>
        <Field label={`Storage capacity (${capacityUnit})`} required><Input type="number" min={0} {...register('storageCapacity', { valueAsNumber: true })} /></Field>
        <Field label={`Daily capacity (${capacityUnit}/day)`} required><Input type="number" min={0} {...register('dailyCapacity', { valueAsNumber: true })} /></Field>
        <Field label={`Price (AOA/${capacityUnit})`} required><Input type="number" min={0} step={0.01} {...register('priceAoaPerUnit', { valueAsNumber: true })} /></Field>
        {energyType === 'hydrogen' ? (
          <Field label="Hydrogen pathway">
            <Select {...register('hydrogenPathway')}>
              <option value="green">Green</option>
              <option value="blue">Blue</option>
              <option value="grey">Grey</option>
            </Select>
          </Field>
        ) : <div />}
        <div className="sm:col-span-2">
          <Field label="Notes"><Textarea rows={2} {...register('notes')} /></Field>
        </div>
        <div className="sm:col-span-2">
          <Alert tone="info">Adding a proposed station does not make it operational. Labelling and status must reflect planning reality.</Alert>
        </div>
      </form>
    </Modal>
  );
}
