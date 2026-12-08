import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  Gauge,
  Mail,
  Pencil,
  Phone,
  Route as RouteIcon,
  Star,
  Truck,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useDriverDetail, useFleet } from '../lib/hooks';
import { useToast } from '../lib/toast';
import {
  canManageFleet,
  fmtAoa,
  fmtCo2,
  fmtDate,
  fmtKm,
  fmtNumber,
  fmtPct,
  fmtShortDate,
} from '../lib/format';
import type { Availability } from '../lib/types';
import {
  Alert,
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  Field,
  Input,
  KeyValue,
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
import { ChartCard, SeriesChart } from '../components/charts';

interface DriverEditForm {
  availability: Availability;
  vehicleId: string;
  licenseExpiry: string;
  phone: string;
  email: string;
  rating: number;
  notes: string;
}

export function DriverDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { success, error: toastError } = useToast();
  const detailQuery = useDriverDetail(id);
  const fleetQuery = useFleet();
  const [editOpen, setEditOpen] = useState(false);

  const canEdit = canManageFleet(user?.role);

  if (detailQuery.isLoading) {
    return (
      <div>
        <PageHeader title="Driver" description="Loading driver record…" />
        <div className="card p-5"><SkeletonRows rows={8} /></div>
      </div>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div>
        <PageHeader title="Driver" />
        <ErrorState message="The driver record could not be loaded." onRetry={() => void detailQuery.refetch()} />
      </div>
    );
  }

  const { driver, trips, performance } = detailQuery.data;
  const days = driver.daysToLicenseExpiry;
  const tripChart = [...trips]
    .filter((trip) => trip.status === 'completed')
    .sort((a, b) => new Date(a.plannedDeparture).getTime() - new Date(b.plannedDeparture).getTime())
    .slice(-12)
    .map((trip) => ({
      label: fmtShortDate(trip.plannedDeparture),
      distanceKm: trip.distanceKm,
      revenueAoa: trip.revenueAoa,
    }));

  return (
    <div className="space-y-5">
      <div>
        <button type="button" onClick={() => navigate('/drivers')} className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-app-muted hover:text-app-text">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to drivers
        </button>
        <PageHeader
          eyebrow={`${driver.employeeId} · ${driver.licenseCategory} licence`}
          title={driver.fullName}
          description={`${driver.vehicleCode ? `Assigned ${driver.vehicleCode}` : 'No vehicle assigned'} · joined ${fmtDate(driver.joinedAt)}`}
          actions={
            canEdit ? (
              <Button variant="outline" size="sm" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setEditOpen(true)}>
                Edit driver
              </Button>
            ) : (
              <Badge tone="neutral">Read-only role</Badge>
            )
          }
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={driver.availability} />
        <Badge tone={days === undefined ? 'neutral' : days < 0 ? 'red' : days <= 30 ? 'amber' : 'emerald'}>
          Licence {days === undefined ? '—' : days < 0 ? `expired ${Math.abs(days)} d ago` : `${days} d remaining`}
        </Badge>
        <Badge tone="neutral"><Star className="h-3 w-3 text-warning" /> {driver.rating.toFixed(1)}</Badge>
        {driver.vehiclePlate ? <Badge tone="neutral">{driver.vehiclePlate}</Badge> : null}
      </div>

      {days !== undefined && days < 0 ? (
        <Alert tone="danger" title="Driving licence expired">
          This licence expired on {fmtDate(driver.licenseExpiry)}. In a real operation the driver should be suspended
          from trip assignment until the licence is renewed.
        </Alert>
      ) : days !== undefined && days <= 30 ? (
        <Alert tone="warning" title="Licence renewal due">
          The licence expires on {fmtDate(driver.licenseExpiry)} — {days} day(s) remaining. Schedule renewal now.
        </Alert>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Completed trips" value={fmtNumber(performance.completedTrips)} hint={`${performance.totalTrips} assigned`} icon={<RouteIcon className="h-4 w-4" />} tone="teal" />
        <StatCard label="Distance driven" value={fmtKm(performance.distanceKm)} hint="Recorded trips" icon={<Gauge className="h-4 w-4" />} tone="emerald" />
        <StatCard label="On-time performance" value={fmtPct(performance.onTimePct)} hint="Completed trips" icon={<BadgeCheck className="h-4 w-4" />} tone="teal" />
        <StatCard label="Revenue carried" value={fmtAoa(performance.revenueAoa, true)} hint={`${fmtCo2(performance.co2TtwKg, true)} TTW`} icon={<Truck className="h-4 w-4" />} tone="amber" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <ChartCard title="Recent completed distance" subtitle="Last recorded completed trips · km" className="xl:col-span-2">
          {tripChart.length ? (
            <SeriesChart data={tripChart} xKey="label" height={260} series={[{ key: 'distanceKm', label: 'Distance (km)', kind: 'area', color: '#20A6A1' }]} valueFormatter={(value) => fmtKm(value)} />
          ) : (
            <EmptyState compact title="No completed trips" description="This driver has no completed trips yet." />
          )}
        </ChartCard>

        <Card className="p-5">
          <SectionHeading title="Driver profile" description="Contact and compliance details" />
          <dl className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
            <KeyValue label="Employee ID" value={driver.employeeId} />
            <KeyValue label="Availability" value={<StatusBadge status={driver.availability} />} />
            <KeyValue label="Licence number" value={driver.licenseNumber} />
            <KeyValue label="Licence category" value={driver.licenseCategory} />
            <KeyValue label="Licence expiry" value={fmtDate(driver.licenseExpiry)} />
            <KeyValue label="Rating" value={`${driver.rating.toFixed(1)} / 5`} />
            <KeyValue label="Phone" value={<span className="inline-flex items-center gap-1"><Phone className="h-3 w-3 text-app-subtle" />{driver.phone}</span>} />
            <KeyValue label="Email" value={<span className="inline-flex items-center gap-1 truncate"><Mail className="h-3 w-3 shrink-0 text-app-subtle" />{driver.email}</span>} />
            <KeyValue label="Vehicle" value={driver.vehicleCode ?? 'Unassigned'} />
            <KeyValue label="Joined" value={fmtDate(driver.joinedAt)} />
          </dl>
          <Divider className="my-4" />
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-app-panel-2 px-3 py-2">
              <p className="text-[10px] uppercase tracking-wide text-app-subtle">Total trips</p>
              <p className="text-lg font-bold text-app-text">{fmtNumber(driver.totalTrips)}</p>
            </div>
            <div className="rounded-lg bg-app-panel-2 px-3 py-2">
              <p className="text-[10px] uppercase tracking-wide text-app-subtle">Total distance</p>
              <p className="text-lg font-bold text-app-text">{fmtKm(driver.totalKm)}</p>
            </div>
          </div>
          {driver.notes ? <p className="mt-3 rounded-lg bg-app-panel-2 px-3 py-2 text-[11px] leading-relaxed text-app-muted">{driver.notes}</p> : null}
        </Card>
      </div>

      <Card>
        <div className="flex items-center justify-between border-b border-app-border px-4 py-3">
          <SectionHeading title="Trip history" description="Assignments for this driver" />
          <Link to="/trips" className="link flex items-center gap-0.5 text-xs">All trips <ArrowUpRight className="h-3.5 w-3.5" /></Link>
        </div>
        {trips.length ? (
          <TableShell>
            <thead>
              <tr>
                <th>Trip</th>
                <th>Lane</th>
                <th>Vehicle</th>
                <th>Cargo</th>
                <th className="text-right">Distance</th>
                <th>Status</th>
                <th>Departure</th>
              </tr>
            </thead>
            <tbody>
              {trips.map((trip) => (
                <tr key={trip.id}>
                  <td><Link to={`/trips/${trip.id}`} className="font-semibold text-brand-teal-600 hover:underline dark:text-brand-teal">{trip.ref}</Link></td>
                  <td className="max-w-[240px] truncate text-xs">{trip.originName} → {trip.destinationName}</td>
                  <td className="text-xs">{trip.vehicleCode}</td>
                  <td className="text-xs">{trip.cargoCategory}<span className="block text-[10px] text-app-subtle">{trip.cargoWeightT} t</span></td>
                  <td className="whitespace-nowrap text-right text-xs">{fmtKm(trip.distanceKm)}</td>
                  <td><StatusBadge status={trip.status} /></td>
                  <td className="whitespace-nowrap text-xs">{fmtDate(trip.plannedDeparture)}</td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        ) : (
          <div className="p-4"><EmptyState compact title="No trips" description="No assignments recorded for this driver." /></div>
        )}
      </Card>

      <Alert tone="info">
        Driver records, licence numbers, ratings and contact details are synthetic demonstration data. Compliance flags are
        derived from the seeded expiry dates.
      </Alert>

      {editOpen ? (
        <EditDriverModal
          open={editOpen}
          onClose={() => setEditOpen(false)}
          driver={driver}
          vehicles={(fleetQuery.data ?? []).filter((vehicle) => vehicle.status !== 'archived').map((vehicle) => ({ id: vehicle.id, label: `${vehicle.code} · ${vehicle.manufacturer} ${vehicle.model}` }))}
          onSaved={() => {
            setEditOpen(false);
            void queryClient.invalidateQueries({ queryKey: ['driver-detail', id] });
            void queryClient.invalidateQueries({ queryKey: ['drivers'] });
            void queryClient.invalidateQueries({ queryKey: ['fleet'] });
            void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
          }}
        />
      ) : null}
    </div>
  );
}

function EditDriverModal({
  open,
  onClose,
  driver,
  vehicles,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  driver: { id: string; availability: Availability; vehicleId?: string; licenseExpiry: string; phone: string; email: string; rating: number; notes?: string };
  vehicles: { id: string; label: string }[];
  onSaved: () => void;
}) {
  const { success, error: toastError } = useToast();
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<DriverEditForm>({
    defaultValues: {
      availability: driver.availability,
      vehicleId: driver.vehicleId ?? '',
      licenseExpiry: driver.licenseExpiry.slice(0, 10),
      phone: driver.phone,
      email: driver.email,
      rating: driver.rating,
      notes: driver.notes ?? '',
    },
  });

  const mutation = useMutation({
    mutationFn: (values: DriverEditForm) =>
      api.patch(`/drivers/${driver.id}`, {
        availability: values.availability,
        vehicleId: values.vehicleId || null,
        licenseExpiry: values.licenseExpiry,
        phone: values.phone,
        email: values.email,
        rating: Number(values.rating),
        notes: values.notes || undefined,
      }),
    onSuccess: () => {
      success('Driver updated', 'Roster changes saved.');
      onSaved();
    },
    onError: (error) => toastError('Could not update driver', error instanceof ApiError ? error.message : 'Try again.'),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit driver"
      description="Update availability, assignment and compliance details."
      footer={
        <>
          <Button variant="ghost" type="button" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="edit-driver-form" loading={isSubmitting || mutation.isPending}>Save changes</Button>
        </>
      }
    >
      <form id="edit-driver-form" className="grid grid-cols-1 gap-3 sm:grid-cols-2" onSubmit={handleSubmit((values) => mutation.mutate(values))}>
        <Field label="Availability">
          <Select {...register('availability')}>
            <option value="available">Available</option>
            <option value="on_trip">On trip</option>
            <option value="off_duty">Off duty</option>
          </Select>
        </Field>
        <Field label="Assigned vehicle">
          <Select {...register('vehicleId')}>
            <option value="">Unassigned</option>
            {vehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.label}</option>)}
          </Select>
        </Field>
        <Field label="Licence expiry">
          <Input type="date" {...register('licenseExpiry')} />
        </Field>
        <Field label="Rating">
          <Input type="number" min={1} max={5} step={0.1} {...register('rating', { valueAsNumber: true })} />
        </Field>
        <Field label="Phone">
          <Input {...register('phone')} />
        </Field>
        <Field label="Email">
          <Input type="email" {...register('email')} />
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
