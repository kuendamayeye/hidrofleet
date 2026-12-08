import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Filter,
  MapPin,
  Plus,
  Route as RouteIcon,
  Search,
  Truck,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useDebounced, useMetaOptions, useTrips } from '../lib/hooks';
import { useToast } from '../lib/toast';
import {
  canManageOperations,
  fmtAoa,
  fmtAoaCompact,
  fmtDate,
  fmtKg,
  fmtKm,
  fmtNumber,
  titleCase,
} from '../lib/format';
import type { Trip, TripStatus } from '../lib/types';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  EnergyBadge,
  ErrorState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  SkeletonRows,
  StatCard,
  StatusBadge,
  TableShell,
  Textarea,
} from '../components/ui';

const STATUSES: TripStatus[] = ['draft', 'scheduled', 'assigned', 'in_transit', 'delayed', 'completed', 'cancelled'];

export function TripsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { success, error: toastError } = useToast();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const debouncedSearch = useDebounced(search);
  const optionsQuery = useMetaOptions();

  const tripsQuery = useTrips({
    status: status || undefined,
    vehicleId: vehicleId || undefined,
    search: debouncedSearch || undefined,
  });
  const canEdit = canManageOperations(user?.role);

  const trips = tripsQuery.data ?? [];
  const counts = {
    total: trips.length,
    active: trips.filter((trip) => ['in_transit', 'delayed', 'assigned'].includes(trip.status)).length,
    scheduled: trips.filter((trip) => trip.status === 'scheduled').length,
    completed: trips.filter((trip) => trip.status === 'completed').length,
    hydrogen: trips.filter((trip) => trip.hydrogenKg > 0).length,
  };

  const distance = trips.reduce((sum, trip) => sum + trip.distanceKm, 0);
  const hydrogen = trips.reduce((sum, trip) => sum + trip.hydrogenKg, 0);

  const sortedVehicles = useMemo(() => {
    const list = optionsQuery.data?.vehicles ?? [];
    return [...list].sort((a, b) => a.code.localeCompare(b.code));
  }, [optionsQuery.data]);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Fleet operations"
        title="Trips"
        description="Planned, active and completed movements. Synthetic demonstration data."
        actions={
          canEdit ? (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
              Create trip
            </Button>
          ) : (
            <Badge tone="neutral">Read-only role</Badge>
          )
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Trips shown" value={fmtNumber(counts.total)} hint={`${fmtKm(distance)} total`} icon={<RouteIcon className="h-4 w-4" />} tone="teal" />
        <StatCard label="Active" value={fmtNumber(counts.active)} hint="Assigned, in transit or delayed" icon={<Truck className="h-4 w-4" />} tone="emerald" />
        <StatCard label="Scheduled" value={fmtNumber(counts.scheduled)} hint="Upcoming departures" icon={<CalendarClock className="h-4 w-4" />} tone="teal" />
        <StatCard label="Hydrogen trips" value={fmtNumber(counts.hydrogen)} hint={`${fmtKg(hydrogen)} H₂`} icon={<CheckCircle2 className="h-4 w-4" />} tone="emerald" />
      </div>

      <Card className="p-3">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-app-subtle" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search reference, lane, cargo, driver or vehicle…"
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={status} onChange={(event) => setStatus(event.target.value)} className="w-[160px]">
              <option value="">All statuses</option>
              {STATUSES.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
            </Select>
            <Select value={vehicleId} onChange={(event) => setVehicleId(event.target.value)} className="w-[180px]">
              <option value="">All vehicles</option>
              {sortedVehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.code} · {vehicle.energySource}</option>)}
            </Select>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between border-b border-app-border px-4 py-3">
          <p className="text-xs font-semibold text-app-text">
            {trips.length} trip{trips.length === 1 ? '' : 's'}
            <span className="ml-1 font-normal text-app-subtle">shown</span>
          </p>
          <button type="button" onClick={() => { setSearch(''); setStatus(''); setVehicleId(''); }} className="link text-[11px]">
            Clear filters
          </button>
        </div>
        {tripsQuery.isLoading ? (
          <div className="p-4"><SkeletonRows rows={9} /></div>
        ) : tripsQuery.isError ? (
          <div className="p-4"><ErrorState message="Could not load trips." onRetry={() => void tripsQuery.refetch()} /></div>
        ) : trips.length === 0 ? (
          <div className="p-4"><EmptyState title="No trips match" description="Adjust the filters or create a trip." icon={<RouteIcon className="h-5 w-5" />} /></div>
        ) : (
          <TableShell>
            <thead>
              <tr>
                <th>Trip</th>
                <th>Lane</th>
                <th>Vehicle</th>
                <th>Driver</th>
                <th>Cargo</th>
                <th className="text-right">Distance</th>
                <th className="text-right">H₂</th>
                <th className="text-right">Cost</th>
                <th>Status</th>
                <th>Departure</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {trips.map((trip) => (
                <tr key={trip.id} className="cursor-pointer" onClick={() => navigate(`/trips/${trip.id}`)}>
                  <td>
                    <p className="text-xs font-bold text-app-text">{trip.ref}</p>
                    <p className="text-[10px] text-app-subtle">{trip.returnJourney ? 'Return journey' : 'One-way'}</p>
                  </td>
                  <td className="max-w-[220px] text-xs">
                    <span className="block truncate">{trip.originName} → {trip.destinationName}</span>
                  </td>
                  <td className="text-xs">
                    <span className="font-medium">{trip.vehicleCode}</span>
                    <span className="ml-1"><EnergyBadge source={trip.vehicleEnergy ?? 'diesel'} /></span>
                  </td>
                  <td className="max-w-[130px] truncate text-xs">{trip.driverName}</td>
                  <td className="text-xs">{trip.cargoCategory}<span className="block text-[10px] text-app-subtle">{trip.cargoWeightT} t</span></td>
                  <td className="whitespace-nowrap text-right text-xs">{fmtKm(trip.distanceKm)}</td>
                  <td className="whitespace-nowrap text-right text-xs">{trip.hydrogenKg ? fmtKg(trip.hydrogenKg) : '—'}</td>
                  <td className="whitespace-nowrap text-right text-xs">{fmtAoaCompact(trip.operatingCostAoa)}</td>
                  <td><StatusBadge status={trip.status} /></td>
                  <td className="whitespace-nowrap text-xs">{fmtDate(trip.plannedDeparture)}</td>
                  <td>
                    <Link to={`/trips/${trip.id}`} onClick={(event) => event.stopPropagation()} className="link inline-flex items-center gap-0.5 text-[11px]">
                      Open <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}
      </Card>

      <Alert tone="info">
        Trip energy is computed from the vehicle configuration and route distance using the same transparent model as the
        simulator. Hydrogen quantities are in kilograms. Completed and cancelled trips are read-only.
      </Alert>

      {createOpen ? (
        <CreateTripModal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          options={optionsQuery.data}
          onCreated={(trip) => {
            setCreateOpen(false);
            void queryClient.invalidateQueries({ queryKey: ['trips'] });
            void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
            void queryClient.invalidateQueries({ queryKey: ['fleet'] });
            navigate(`/trips/${trip.id}`);
          }}
        />
      ) : null}
    </div>
  );
}

interface TripFormValues {
  routeId: string;
  originId: string;
  destinationId: string;
  vehicleId: string;
  driverId: string;
  cargoCategory: string;
  cargoWeightT: number;
  plannedDeparture: string;
  returnJourney: boolean;
  revenueAoa: string;
  notes: string;
}

function CreateTripModal({
  open,
  onClose,
  options,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  options?: import('../lib/types').MetaOptions;
  onCreated: (trip: Trip) => void;
}) {
  const { success, error: toastError } = useToast();
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<TripFormValues>({
    defaultValues: {
      routeId: 'rte_luanda_huambo',
      originId: 'loc_01',
      destinationId: 'loc_12',
      vehicleId: 'veh_001',
      driverId: 'drv_01',
      cargoCategory: 'General cargo',
      cargoWeightT: 30,
      plannedDeparture: new Date(Date.now() + 24 * 3_600_000).toISOString().slice(0, 16),
      returnJourney: true,
      revenueAoa: '',
      notes: '',
    },
  });

  const routeId = watch('routeId');
  const route = options?.routes.find((item) => item.id === routeId);
  const vehicles = (options?.vehicles ?? []).filter((vehicle) => vehicle.status !== 'archived');
  const drivers = (options?.drivers ?? []).filter((driver) => driver.availability !== 'off_duty');
  const locations = options?.locations ?? [];
  const cargoCategories = options?.cargoCategories ?? ['General cargo'];

  const mutation = useMutation({
    mutationFn: (values: TripFormValues) =>
      api.post<Trip>('/trips', {
        routeId: values.routeId || undefined,
        originId: values.originId,
        destinationId: values.destinationId,
        vehicleId: values.vehicleId,
        driverId: values.driverId,
        cargoCategory: values.cargoCategory,
        cargoWeightT: Number(values.cargoWeightT),
        plannedDeparture: new Date(values.plannedDeparture).toISOString(),
        returnJourney: Boolean(values.returnJourney),
        revenueAoa: values.revenueAoa === '' ? undefined : Number(values.revenueAoa),
        notes: values.notes || undefined,
      }),
    onSuccess: (trip) => {
      success('Trip created', `${trip.ref} scheduled with computed energy and emissions.`);
      onCreated(trip);
    },
    onError: (error) => toastError('Could not create trip', error instanceof ApiError ? error.message : 'Try again.'),
  });

  const selectRoute = (value: string) => {
    setValue('routeId', value);
    const selected = options?.routes.find((item) => item.id === value);
    if (selected) {
      setValue('originId', selected.originId);
      setValue('destinationId', selected.destinationId);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create trip"
      description="Schedule a movement. Energy, cost and emissions are computed by the API on save."
      size="lg"
      footer={
        <>
          <Button variant="ghost" type="button" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="create-trip-form" loading={isSubmitting || mutation.isPending} icon={<Plus className="h-4 w-4" />}>
            Create trip
          </Button>
        </>
      }
    >
      <form id="create-trip-form" className="space-y-4" onSubmit={handleSubmit((values) => mutation.mutate(values))}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Saved route" hint="Selecting a route fills its origin, destination and distance.">
              <Select value={routeId} onChange={(event) => selectRoute(event.target.value)}>
                <option value="">Manual origin and destination</option>
                {(options?.routes ?? []).map((item) => (
                  <option key={item.id} value={item.id}>{item.name} · {fmtKm(item.distanceKm)}</option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Origin" required>
            <Select {...register('originId', { required: true })}>
              {locations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
            </Select>
          </Field>
          <Field label="Destination" required>
            <Select {...register('destinationId', { required: true })}>
              {locations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
            </Select>
          </Field>
          <Field label="Vehicle" required error={errors.vehicleId?.message}>
            <Select {...register('vehicleId', { required: 'Select a vehicle.' })}>
              {vehicles.map((vehicle) => (
                <option key={vehicle.id} value={vehicle.id}>{vehicle.code} · {vehicle.manufacturer} {vehicle.model} · {vehicle.energySource}</option>
              ))}
            </Select>
          </Field>
          <Field label="Driver" required error={errors.driverId?.message}>
            <Select {...register('driverId', { required: 'Select a driver.' })}>
              {drivers.map((driver) => (
                <option key={driver.id} value={driver.id}>{driver.fullName} · {titleCase(driver.availability)}</option>
              ))}
            </Select>
          </Field>
          <Field label="Cargo category" required>
            <Select {...register('cargoCategory', { required: true })}>
              {cargoCategories.map((category) => <option key={category} value={category}>{category}</option>)}
            </Select>
          </Field>
          <Field label="Cargo weight (t)" required error={errors.cargoWeightT?.message}>
            <Input type="number" min={0.1} step={0.1} {...register('cargoWeightT', { required: 'Weight is required.', valueAsNumber: true })} />
          </Field>
          <Field label="Planned departure" required error={errors.plannedDeparture?.message}>
            <Input type="datetime-local" {...register('plannedDeparture', { required: 'Departure is required.' })} />
          </Field>
          <Field label="Revenue (AOA)" hint="Optional. Leave blank to use the planning default.">
            <Input type="number" min={0} placeholder="Auto" {...register('revenueAoa')} />
          </Field>
          <div className="sm:col-span-2 rounded-xl border border-app-border bg-app-panel-2 px-3 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-app-muted"><MapPin className="mr-1 inline h-3 w-3" />Route distance</span>
              <span className="font-semibold text-app-text">{route ? fmtKm(route.distanceKm) : 'Resolved from the saved route'}</span>
            </div>
            <div className="mt-2"><Checkbox label="Return journey" description="Double the distance and apply the return-leg energy." {...register('returnJourney')} /></div>
          </div>
          <div className="sm:col-span-2">
            <Field label="Notes" hint="Optional">
              <Textarea rows={2} placeholder="Loading instructions or operating notes…" {...register('notes')} />
            </Field>
          </div>
        </div>
      </form>
    </Modal>
  );
}
