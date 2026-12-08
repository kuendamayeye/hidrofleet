import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  ArrowUpRight,
  Gauge,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Truck,
  Users,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useDebounced, useDrivers, useFleet, useLocations } from '../lib/hooks';
import { useToast } from '../lib/toast';
import { canManageFleet, fmtAoaCompact, fmtDate, fmtKm, fmtNumber, titleCase } from '../lib/format';
import type { Vehicle } from '../lib/types';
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

interface VehicleFormValues {
  code: string;
  plate: string;
  manufacturer: string;
  model: string;
  year: number;
  category: string;
  energySource: 'diesel' | 'hydrogen' | 'hybrid';
  maxPayloadT: number;
  gcwT: number;
  mileageKm: number;
  tankCapacity: number;
  tankUnit: 'L' | 'kg';
  avgConsumption: number;
  status: Vehicle['status'];
  locationId: string;
  assignedDriverId: string;
  acquisitionCostAoa: number;
  acquiredAt: string;
  insuranceExpiry: string;
  notes: string;
}

export function FleetPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { success, error: toastError } = useToast();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [energySource, setEnergySource] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<Vehicle | null>(null);
  const debouncedSearch = useDebounced(search);

  const fleetQuery = useFleet({ includeArchived: includeArchived ? 'true' : undefined });
  const locationsQuery = useLocations();
  const driversQuery = useDrivers();

  const canEdit = canManageFleet(user?.role);

  const vehicles = useMemo(() => {
    const list = fleetQuery.data ?? [];
    const term = debouncedSearch.trim().toLowerCase();
    return list.filter((vehicle) => {
      if (!includeArchived && vehicle.status === 'archived') return false;
      if (status && vehicle.status !== status) return false;
      if (energySource && vehicle.energySource !== energySource) return false;
      if (!term) return true;
      return `${vehicle.code} ${vehicle.plate} ${vehicle.manufacturer} ${vehicle.model} ${vehicle.locationName ?? ''}`
        .toLowerCase()
        .includes(term);
    });
  }, [fleetQuery.data, debouncedSearch, status, energySource, includeArchived]);

  const all = fleetQuery.data ?? [];
  const counts = {
    total: all.filter((vehicle) => vehicle.status !== 'archived').length,
    diesel: all.filter((vehicle) => vehicle.status !== 'archived' && vehicle.energySource === 'diesel').length,
    hydrogen: all.filter((vehicle) => vehicle.status !== 'archived' && vehicle.energySource === 'hydrogen').length,
    maintenance: all.filter((vehicle) => vehicle.status === 'maintenance').length,
  };

  const archiveMutation = useMutation({
    mutationFn: (vehicle: Vehicle) =>
      vehicle.status === 'archived'
        ? api.post(`/fleet/${vehicle.id}/restore`)
        : api.delete(`/fleet/${vehicle.id}`),
    onSuccess: (_data, vehicle) => {
      success(vehicle.status === 'archived' ? 'Vehicle restored' : 'Vehicle archived', `${vehicle.code} updated.`);
      setArchiveTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['fleet'] });
      void queryClient.invalidateQueries({ queryKey: ['fleet-detail'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['meta-options'] });
    },
    onError: (error) => toastError('Action failed', error instanceof ApiError ? error.message : 'Try again.'),
  });

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Fleet operations"
        title="Fleet"
        description="Heavy-duty vehicles, energy source, payload, mileage and maintenance status. Synthetic demonstration data."
        actions={
          canEdit ? (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setAddOpen(true)}>
              Add vehicle
            </Button>
          ) : (
            <Badge tone="neutral">Read-only role</Badge>
          )
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Active vehicles" value={fmtNumber(counts.total)} icon={<Truck className="h-4 w-4" />} tone="teal" />
        <StatCard label="Diesel" value={fmtNumber(counts.diesel)} icon={<Gauge className="h-4 w-4" />} tone="amber" />
        <StatCard label="Hydrogen" value={fmtNumber(counts.hydrogen)} icon={<Gauge className="h-4 w-4" />} tone="emerald" />
        <StatCard label="In maintenance" value={fmtNumber(counts.maintenance)} icon={<SlidersHorizontal className="h-4 w-4" />} tone="amber" />
      </div>

      <Card className="p-3">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-app-subtle" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search code, plate, make, model or location…"
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={status} onChange={(event) => setStatus(event.target.value)} className="w-[150px]">
              <option value="">All statuses</option>
              {['active', 'in_transit', 'idle', 'maintenance', 'archived'].map((value) => (
                <option key={value} value={value}>{titleCase(value)}</option>
              ))}
            </Select>
            <Select value={energySource} onChange={(event) => setEnergySource(event.target.value)} className="w-[150px]">
              <option value="">All energy</option>
              <option value="diesel">Diesel</option>
              <option value="hydrogen">Hydrogen</option>
              <option value="hybrid">Hybrid</option>
            </Select>
            <Checkbox label="Archived" checked={includeArchived} onChange={(event) => setIncludeArchived(event.target.checked)} className="ml-1" />
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between border-b border-app-border px-4 py-3">
          <p className="text-xs font-semibold text-app-text">
            {vehicles.length} vehicle{vehicles.length === 1 ? '' : 's'}
            <span className="ml-1 font-normal text-app-subtle">shown</span>
          </p>
          <Link to="/fleet" className="link text-[11px]" onClick={() => { setSearch(''); setStatus(''); setEnergySource(''); }}>
            Clear filters
          </Link>
        </div>
        {fleetQuery.isLoading ? (
          <div className="p-4"><SkeletonRows rows={8} /></div>
        ) : fleetQuery.isError ? (
          <div className="p-4"><ErrorState message="Could not load the fleet." onRetry={() => void fleetQuery.refetch()} /></div>
        ) : vehicles.length === 0 ? (
          <div className="p-4"><EmptyState title="No vehicles match" description="Adjust the filters or add a vehicle." icon={<Truck className="h-5 w-5" />} /></div>
        ) : (
          <TableShell>
            <thead>
              <tr>
                <th>Vehicle</th>
                <th>Make / model</th>
                <th>Energy</th>
                <th className="text-right">Payload</th>
                <th className="text-right">Mileage</th>
                <th className="text-right">Consumption</th>
                <th>Status</th>
                <th>Location</th>
                <th>Driver</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {vehicles.map((vehicle) => (
                <tr key={vehicle.id} className="cursor-pointer" onClick={() => navigate(`/fleet/${vehicle.id}`)}>
                  <td>
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-app-panel-2 text-brand-teal">
                        <Truck className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-xs font-bold text-app-text">{vehicle.code}</p>
                        <p className="text-[10px] text-app-subtle">{vehicle.plate}</p>
                      </div>
                    </div>
                  </td>
                  <td className="text-xs">
                    <p className="font-medium">{vehicle.manufacturer}</p>
                    <p className="text-[10px] text-app-subtle">{vehicle.model} · {vehicle.year}</p>
                  </td>
                  <td><EnergyBadge source={vehicle.energySource} /></td>
                  <td className="whitespace-nowrap text-right text-xs">{vehicle.maxPayloadT} t</td>
                  <td className="whitespace-nowrap text-right text-xs">{fmtKm(vehicle.mileageKm)}</td>
                  <td className="whitespace-nowrap text-right text-xs">
                    {vehicle.avgConsumption} {vehicle.tankUnit === 'kg' ? 'kg' : 'L'}/100 km
                  </td>
                  <td><StatusBadge status={vehicle.status} /></td>
                  <td className="max-w-[150px] truncate text-xs">{vehicle.locationName ?? '—'}</td>
                  <td className="max-w-[130px] truncate text-xs">{vehicle.driverName ?? <span className="text-app-subtle">Unassigned</span>}</td>
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={(event) => { event.stopPropagation(); navigate(`/fleet/${vehicle.id}`); }}
                        className="rounded-lg p-1.5 text-app-subtle transition hover:bg-app-panel-2 hover:text-brand-teal"
                        aria-label="Open vehicle"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                      {canEdit ? (
                        <button
                          type="button"
                          onClick={(event) => { event.stopPropagation(); setArchiveTarget(vehicle); }}
                          className="rounded-lg p-1.5 text-app-subtle transition hover:bg-app-panel-2 hover:text-danger"
                          aria-label={vehicle.status === 'archived' ? 'Restore vehicle' : 'Archive vehicle'}
                        >
                          {vehicle.status === 'archived' ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}
      </Card>

      <Alert tone="info">
        Fleet records, mileages and registration data are synthetic. Hydrogen vehicles in the demo have no operational
        hydrogen refuelling station; their trip consumption is simulated.
      </Alert>

      {addOpen ? (
        <AddVehicleModal
          open={addOpen}
          onClose={() => setAddOpen(false)}
          locations={locationsQuery.data ?? []}
          drivers={driversQuery.data ?? []}
          onCreated={() => {
            setAddOpen(false);
            void queryClient.invalidateQueries({ queryKey: ['fleet'] });
            void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
            void queryClient.invalidateQueries({ queryKey: ['meta-options'] });
          }}
        />
      ) : null}

      <Modal
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        title={archiveTarget?.status === 'archived' ? 'Restore vehicle' : 'Archive vehicle'}
        description={
          archiveTarget
            ? `${archiveTarget.code} · ${archiveTarget.manufacturer} ${archiveTarget.model}`
            : undefined
        }
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setArchiveTarget(null)}>Cancel</Button>
            <Button
              variant={archiveTarget?.status === 'archived' ? 'emerald' : 'danger'}
              loading={archiveMutation.isPending}
              onClick={() => archiveTarget && archiveMutation.mutate(archiveTarget)}
            >
              {archiveTarget?.status === 'archived' ? 'Restore' : 'Archive'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-app-muted">
          {archiveTarget?.status === 'archived'
            ? 'Restoring returns the vehicle to active fleet reporting. Its history is preserved.'
            : 'Archiving removes the vehicle from active fleet reporting. Historical trips and maintenance are preserved.'}
        </p>
      </Modal>
    </div>
  );
}

function AddVehicleModal({
  open,
  onClose,
  locations,
  drivers,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  locations: { id: string; name: string; province: string }[];
  drivers: { id: string; fullName: string }[];
  onCreated: () => void;
}) {
  const { success, error: toastError } = useToast();
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<VehicleFormValues>({
    defaultValues: {
      code: '',
      plate: '',
      manufacturer: '',
      model: '',
      year: new Date().getFullYear(),
      category: 'Heavy-duty articulated',
      energySource: 'diesel',
      maxPayloadT: 30,
      gcwT: 50,
      mileageKm: 0,
      tankCapacity: 500,
      tankUnit: 'L',
      avgConsumption: 32,
      status: 'active',
      locationId: locations[0]?.id ?? '',
      assignedDriverId: '',
      acquisitionCostAoa: 180000000,
      acquiredAt: new Date().toISOString().slice(0, 10),
      insuranceExpiry: '',
      notes: '',
    },
  });

  const energy = watch('energySource');

  const mutation = useMutation({
    mutationFn: (values: VehicleFormValues) =>
      api.post('/fleet', {
        ...values,
        year: Number(values.year),
        maxPayloadT: Number(values.maxPayloadT),
        gcwT: Number(values.gcwT),
        mileageKm: Number(values.mileageKm),
        tankCapacity: Number(values.tankCapacity),
        avgConsumption: Number(values.avgConsumption),
        acquisitionCostAoa: Number(values.acquisitionCostAoa),
        tankUnit: values.energySource === 'hydrogen' ? 'kg' : values.tankUnit,
        assignedDriverId: values.assignedDriverId || undefined,
        insuranceExpiry: values.insuranceExpiry || undefined,
        notes: values.notes || undefined,
      }),
    onSuccess: () => {
      success('Vehicle added', 'The vehicle is now available in the fleet register.');
      reset();
      onCreated();
    },
    onError: (error) => toastError('Could not add vehicle', error instanceof ApiError ? error.message : 'Try again.'),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add vehicle"
      description="Register a heavy-duty vehicle in the demo fleet."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} type="button">Cancel</Button>
          <Button type="submit" form="add-vehicle-form" loading={isSubmitting || mutation.isPending} icon={<Plus className="h-4 w-4" />}>
            Add vehicle
          </Button>
        </>
      }
    >
      <form id="add-vehicle-form" className="space-y-4" onSubmit={handleSubmit((values) => mutation.mutate(values))}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Fleet code" error={errors.code?.message} required>
            <Input placeholder="VH-019" {...register('code', { required: 'Fleet code is required.' })} />
          </Field>
          <Field label="Plate" error={errors.plate?.message} required>
            <Input placeholder="LD-00-00-XX" {...register('plate', { required: 'Plate is required.' })} />
          </Field>
          <Field label="Manufacturer" error={errors.manufacturer?.message} required>
            <Input placeholder="Volvo" {...register('manufacturer', { required: 'Manufacturer is required.' })} />
          </Field>
          <Field label="Model" error={errors.model?.message} required>
            <Input placeholder="FH16 750" {...register('model', { required: 'Model is required.' })} />
          </Field>
          <Field label="Year" error={errors.year?.message} required>
            <Input type="number" {...register('year', { required: 'Year is required.', valueAsNumber: true })} />
          </Field>
          <Field label="Category" required>
            <Input {...register('category', { required: true })} />
          </Field>
          <Field label="Energy source" required>
            <Select {...register('energySource')}>
              <option value="diesel">Diesel</option>
              <option value="hydrogen">Hydrogen (fuel cell)</option>
              <option value="hybrid">Hybrid</option>
            </Select>
          </Field>
          <Field label="Status" required>
            <Select {...register('status')}>
              {['active', 'idle', 'maintenance', 'in_transit'].map((value) => (
                <option key={value} value={value}>{titleCase(value)}</option>
              ))}
            </Select>
          </Field>
          <Field label="Max payload (t)" error={errors.maxPayloadT?.message} required>
            <Input type="number" step="0.1" {...register('maxPayloadT', { required: true, valueAsNumber: true })} />
          </Field>
          <Field label="GCW (t)" error={errors.gcwT?.message} required>
            <Input type="number" step="0.1" {...register('gcwT', { required: true, valueAsNumber: true })} />
          </Field>
          <Field label="Mileage (km)" required>
            <Input type="number" {...register('mileageKm', { required: true, valueAsNumber: true })} />
          </Field>
          <Field label="Tank capacity" hint={energy === 'hydrogen' ? 'Hydrogen is stored and priced in kilograms.' : 'Diesel is measured in litres.'} required>
            <div className="flex gap-2">
              <Input type="number" step="0.1" {...register('tankCapacity', { required: true, valueAsNumber: true })} />
              <Select className="w-24" {...register('tankUnit')} disabled={energy === 'hydrogen'}>
                <option value="L">L</option>
                <option value="kg">kg</option>
              </Select>
            </div>
          </Field>
          <Field label="Consumption (per 100 km)" required>
            <Input type="number" step="0.1" {...register('avgConsumption', { required: true, valueAsNumber: true })} />
          </Field>
          <Field label="Acquisition cost (AOA)" required>
            <Input type="number" {...register('acquisitionCostAoa', { required: true, valueAsNumber: true })} />
          </Field>
          <Field label="Location" required>
            <Select {...register('locationId', { required: true })}>
              {locations.map((location) => (
                <option key={location.id} value={location.id}>{location.name} · {location.province}</option>
              ))}
            </Select>
          </Field>
          <Field label="Assigned driver" hint="Optional">
            <Select {...register('assignedDriverId')}>
              <option value="">Unassigned</option>
              {drivers.map((driver) => (
                <option key={driver.id} value={driver.id}>{driver.fullName}</option>
              ))}
            </Select>
          </Field>
          <Field label="Acquired date" required>
            <Input type="date" {...register('acquiredAt', { required: true })} />
          </Field>
          <Field label="Insurance expiry" hint="Optional">
            <Input type="date" {...register('insuranceExpiry')} />
          </Field>
        </div>
        <Field label="Notes" hint="Optional">
          <Textarea rows={2} placeholder="Configuration, telematics or operating notes…" {...register('notes')} />
        </Field>
      </form>
    </Modal>
  );
}
