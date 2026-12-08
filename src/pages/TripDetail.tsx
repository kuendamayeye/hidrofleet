import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  CircleDollarSign,
  Fuel,
  Gauge,
  Leaf,
  MapPin,
  Package,
  Plus,
  Route as RouteIcon,
  Trash2,
  Truck,
  UserRound,
  Wallet,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useStations, useTripDetail } from '../lib/hooks';
import { useToast } from '../lib/toast';
import {
  canManageOperations,
  fmtAoa,
  fmtCo2,
  fmtDate,
  fmtDateTime,
  fmtHours,
  fmtKg,
  fmtKm,
  fmtNumber,
  fmtPct,
  titleCase,
} from '../lib/format';
import type { TripStatus } from '../lib/types';
import {
  Alert,
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  EnergyBadge,
  ErrorState,
  Field,
  Input,
  KeyValue,
  Modal,
  PageHeader,
  Select,
  SkeletonRows,
  StatCard,
  StatusBadge,
  TableShell,
  Textarea,
} from '../components/ui';

const NEXT_STATUS: Record<TripStatus, TripStatus[]> = {
  draft: ['scheduled', 'assigned', 'cancelled'],
  scheduled: ['assigned', 'in_transit', 'cancelled'],
  assigned: ['in_transit', 'scheduled', 'cancelled'],
  in_transit: ['delayed', 'completed', 'cancelled'],
  delayed: ['in_transit', 'completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

export function TripDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { success, error: toastError } = useToast();
  const detailQuery = useTripDetail(id);
  const stationsQuery = useStations();
  const [statusOpen, setStatusOpen] = useState(false);
  const [refuelOpen, setRefuelOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [note, setNote] = useState('');

  const canEdit = canManageOperations(user?.role);
  const canDelete = user?.role === 'administrator' || user?.role === 'operations_manager';

  const statusMutation = useMutation({
    mutationFn: (status: TripStatus) => api.patch(`/trips/${id}/status`, { status, note: note || undefined }),
    onSuccess: (_data, status) => {
      success('Trip status updated', `Trip is now ${titleCase(status).toLowerCase()}.`);
      setStatusOpen(false);
      setNote('');
      void queryClient.invalidateQueries({ queryKey: ['trip-detail', id] });
      void queryClient.invalidateQueries({ queryKey: ['trips'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['fleet'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (error) => toastError('Could not update status', error instanceof ApiError ? error.message : 'Try again.'),
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.delete(`/trips/${id}`),
    onSuccess: () => {
      success('Trip deleted', 'The trip has been removed from the demo dataset.');
      void queryClient.invalidateQueries({ queryKey: ['trips'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      navigate('/trips');
    },
    onError: (error) => toastError('Could not delete trip', error instanceof ApiError ? error.message : 'Try again.'),
  });

  if (detailQuery.isLoading) {
    return (
      <div>
        <PageHeader title="Trip" description="Loading trip record…" />
        <div className="card p-5"><SkeletonRows rows={9} /></div>
      </div>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div>
        <PageHeader title="Trip" />
        <ErrorState message="The trip could not be loaded." onRetry={() => void detailQuery.refetch()} />
      </div>
    );
  }

  const trip = detailQuery.data;
  const nextStatuses = NEXT_STATUS[trip.status] ?? [];
  const isHydrogen = (trip.vehicle?.energySource ?? trip.vehicleEnergy) === 'hydrogen';
  const returnMultiplier = trip.returnJourney ? 2 : 1;

  return (
    <div className="space-y-5">
      <div>
        <button type="button" onClick={() => navigate('/trips')} className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-app-muted hover:text-app-text">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to trips
        </button>
        <PageHeader
          eyebrow={`${trip.ref} · ${trip.cargoCategory}`}
          title={`${trip.originName} → ${trip.destinationName}`}
          description={`${trip.returnJourney ? 'Return journey' : 'One-way'} · ${fmtKm(trip.distanceKm)} per leg · planned departure ${fmtDateTime(trip.plannedDeparture)}`}
          actions={
            <>
              {canEdit && nextStatuses.length ? (
                <Button size="sm" icon={<CheckCircle2 className="h-3.5 w-3.5" />} onClick={() => setStatusOpen(true)}>
                  Update status
                </Button>
              ) : null}
              <Button size="sm" variant="outline" icon={<Fuel className="h-3.5 w-3.5" />} onClick={() => setRefuelOpen(true)}>
                Record refuel
              </Button>
              {canDelete && !['completed', 'cancelled'].includes(trip.status) ? (
                <Button size="sm" variant="danger" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setDeleteOpen(true)}>
                  Delete
                </Button>
              ) : null}
            </>
          }
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={trip.status} />
        <EnergyBadge source={trip.vehicle?.energySource ?? trip.vehicleEnergy ?? 'diesel'} />
        <Badge tone="neutral">{trip.cargoWeightT} t cargo</Badge>
        <Badge tone={trip.onTime ? 'emerald' : 'amber'}>{trip.onTime ? 'On time' : 'Late'}</Badge>
        {trip.emptyReturn ? <Badge tone="amber">Empty return</Badge> : null}
        {trip.returnJourney ? <Badge tone="teal">Return journey</Badge> : null}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Distance" value={fmtKm(trip.distanceKm)} hint={`${fmtKm(trip.distanceKm * returnMultiplier)} total`} icon={<MapPin className="h-4 w-4" />} tone="teal" />
        <StatCard
          label={isHydrogen ? 'Hydrogen consumed' : 'Diesel consumed'}
          value={isHydrogen ? fmtKg(trip.hydrogenKg) : `${fmtNumber(trip.dieselL)} L`}
          hint={isHydrogen ? 'Kilograms, never litres' : 'Litres'}
          icon={<Fuel className="h-4 w-4" />}
          tone="emerald"
        />
        <StatCard label="Operating cost" value={fmtAoa(trip.operatingCostAoa)} hint={`Energy ${fmtAoa(trip.energyCostAoa, true)}`} icon={<Wallet className="h-4 w-4" />} tone="amber" />
        <StatCard label="CO₂ tank-to-wheel" value={fmtCo2(trip.co2TtwKg, true)} hint={`${fmtCo2(trip.co2WtwKg, true)} WTW`} icon={<Leaf className="h-4 w-4" />} tone="teal" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="border-b border-app-border px-4 py-3">
            <h2 className="font-display text-base font-bold text-app-text">Trip economics</h2>
            <p className="mt-0.5 text-xs text-app-muted">Revenue, margin and energy efficiency</p>
          </div>
          <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
            <div className="rounded-xl bg-app-panel-2 px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wide text-app-subtle">Revenue</p>
              <p className="mt-0.5 text-sm font-bold text-app-text">{fmtAoa(trip.revenueAoa)}</p>
            </div>
            <div className="rounded-xl bg-app-panel-2 px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wide text-app-subtle">Margin</p>
              <p className={`mt-0.5 text-sm font-bold ${trip.performance.marginAoa >= 0 ? 'text-brand-emerald' : 'text-danger'}`}>{fmtAoa(trip.performance.marginAoa)}</p>
              <p className="text-[10px] text-app-subtle">{fmtPct(trip.performance.marginPct)}</p>
            </div>
            <div className="rounded-xl bg-app-panel-2 px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wide text-app-subtle">Cost / km</p>
              <p className="mt-0.5 text-sm font-bold text-app-text">{fmtAoa(trip.performance.operatingCostPerKm)}</p>
            </div>
            <div className="rounded-xl bg-app-panel-2 px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wide text-app-subtle">Cost / tonne</p>
              <p className="mt-0.5 text-sm font-bold text-app-text">{fmtAoa(trip.performance.costPerTonne)}</p>
            </div>
          </div>
          <div className="border-t border-app-border px-4 py-3">
            <dl className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-3">
              <KeyValue label="Energy cost / km" value={fmtAoa(trip.performance.energyCostPerKm)} />
              <KeyValue label="CO₂ / tonne" value={fmtKg(trip.performance.ttwPerTonne)} />
              <KeyValue label="Planned duration" value={fmtHours(trip.performance.plannedDurationHours)} />
              <KeyValue label="Actual duration" value={trip.performance.actualDurationHours ? fmtHours(trip.performance.actualDurationHours) : '—'} />
              <KeyValue label="Departure" value={trip.actualDeparture ? fmtDateTime(trip.actualDeparture) : fmtDateTime(trip.plannedDeparture)} />
              <KeyValue label="Arrival" value={trip.actualArrival ? fmtDateTime(trip.actualArrival) : fmtDateTime(trip.plannedArrival)} />
            </dl>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-4">
            <h2 className="font-display text-sm font-bold text-app-text">Assignment</h2>
            <div className="mt-3 space-y-2.5">
              <Link to={`/fleet/${trip.vehicleId}`} className="flex items-center gap-2.5 rounded-lg border border-app-border px-3 py-2 transition hover:bg-app-panel-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-app-panel-2 text-brand-teal"><Truck className="h-4 w-4" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-app-text">{trip.vehicleCode}</span>
                  <span className="block truncate text-[10px] text-app-subtle">{trip.vehicleName}</span>
                </span>
              </Link>
              <Link to={`/drivers/${trip.driverId}`} className="flex items-center gap-2.5 rounded-lg border border-app-border px-3 py-2 transition hover:bg-app-panel-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-app-panel-2 text-brand-teal"><UserRound className="h-4 w-4" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-app-text">{trip.driverName}</span>
                  <span className="block text-[10px] text-app-subtle">Assigned driver</span>
                </span>
              </Link>
              <div className="flex items-center gap-2.5 rounded-lg border border-app-border px-3 py-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-app-panel-2 text-brand-teal"><RouteIcon className="h-4 w-4" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-app-text">{trip.route?.name ?? 'Saved route'}</span>
                  <span className="block text-[10px] text-app-subtle">{trip.route ? `${fmtKm(trip.route.distanceKm)} · ${titleCase(trip.route.source)}` : 'No route geometry'}</span>
                </span>
              </div>
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="font-display text-sm font-bold text-app-text">Cargo</h2>
            <div className="mt-2.5 space-y-1.5 text-xs">
              <div className="flex items-center justify-between"><span className="text-app-muted">Category</span><span className="font-semibold text-app-text">{trip.cargoCategory}</span></div>
              <div className="flex items-center justify-between"><span className="text-app-muted">Weight</span><span className="font-semibold text-app-text">{trip.cargoWeightT} t</span></div>
              <div className="flex items-center justify-between"><span className="text-app-muted">Return leg</span><span className="font-semibold text-app-text">{trip.returnJourney ? 'Yes' : 'No'}</span></div>
              <div className="flex items-center justify-between"><span className="text-app-muted">Empty return</span><span className="font-semibold text-app-text">{trip.emptyReturn ? 'Yes' : 'No'}</span></div>
            </div>
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="flex items-center justify-between border-b border-app-border px-4 py-3">
            <div>
              <h2 className="font-display text-base font-bold text-app-text">Refuelling events</h2>
              <p className="mt-0.5 text-xs text-app-muted">Recorded fuel and hydrogen purchases</p>
            </div>
            <Button size="sm" variant="outline" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setRefuelOpen(true)}>Add</Button>
          </div>
          {trip.refuels.length ? (
            <TableShell>
              <thead>
                <tr><th>Energy</th><th className="text-right">Quantity</th><th className="text-right">Price / unit</th><th className="text-right">Total</th><th>Station</th><th>Date</th></tr>
              </thead>
              <tbody>
                {trip.refuels.map((refuel) => (
                  <tr key={refuel.id}>
                    <td><EnergyBadge source={refuel.energyType} /></td>
                    <td className="whitespace-nowrap text-right text-xs">{refuel.energyType === 'hydrogen' ? fmtKg(refuel.quantity) : `${fmtNumber(refuel.quantity)} L`}</td>
                    <td className="whitespace-nowrap text-right text-xs">{fmtAoa(refuel.pricePerUnit)} / {refuel.unit}</td>
                    <td className="whitespace-nowrap text-right text-xs font-semibold">{fmtAoa(refuel.quantity * refuel.pricePerUnit)}</td>
                    <td className="text-xs">{stationsQuery.data?.find((station) => station.id === refuel.stationId)?.name ?? (refuel.stationId ? refuel.stationId : '—')}</td>
                    <td className="whitespace-nowrap text-xs">{fmtDate(refuel.at)}</td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          ) : (
            <div className="p-4"><EmptyState compact title="No refuelling events" description="Record a diesel or hydrogen purchase for this trip." icon={<Fuel className="h-5 w-5" />} /></div>
          )}
        </Card>

        <Card className="p-4">
          <h2 className="font-display text-sm font-bold text-app-text">Energy & emissions</h2>
          <div className="mt-3 space-y-2.5 text-xs">
            <div className="flex items-center justify-between rounded-lg bg-app-panel-2 px-3 py-2"><span className="text-app-muted">Diesel</span><span className="font-semibold text-app-text">{fmtNumber(trip.dieselL)} L</span></div>
            <div className="flex items-center justify-between rounded-lg bg-app-panel-2 px-3 py-2"><span className="text-app-muted">Hydrogen</span><span className="font-semibold text-app-text">{fmtKg(trip.hydrogenKg)}</span></div>
            <div className="flex items-center justify-between rounded-lg bg-app-panel-2 px-3 py-2"><span className="text-app-muted">CO₂ TTW</span><span className="font-semibold text-app-text">{fmtCo2(trip.co2TtwKg)}</span></div>
            <div className="flex items-center justify-between rounded-lg bg-app-panel-2 px-3 py-2"><span className="text-app-muted">CO₂ WTW</span><span className="font-semibold text-app-text">{fmtCo2(trip.co2WtwKg)}</span></div>
          </div>
          <p className="mt-2 text-[9.5px] leading-relaxed text-app-subtle">
            TTW covers tailpipe combustion only. WTW includes upstream fuel production, and for hydrogen depends on the
            production pathway. Hydrogen figures are in kilograms.
          </p>
        </Card>
      </div>

      {trip.notes ? <Card className="p-4"><p className="text-[11px] leading-relaxed text-app-muted"><span className="font-semibold text-app-text">Notes. </span>{trip.notes}</p></Card> : null}

      <Alert tone={isHydrogen ? 'warning' : 'info'} title={isHydrogen ? 'Simulated hydrogen operation' : 'Synthetic operational record'}>
        {isHydrogen
          ? 'This trip uses a hydrogen fuel-cell vehicle. The demo dataset has no operational hydrogen refuelling station on the corridor; energy and cost values are planning estimates.'
          : 'This trip is synthetic demonstration data. Energy, cost and emissions are computed from the vehicle configuration and route distance.'}
      </Alert>

      <Modal
        open={statusOpen}
        onClose={() => setStatusOpen(false)}
        title="Update trip status"
        description={`Current status: ${titleCase(trip.status)}`}
        size="sm"
        footer={
          <>
            <Button variant="ghost" type="button" onClick={() => setStatusOpen(false)}>Cancel</Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-xs text-app-muted">Choose the next operational status. Allowed transitions follow the trip lifecycle.</p>
          <Field label="Note" hint="Optional status note">
            <Textarea rows={2} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Reason or handover note…" />
          </Field>
          <div className="flex flex-wrap gap-2">
            {nextStatuses.map((status) => (
              <Button
                key={status}
                size="sm"
                variant={status === 'cancelled' ? 'danger' : status === 'completed' ? 'emerald' : 'secondary'}
                loading={statusMutation.isPending && statusMutation.variables === status}
                onClick={() => statusMutation.mutate(status)}
              >
                {titleCase(status)}
              </Button>
            ))}
          </div>
        </div>
      </Modal>

      {refuelOpen ? (
        <RefuelModal
          open={refuelOpen}
          onClose={() => setRefuelOpen(false)}
          tripId={trip.id}
          defaultEnergy={isHydrogen ? 'hydrogen' : 'diesel'}
          stations={(stationsQuery.data ?? []).filter((station) => station.energyType === (isHydrogen ? 'hydrogen' : 'diesel'))}
          onSaved={() => {
            setRefuelOpen(false);
            void queryClient.invalidateQueries({ queryKey: ['trip-detail', id] });
            void queryClient.invalidateQueries({ queryKey: ['trips'] });
          }}
        />
      ) : null}

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete trip"
        description={`${trip.ref} · ${trip.originName} → ${trip.destinationName}`}
        size="sm"
        footer={
          <>
            <Button variant="ghost" type="button" onClick={() => setDeleteOpen(false)}>Cancel</Button>
            <Button variant="danger" loading={deleteMutation.isPending} onClick={() => deleteMutation.mutate()}>Delete trip</Button>
          </>
        }
      >
        <p className="text-sm text-app-muted">This permanently removes the trip from the demo dataset. Historical reporting will no longer include it.</p>
      </Modal>
    </div>
  );
}

function RefuelModal({
  open,
  onClose,
  tripId,
  defaultEnergy,
  stations,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  tripId: string;
  defaultEnergy: 'diesel' | 'hydrogen';
  stations: { id: string; name: string; priceAoaPerUnit: number; status: string }[];
  onSaved: () => void;
}) {
  const { success, error: toastError } = useToast();
  const [energyType, setEnergyType] = useState<'diesel' | 'hydrogen'>(defaultEnergy);
  const [quantity, setQuantity] = useState(defaultEnergy === 'hydrogen' ? '30' : '200');
  const [price, setPrice] = useState(defaultEnergy === 'hydrogen' ? '6500' : '265');
  const [stationId, setStationId] = useState('');
  const [at, setAt] = useState(new Date().toISOString().slice(0, 16));
  const [busy, setBusy] = useState(false);

  const stationPrice = (id: string) => stations.find((station) => station.id === id)?.priceAoaPerUnit;

  const submit = async () => {
    setBusy(true);
    try {
      await api.post(`/trips/${tripId}/refuels`, {
        energyType,
        quantity: Number(quantity),
        pricePerUnit: Number(price),
        stationId: stationId || undefined,
        at: new Date(at).toISOString(),
      });
      success('Refuel recorded', 'The trip energy record has been updated.');
      onSaved();
    } catch (error) {
      toastError('Could not record refuel', error instanceof ApiError ? error.message : 'Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record refuel"
      description="Hydrogen is recorded in kilograms, diesel in litres."
      size="sm"
      footer={
        <>
          <Button variant="ghost" type="button" onClick={onClose}>Cancel</Button>
          <Button loading={busy} onClick={() => void submit()}>Record refuel</Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Energy type">
          <Select
            value={energyType}
            onChange={(event) => {
              const next = event.target.value as 'diesel' | 'hydrogen';
              setEnergyType(next);
              setPrice(next === 'hydrogen' ? '6500' : '265');
              setQuantity(next === 'hydrogen' ? '30' : '200');
              setStationId('');
            }}
          >
            <option value="diesel">Diesel (L)</option>
            <option value="hydrogen">Hydrogen (kg)</option>
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={`Quantity (${energyType === 'hydrogen' ? 'kg' : 'L'})`}>
            <Input type="number" min={0.1} step={0.1} value={quantity} onChange={(event) => setQuantity(event.target.value)} />
          </Field>
          <Field label={`Price (AOA / ${energyType === 'hydrogen' ? 'kg' : 'L'})`}>
            <Input type="number" min={0} step={0.01} value={price} onChange={(event) => setPrice(event.target.value)} />
          </Field>
        </div>
        <Field label="Station" hint="Optional. Prices are synthetic planning values.">
          <Select
            value={stationId}
            onChange={(event) => {
              setStationId(event.target.value);
              const nextPrice = stationPrice(event.target.value);
              if (nextPrice) setPrice(String(nextPrice));
            }}
          >
            <option value="">Unspecified</option>
            {stations.map((station) => (
              <option key={station.id} value={station.id}>{station.name} · {titleCase(station.status)}</option>
            ))}
          </Select>
        </Field>
        <Field label="Date and time">
          <Input type="datetime-local" value={at} onChange={(event) => setAt(event.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}
