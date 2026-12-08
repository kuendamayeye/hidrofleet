import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  Fuel,
  Gauge,
  Leaf,
  MapPin,
  Pencil,
  RotateCcw,
  Sparkles,
  Truck,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useDrivers, useFleetDetail, useLocations } from '../lib/hooks';
import { useToast } from '../lib/toast';
import {
  canManageFleet,
  fmtAoa,
  fmtAoaCompact,
  fmtCo2,
  fmtDate,
  fmtHours,
  fmtKm,
  fmtKg,
  fmtNumber,
  fmtPct,
  fmtShortDate,
} from '../lib/format';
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
  ProgressBar,
  SectionHeading,
  Select,
  SkeletonRows,
  StatCard,
  StatusBadge,
  TableShell,
  Textarea,
} from '../components/ui';
import { ChartCard, SeriesChart } from '../components/charts';

interface EditForm {
  status: string;
  mileageKm: number;
  locationId: string;
  assignedDriverId: string;
  insuranceExpiry: string;
  notes: string;
}

export function FleetDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { success, error: toastError } = useToast();
  const detailQuery = useFleetDetail(id);
  const locationsQuery = useLocations();
  const driversQuery = useDrivers();
  const [editOpen, setEditOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);

  const canEdit = canManageFleet(user?.role);

  const archiveMutation = useMutation({
    mutationFn: (archived: boolean) =>
      archived ? api.post(`/fleet/${id}/restore`) : api.delete(`/fleet/${id}`),
    onSuccess: () => {
      success('Vehicle updated', 'Fleet register refreshed.');
      setArchiveOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['fleet-detail', id] });
      void queryClient.invalidateQueries({ queryKey: ['fleet'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => toastError('Action failed', error instanceof ApiError ? error.message : 'Try again.'),
  });

  if (detailQuery.isLoading) {
    return (
      <div>
        <PageHeader title="Vehicle" description="Loading vehicle record…" />
        <div className="card p-5"><SkeletonRows rows={8} /></div>
      </div>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div>
        <PageHeader title="Vehicle" />
        <ErrorState message="The vehicle could not be loaded." onRetry={() => void detailQuery.refetch()} />
      </div>
    );
  }

  const { vehicle, stats, recentTrips, maintenance, nextMaintenance, energyCurve } = detailQuery.data;
  const energyChart = energyCurve.map((point) => ({
    label: fmtShortDate(point.date),
    dieselL: point.dieselL,
    hydrogenKg: point.hydrogenKg,
    distanceKm: point.distanceKm,
  }));
  const insuranceDays = vehicle.insuranceExpiry
    ? Math.ceil((new Date(vehicle.insuranceExpiry).getTime() - Date.now()) / 86_400_000)
    : null;

  return (
    <div className="space-y-5">
      <div>
        <button type="button" onClick={() => navigate('/fleet')} className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-app-muted hover:text-app-text">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to fleet
        </button>
        <PageHeader
          eyebrow={`${vehicle.category} · ${vehicle.year}`}
          title={`${vehicle.code} · ${vehicle.manufacturer} ${vehicle.model}`}
          description={`Plate ${vehicle.plate} · ${vehicle.locationName ?? 'Unassigned location'}${vehicle.locationProvince ? `, ${vehicle.locationProvince}` : ''}`}
          actions={
            <>
              <Button variant="outline" size="sm" icon={<Sparkles className="h-3.5 w-3.5" />} onClick={() => navigate(`/simulator?vehicleId=${vehicle.id}`)}>
                Simulate
              </Button>
              {canEdit ? (
                <>
                  <Button variant="outline" size="sm" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setEditOpen(true)}>
                    Edit
                  </Button>
                  <Button variant={vehicle.status === 'archived' ? 'emerald' : 'danger'} size="sm" icon={vehicle.status === 'archived' ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />} onClick={() => setArchiveOpen(true)}>
                    {vehicle.status === 'archived' ? 'Restore' : 'Archive'}
                  </Button>
                </>
              ) : null}
            </>
          }
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={vehicle.status} />
        <EnergyBadge source={vehicle.energySource} />
        <Badge tone="neutral">{vehicle.plate}</Badge>
        <Badge tone="neutral">{vehicle.maxPayloadT} t payload</Badge>
        <Badge tone="neutral">{vehicle.gcwT} t GCW</Badge>
        {insuranceDays !== null && insuranceDays < 30 ? (
          <Badge tone={insuranceDays < 0 ? 'red' : 'amber'}>
            Insurance {insuranceDays < 0 ? 'expired' : `expires in ${insuranceDays} d`}
          </Badge>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Mileage" value={fmtKm(vehicle.mileageKm)} hint={`Utilisation ${fmtPct(stats.utilisationPct)}`} icon={<Gauge className="h-4 w-4" />} tone="teal" />
        <StatCard label="Completed trips" value={fmtNumber(stats.completedTrips)} hint={`${stats.totalTrips} total assigned`} icon={<Truck className="h-4 w-4" />} tone="emerald" />
        <StatCard label="Distance operated" value={fmtKm(stats.totalDistanceKm)} hint="Recorded trips" icon={<MapPin className="h-4 w-4" />} tone="teal" />
        <StatCard
          label={vehicle.energySource === 'hydrogen' ? 'Hydrogen consumed' : 'Diesel consumed'}
          value={vehicle.energySource === 'hydrogen' ? fmtKg(stats.hydrogenKg) : `${fmtNumber(stats.dieselL)} L`}
          hint={vehicle.energySource === 'hydrogen' ? `${stats.averageHydrogenPer100Km.toFixed(1)} kg/100 km` : `${stats.averageDieselPer100Km.toFixed(1)} L/100 km`}
          icon={<Fuel className="h-4 w-4" />}
          tone="amber"
        />
        <StatCard label="Operating cost" value={fmtAoa(stats.operatingCostAoa)} hint={`Energy ${fmtAoaCompact(stats.energyCostAoa)}`} icon={<Wallet className="h-4 w-4" />} tone="amber" />
        <StatCard label="CO₂ tank-to-wheel" value={fmtCo2(stats.co2TtwKg, true)} hint="From recorded trips" icon={<Leaf className="h-4 w-4" />} tone="teal" />
        <StatCard label="Maintenance cost" value={fmtAoa(stats.maintenanceCostAoa)} hint={`${fmtHours(stats.maintenanceDowntimeHours)} downtime`} icon={<Wrench className="h-4 w-4" />} tone="emerald" />
        <StatCard label="Next service" value={nextMaintenance ? fmtDate(nextMaintenance.scheduledDate) : 'Not scheduled'} hint={nextMaintenance?.description ?? 'No upcoming record'} icon={<CalendarDays className="h-4 w-4" />} tone="teal" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <ChartCard title="Energy consumption history" subtitle="Per recorded trip · litres versus kilograms" className="xl:col-span-2">
          {energyChart.length ? (
            <SeriesChart
              data={energyChart}
              xKey="label"
              height={260}
              series={[
                { key: 'dieselL', label: 'Diesel (L)', color: '#D97706' },
                { key: 'hydrogenKg', label: 'Hydrogen (kg)', color: '#27AE83' },
              ]}
            />
          ) : (
            <EmptyState compact title="No energy history" description="This vehicle has no recorded trips yet." />
          )}
        </ChartCard>

        <Card className="p-5">
          <SectionHeading title="Vehicle specification" description="Registered configuration" />
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            <KeyValue label="Energy" value={<EnergyBadge source={vehicle.energySource} />} />
            <KeyValue label="Status" value={<StatusBadge status={vehicle.status} />} />
            <KeyValue label="Payload" value={`${vehicle.maxPayloadT} t`} />
            <KeyValue label="GCW" value={`${vehicle.gcwT} t`} />
            <KeyValue label="Tank" value={`${fmtNumber(vehicle.tankCapacity)} ${vehicle.tankUnit}`} />
            <KeyValue label="Consumption" value={`${vehicle.avgConsumption} ${vehicle.tankUnit === 'kg' ? 'kg' : 'L'}/100 km`} />
            <KeyValue label="Location" value={vehicle.locationName ?? '—'} />
            <KeyValue label="Driver" value={vehicle.driverName ?? 'Unassigned'} />
            <KeyValue label="Acquired" value={fmtDate(vehicle.acquiredAt)} />
            <KeyValue label="Acquisition" value={fmtAoa(vehicle.acquisitionCostAoa, true)} />
            <KeyValue label="Insurance" value={vehicle.insuranceExpiry ? fmtDate(vehicle.insuranceExpiry) : '—'} />
            <KeyValue label="Mileage" value={fmtKm(vehicle.mileageKm)} />
          </dl>
          <Divider className="my-4" />
          <div>
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="text-app-muted">Fleet utilisation</span>
              <span className="font-semibold text-app-text">{fmtPct(stats.utilisationPct)}</span>
            </div>
            <ProgressBar value={stats.utilisationPct} tone="teal" />
          </div>
          {vehicle.notes ? <p className="mt-3 rounded-lg bg-app-panel-2 px-3 py-2 text-[11px] leading-relaxed text-app-muted">{vehicle.notes}</p> : null}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="flex items-center justify-between border-b border-app-border px-4 py-3">
            <SectionHeading title="Recent trips" description="Latest assignments for this vehicle" />
            <Link to="/trips" className="link flex items-center gap-0.5 text-xs">All trips <ArrowUpRight className="h-3.5 w-3.5" /></Link>
          </div>
          {recentTrips.length ? (
            <TableShell>
              <thead>
                <tr>
                  <th>Trip</th>
                  <th>Lane</th>
                  <th>Cargo</th>
                  <th className="text-right">Distance</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {recentTrips.map((trip) => (
                  <tr key={trip.id}>
                    <td><Link to={`/trips/${trip.id}`} className="font-semibold text-brand-teal-600 hover:underline dark:text-brand-teal">{trip.ref}</Link></td>
                    <td className="max-w-[200px] truncate text-xs">{trip.originName} → {trip.destinationName}</td>
                    <td className="text-xs">{trip.cargoCategory}</td>
                    <td className="whitespace-nowrap text-right text-xs">{fmtKm(trip.distanceKm)}</td>
                    <td><StatusBadge status={trip.status} /></td>
                    <td className="whitespace-nowrap text-xs">{fmtDate(trip.plannedDeparture)}</td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          ) : (
            <div className="p-4"><EmptyState compact title="No trips recorded" /></div>
          )}
        </Card>

        <Card>
          <div className="border-b border-app-border px-4 py-3">
            <SectionHeading title="Maintenance" description="Service history and schedule" />
          </div>
          <div className="p-4">
            {maintenance.length ? (
              <div className="space-y-2">
                {maintenance.map((record) => (
                  <div key={record.id} className="rounded-lg border border-app-border px-3 py-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[11.5px] font-semibold text-app-text">{record.description}</p>
                      <StatusBadge status={record.status} />
                    </div>
                    <p className="mt-1 text-[10px] text-app-subtle">
                      {record.provider} · {fmtDate(record.completedDate ?? record.scheduledDate)} · {fmtAoa(record.costAoa, true)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState compact title="No maintenance records" icon={<Wrench className="h-5 w-5" />} />
            )}
            <Link to="/maintenance" className="link mt-3 inline-flex items-center gap-0.5 text-[11px]">
              Maintenance overview <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
        </Card>
      </div>

      {vehicle.energySource === 'hydrogen' ? (
        <Alert tone="warning" title="Hydrogen operating caveat">
          This vehicle is configured as a hydrogen fuel-cell truck. The demo dataset contains no operational hydrogen
          refuelling station on the Luanda–Huambo corridor. Energy figures are simulated planning values; hydrogen is
          measured in kilograms.
        </Alert>
      ) : null}

      {editOpen ? (
        <EditVehicleModal
          open={editOpen}
          onClose={() => setEditOpen(false)}
          vehicle={vehicle}
          locations={locationsQuery.data ?? []}
          drivers={driversQuery.data ?? []}
          onSaved={() => {
            setEditOpen(false);
            void queryClient.invalidateQueries({ queryKey: ['fleet-detail', id] });
            void queryClient.invalidateQueries({ queryKey: ['fleet'] });
            void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
          }}
        />
      ) : null}

      <Modal
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        title={vehicle.status === 'archived' ? 'Restore vehicle' : 'Archive vehicle'}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setArchiveOpen(false)}>Cancel</Button>
            <Button
              variant={vehicle.status === 'archived' ? 'emerald' : 'danger'}
              loading={archiveMutation.isPending}
              onClick={() => archiveMutation.mutate(vehicle.status === 'archived')}
            >
              {vehicle.status === 'archived' ? 'Restore' : 'Archive'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-app-muted">
          {vehicle.status === 'archived'
            ? 'Restoring returns this vehicle to active fleet reporting.'
            : 'Archiving removes this vehicle from active reporting. Historical trips and maintenance remain available.'}
        </p>
      </Modal>
    </div>
  );
}

function EditVehicleModal({
  open,
  onClose,
  vehicle,
  locations,
  drivers,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  vehicle: { id: string; status: string; mileageKm: number; locationId: string; assignedDriverId?: string; insuranceExpiry?: string; notes?: string };
  locations: { id: string; name: string; province: string }[];
  drivers: { id: string; fullName: string }[];
  onSaved: () => void;
}) {
  const { success, error: toastError } = useToast();
  const { register, handleSubmit, formState: { isSubmitting } } = useForm<EditForm>({
    defaultValues: {
      status: vehicle.status,
      mileageKm: vehicle.mileageKm,
      locationId: vehicle.locationId,
      assignedDriverId: vehicle.assignedDriverId ?? '',
      insuranceExpiry: vehicle.insuranceExpiry ? vehicle.insuranceExpiry.slice(0, 10) : '',
      notes: vehicle.notes ?? '',
    },
  });

  const mutation = useMutation({
    mutationFn: (values: EditForm) =>
      api.patch(`/fleet/${vehicle.id}`, {
        status: values.status,
        mileageKm: Number(values.mileageKm),
        locationId: values.locationId,
        assignedDriverId: values.assignedDriverId || null,
        insuranceExpiry: values.insuranceExpiry || undefined,
        notes: values.notes || undefined,
      }),
    onSuccess: () => {
      success('Vehicle updated', 'Changes saved to the fleet register.');
      onSaved();
    },
    onError: (error) => toastError('Could not update vehicle', error instanceof ApiError ? error.message : 'Try again.'),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit vehicle"
      description="Update operating status and assignment details."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} type="button">Cancel</Button>
          <Button type="submit" form="edit-vehicle-form" loading={isSubmitting || mutation.isPending}>Save changes</Button>
        </>
      }
    >
      <form id="edit-vehicle-form" className="grid grid-cols-1 gap-3 sm:grid-cols-2" onSubmit={handleSubmit((values) => mutation.mutate(values))}>
        <Field label="Status">
          <Select {...register('status')}>
            {['active', 'idle', 'in_transit', 'maintenance', 'archived'].map((value) => (
              <option key={value} value={value}>{value.replace('_', ' ')}</option>
            ))}
          </Select>
        </Field>
        <Field label="Mileage (km)">
          <Input type="number" {...register('mileageKm', { valueAsNumber: true })} />
        </Field>
        <Field label="Location">
          <Select {...register('locationId')}>
            {locations.map((location) => (
              <option key={location.id} value={location.id}>{location.name} · {location.province}</option>
            ))}
          </Select>
        </Field>
        <Field label="Assigned driver">
          <Select {...register('assignedDriverId')}>
            <option value="">Unassigned</option>
            {drivers.map((driver) => (
              <option key={driver.id} value={driver.id}>{driver.fullName}</option>
            ))}
          </Select>
        </Field>
        <Field label="Insurance expiry">
          <Input type="date" {...register('insuranceExpiry')} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Notes">
            <Textarea rows={2} {...register('notes')} />
          </Field>
        </div>
      </form>
    </Modal>
  );
}
