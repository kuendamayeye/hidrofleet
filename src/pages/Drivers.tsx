import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BadgeCheck,
  CalendarClock,
  Plus,
  Search,
  Star,
  UserRound,
  Users,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useDebounced, useDrivers, useFleet } from '../lib/hooks';
import { useToast } from '../lib/toast';
import {
  canManageFleet,
  fmtDate,
  fmtKm,
  fmtNumber,
  titleCase,
} from '../lib/format';
import type { Availability } from '../lib/types';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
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

interface DriverFormValues {
  employeeId: string;
  fullName: string;
  licenseNumber: string;
  licenseCategory: string;
  licenseExpiry: string;
  phone: string;
  email: string;
  vehicleId: string;
  availability: Availability;
  rating: number;
  notes: string;
}

function licenseTone(days?: number | null): 'red' | 'amber' | 'emerald' | 'neutral' {
  if (days === undefined || days === null) return 'neutral';
  if (days < 0) return 'red';
  if (days <= 30) return 'amber';
  return 'emerald';
}

export function DriversPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { success, error: toastError } = useToast();
  const [search, setSearch] = useState('');
  const [availability, setAvailability] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const debouncedSearch = useDebounced(search);

  const driversQuery = useDrivers({ availability: availability || undefined });
  const fleetQuery = useFleet();
  const canEdit = canManageFleet(user?.role);

  const drivers = useMemo(() => {
    const list = driversQuery.data ?? [];
    const term = debouncedSearch.trim().toLowerCase();
    if (!term) return list;
    return list.filter((driver) =>
      `${driver.fullName} ${driver.employeeId} ${driver.licenseNumber} ${driver.phone} ${driver.email} ${driver.vehicleCode ?? ''}`
        .toLowerCase()
        .includes(term),
    );
  }, [driversQuery.data, debouncedSearch]);

  const all = driversQuery.data ?? [];
  const counts = {
    total: all.length,
    available: all.filter((driver) => driver.availability === 'available').length,
    onTrip: all.filter((driver) => driver.availability === 'on_trip').length,
    expiring: all.filter((driver) => (driver.daysToLicenseExpiry ?? 99) <= 30).length,
  };

  const removeMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/drivers/${id}`),
    onSuccess: () => {
      success('Driver removed', 'The driver is no longer in the active register.');
      void queryClient.invalidateQueries({ queryKey: ['drivers'] });
      void queryClient.invalidateQueries({ queryKey: ['meta-options'] });
    },
    onError: (error) => toastError('Could not remove driver', error instanceof ApiError ? error.message : 'Try again.'),
  });

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Fleet operations"
        title="Drivers"
        description="Driver roster, licence compliance, availability and vehicle assignment. Synthetic demonstration data."
        actions={
          canEdit ? (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setAddOpen(true)}>
              Add driver
            </Button>
          ) : (
            <Badge tone="neutral">Read-only role</Badge>
          )
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Drivers" value={fmtNumber(counts.total)} icon={<Users className="h-4 w-4" />} tone="teal" />
        <StatCard label="Available" value={fmtNumber(counts.available)} icon={<BadgeCheck className="h-4 w-4" />} tone="emerald" />
        <StatCard label="On trip" value={fmtNumber(counts.onTrip)} icon={<UserRound className="h-4 w-4" />} tone="teal" />
        <StatCard label="Licences ≤30 days" value={fmtNumber(counts.expiring)} icon={<CalendarClock className="h-4 w-4" />} tone="amber" />
      </div>

      <Card className="p-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-app-subtle" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, employee ID, licence, phone or vehicle…"
              className="pl-9"
            />
          </div>
          <Select value={availability} onChange={(event) => setAvailability(event.target.value)} className="sm:w-[170px]">
            <option value="">All availability</option>
            <option value="available">Available</option>
            <option value="on_trip">On trip</option>
            <option value="off_duty">Off duty</option>
          </Select>
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between border-b border-app-border px-4 py-3">
          <p className="text-xs font-semibold text-app-text">
            {drivers.length} driver{drivers.length === 1 ? '' : 's'}
            <span className="ml-1 font-normal text-app-subtle">shown</span>
          </p>
          <button type="button" onClick={() => { setSearch(''); setAvailability(''); }} className="link text-[11px]">
            Clear filters
          </button>
        </div>
        {driversQuery.isLoading ? (
          <div className="p-4"><SkeletonRows rows={8} /></div>
        ) : driversQuery.isError ? (
          <div className="p-4"><ErrorState message="Could not load drivers." onRetry={() => void driversQuery.refetch()} /></div>
        ) : drivers.length === 0 ? (
          <div className="p-4"><EmptyState title="No drivers match" description="Adjust the filters or add a driver." icon={<Users className="h-5 w-5" />} /></div>
        ) : (
          <TableShell>
            <thead>
              <tr>
                <th>Driver</th>
                <th>Employee</th>
                <th>Licence</th>
                <th>Expiry</th>
                <th>Vehicle</th>
                <th>Availability</th>
                <th className="text-right">Rating</th>
                <th className="text-right">Trips</th>
                <th className="text-right">Distance</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {drivers.map((driver) => {
                const tone = licenseTone(driver.daysToLicenseExpiry);
                return (
                  <tr key={driver.id} className="cursor-pointer" onClick={() => navigate(`/drivers/${driver.id}`)}>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-app-panel-2 text-[10px] font-bold text-brand-teal">
                          {driver.fullName.split(' ').slice(0, 2).map((part) => part[0]).join('')}
                        </span>
                        <div>
                          <p className="text-xs font-bold text-app-text">{driver.fullName}</p>
                          <p className="text-[10px] text-app-subtle">{driver.phone}</p>
                        </div>
                      </div>
                    </td>
                    <td className="text-xs">{driver.employeeId}</td>
                    <td className="text-xs">
                      <p className="font-medium">{driver.licenseNumber}</p>
                      <p className="text-[10px] text-app-subtle">Class {driver.licenseCategory}</p>
                    </td>
                    <td>
                      <div className="flex flex-col gap-1">
                        <span className="whitespace-nowrap text-xs">{fmtDate(driver.licenseExpiry)}</span>
                        <Badge tone={tone}>
                          {driver.daysToLicenseExpiry === undefined
                            ? 'Unknown'
                            : driver.daysToLicenseExpiry < 0
                              ? `Expired ${Math.abs(driver.daysToLicenseExpiry)} d`
                              : `${driver.daysToLicenseExpiry} d left`}
                        </Badge>
                      </div>
                    </td>
                    <td className="text-xs">
                      {driver.vehicleCode ? (
                        <span className="font-medium">{driver.vehicleCode}<span className="block text-[10px] font-normal text-app-subtle">{driver.vehiclePlate}</span></span>
                      ) : (
                        <span className="text-app-subtle">Unassigned</span>
                      )}
                    </td>
                    <td><StatusBadge status={driver.availability} /></td>
                    <td className="whitespace-nowrap text-right text-xs">
                      <span className="inline-flex items-center gap-1 font-semibold"><Star className="h-3 w-3 text-warning" />{driver.rating.toFixed(1)}</span>
                    </td>
                    <td className="text-right text-xs">{fmtNumber(driver.totalTrips)}</td>
                    <td className="whitespace-nowrap text-right text-xs">{fmtKm(driver.totalKm)}</td>
                    <td>
                      <Link
                        to={`/drivers/${driver.id}`}
                        onClick={(event) => event.stopPropagation()}
                        className="link text-[11px]"
                      >
                        Open
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableShell>
        )}
      </Card>

      <Alert tone="warning" title="Licence compliance">
        Licence status is derived from the synthetic expiry dates in the dataset. Expired or soon-to-expire licences are
        flagged as operational risks and should block trip assignment in a real operation.
      </Alert>

      {addOpen ? (
        <DriverModal
          open={addOpen}
          onClose={() => setAddOpen(false)}
          vehicles={(fleetQuery.data ?? []).filter((vehicle) => vehicle.status !== 'archived').map((vehicle) => ({ id: vehicle.id, label: `${vehicle.code} · ${vehicle.manufacturer} ${vehicle.model}` }))}
          onSaved={() => {
            setAddOpen(false);
            void queryClient.invalidateQueries({ queryKey: ['drivers'] });
            void queryClient.invalidateQueries({ queryKey: ['meta-options'] });
            void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
          }}
        />
      ) : null}
    </div>
  );
}

export function DriverModal({
  open,
  onClose,
  vehicles,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  vehicles: { id: string; label: string }[];
  onSaved: () => void;
}) {
  const { success, error: toastError } = useToast();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<DriverFormValues>({
    defaultValues: {
      employeeId: '',
      fullName: '',
      licenseNumber: '',
      licenseCategory: 'C',
      licenseExpiry: new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10),
      phone: '',
      email: '',
      vehicleId: '',
      availability: 'available',
      rating: 4,
      notes: '',
    },
  });

  const mutation = useMutation({
    mutationFn: (values: DriverFormValues) =>
      api.post('/drivers', {
        ...values,
        vehicleId: values.vehicleId || undefined,
        rating: Number(values.rating),
        notes: values.notes || undefined,
      }),
    onSuccess: () => {
      success('Driver added', 'The driver is now in the roster.');
      onSaved();
    },
    onError: (error) => toastError('Could not add driver', error instanceof ApiError ? error.message : 'Try again.'),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add driver"
      description="Register a driver in the demo roster."
      size="lg"
      footer={
        <>
          <Button variant="ghost" type="button" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="add-driver-form" loading={isSubmitting || mutation.isPending} icon={<Plus className="h-4 w-4" />}>
            Add driver
          </Button>
        </>
      }
    >
      <form id="add-driver-form" className="grid grid-cols-1 gap-3 sm:grid-cols-2" onSubmit={handleSubmit((values) => mutation.mutate(values))}>
        <Field label="Employee ID" required error={errors.employeeId?.message}>
          <Input placeholder="DRV-013" {...register('employeeId', { required: 'Employee ID is required.' })} />
        </Field>
        <Field label="Full name" required error={errors.fullName?.message}>
          <Input placeholder="João Manuel" {...register('fullName', { required: 'Name is required.' })} />
        </Field>
        <Field label="Licence number" required error={errors.licenseNumber?.message}>
          <Input placeholder="DL-ANG-2026-0001" {...register('licenseNumber', { required: 'Licence number is required.' })} />
        </Field>
        <Field label="Licence category" required>
          <Select {...register('licenseCategory', { required: true })}>
            {['B', 'C', 'CE', 'C1', 'C1E'].map((value) => <option key={value} value={value}>{value}</option>)}
          </Select>
        </Field>
        <Field label="Licence expiry" required error={errors.licenseExpiry?.message}>
          <Input type="date" {...register('licenseExpiry', { required: 'Expiry is required.' })} />
        </Field>
        <Field label="Availability">
          <Select {...register('availability')}>
            <option value="available">Available</option>
            <option value="on_trip">On trip</option>
            <option value="off_duty">Off duty</option>
          </Select>
        </Field>
        <Field label="Phone" required error={errors.phone?.message}>
          <Input placeholder="+244 923 000 000" {...register('phone', { required: 'Phone is required.' })} />
        </Field>
        <Field label="Email" required error={errors.email?.message}>
          <Input type="email" placeholder="driver@kwanza.ao" {...register('email', { required: 'Email is required.' })} />
        </Field>
        <Field label="Assigned vehicle" hint="Optional">
          <Select {...register('vehicleId')}>
            <option value="">Unassigned</option>
            {vehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.label}</option>)}
          </Select>
        </Field>
        <Field label="Rating" hint="1 to 5">
          <Input type="number" min={1} max={5} step={0.1} {...register('rating', { valueAsNumber: true })} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Notes" hint="Optional">
            <Textarea rows={2} placeholder="Experience, certifications or route notes…" {...register('notes')} />
          </Field>
        </div>
      </form>
    </Modal>
  );
}


