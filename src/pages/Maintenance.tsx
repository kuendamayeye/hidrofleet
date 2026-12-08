import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Pencil,
  Plus,
  Search,
  Trash2,
  Truck,
  Wrench,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useDebounced, useFleet, useMaintenance, useMaintenanceSummary } from '../lib/hooks';
import { useToast } from '../lib/toast';
import {
  canManageFleet,
  canManageOperations,
  fmtAoa,
  fmtAoaCompact,
  fmtDate,
  fmtInputDate,
  fmtKm,
  fmtNumber,
  titleCase,
} from '../lib/format';
import type { MaintenanceRecord } from '../lib/types';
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

const STATUSES = ['scheduled', 'in_progress', 'completed', 'overdue'] as const;
const TYPES = ['preventive', 'corrective', 'inspection'] as const;

interface MaintenanceFormValues {
  vehicleId: string;
  type: (typeof TYPES)[number];
  description: string;
  scheduledDate: string;
  completedDate: string;
  mileageKm: number;
  costAoa: number;
  provider: string;
  status: (typeof STATUSES)[number];
  downtimeHours: number;
  notes: string;
}

export function MaintenancePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { success, error: toastError } = useToast();
  const canEdit = canManageOperations(user?.role);
  const canDelete = canManageFleet(user?.role);

  const [status, setStatus] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState<MaintenanceRecord | 'new' | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MaintenanceRecord | null>(null);
  const debounced = useDebounced(search);

  const summaryQuery = useMaintenanceSummary();
  const fleetQuery = useFleet();
  const listQuery = useMaintenance({
    status: status || undefined,
    vehicleId: vehicleId || undefined,
    search: debounced.trim() || undefined,
  });

  const summary = summaryQuery.data;
  const records = listQuery.data ?? [];
  const vehicles = fleetQuery.data ?? [];

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['maintenance'] });
    void queryClient.invalidateQueries({ queryKey: ['maintenance-summary'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['fleet'] });
    void queryClient.invalidateQueries({ queryKey: ['fleet-detail'] });
  };

  const completeMutation = useMutation({
    mutationFn: (record: MaintenanceRecord) =>
      api.patch(`/maintenance/${record.id}`, {
        status: 'completed',
        completedDate: new Date().toISOString(),
      }),
    onSuccess: () => {
      success('Maintenance completed', 'The record was marked completed.');
      invalidate();
    },
    onError: (error) => toastError('Could not update record', error instanceof ApiError ? error.message : 'Try again.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/maintenance/${id}`),
    onSuccess: () => {
      success('Record removed', 'The maintenance record was deleted.');
      setDeleteTarget(null);
      invalidate();
    },
    onError: (error) => toastError('Could not delete record', error instanceof ApiError ? error.message : 'Try again.'),
  });

  const byStatus = useMemo(() => {
    return records.reduce<Record<string, number>>((acc, record) => {
      acc[record.status] = (acc[record.status] ?? 0) + 1;
      return acc;
    }, {});
  }, [records]);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Fleet · workshop & compliance"
        title="Maintenance"
        description="Preventive, corrective and inspection work across the demonstration fleet. Overdue items affect availability and operating risk."
        actions={
          canEdit ? (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setModal('new')}>
              Schedule maintenance
            </Button>
          ) : (
            <Badge tone="neutral">Read-only role</Badge>
          )
        }
      />

      {summaryQuery.isLoading ? (
        <div className="card p-5"><SkeletonRows rows={3} /></div>
      ) : summary ? (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <StatCard label="Scheduled" value={fmtNumber(summary.scheduled)} hint="Planned work" icon={<CalendarClock className="h-4 w-4" />} tone="teal" />
            <StatCard label="In progress" value={fmtNumber(summary.inProgress)} hint="In the workshop" icon={<Wrench className="h-4 w-4" />} tone="amber" />
            <StatCard label="Completed" value={fmtNumber(summary.completed)} hint="Closed records" icon={<CheckCircle2 className="h-4 w-4" />} tone="emerald" />
            <StatCard label="Overdue" value={fmtNumber(summary.overdue)} hint="Requires action" icon={<AlertTriangle className="h-4 w-4" />} tone={summary.overdue > 0 ? 'red' : 'slate'} />
            <StatCard label="Upcoming cost" value={fmtAoaCompact(summary.upcomingCostAoa)} hint="Scheduled items" icon={<Wrench className="h-4 w-4" />} tone="teal" />
            <StatCard label="Downtime" value={`${fmtNumber(summary.downtimeHours)} h`} hint={`${fmtAoaCompact(summary.totalCostAoa)} total cost`} icon={<Clock className="h-4 w-4" />} tone="slate" />
          </div>
          {summary.overdue > 0 ? (
            <Alert tone="warning" title={summary.complianceNote}>
              {summary.overdue} overdue item(s) may reduce availability and increase operating risk. Review the overdue records below.
            </Alert>
          ) : (
            <Alert tone="success" title="Maintenance compliance">
              No overdue maintenance items in the current dataset.
            </Alert>
          )}
        </>
      ) : null}

      <Card>
        <div className="flex flex-col gap-2 border-b border-app-border px-4 py-3 lg:flex-row lg:items-center">
          <div className="flex-1">
            <h2 className="font-display text-base font-bold text-app-text">Maintenance register</h2>
            <p className="mt-0.5 text-xs text-app-muted">
              {records.length} record(s) · {Object.entries(byStatus).map(([key, value]) => `${fmtNumber(value)} ${titleCase(key)}`).join(' · ') || 'No matches'}
            </p>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-app-subtle" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search description or provider…"
              className="w-full pl-9 lg:w-[260px]"
            />
          </div>
          <Select value={status} onChange={(event) => setStatus(event.target.value)} className="lg:w-[150px]">
            <option value="">All statuses</option>
            {STATUSES.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
          </Select>
          <Select value={vehicleId} onChange={(event) => setVehicleId(event.target.value)} className="lg:w-[180px]">
            <option value="">All vehicles</option>
            {vehicles.map((vehicle) => (
              <option key={vehicle.id} value={vehicle.id}>{vehicle.code} · {vehicle.model}</option>
            ))}
          </Select>
        </div>

        {listQuery.isLoading ? (
          <div className="p-4"><SkeletonRows rows={8} /></div>
        ) : listQuery.isError ? (
          <div className="p-4"><ErrorState message="Maintenance records could not be loaded." onRetry={() => void listQuery.refetch()} /></div>
        ) : records.length === 0 ? (
          <div className="p-4"><EmptyState title="No maintenance records" description="Adjust the filters or schedule new maintenance." icon={<Wrench className="h-5 w-5" />} /></div>
        ) : (
          <TableShell>
            <thead>
              <tr>
                <th>Vehicle</th>
                <th>Type</th>
                <th>Description</th>
                <th>Scheduled</th>
                <th>Status</th>
                <th className="text-right">Mileage</th>
                <th className="text-right">Cost</th>
                <th>Provider</th>
                <th className="text-right">Downtime</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {records.map((record) => (
                <tr key={record.id}>
                  <td className="min-w-[150px]">
                    <Link to={`/fleet/${record.vehicleId}`} className="text-xs font-semibold text-app-text hover:text-brand-teal-600 dark:hover:text-brand-teal">
                      {record.vehicleCode ?? record.vehicleId}
                    </Link>
                    <p className="truncate text-[10px] text-app-subtle">{record.vehicleName ?? ''}</p>
                  </td>
                  <td><Badge tone={record.type === 'corrective' ? 'red' : record.type === 'inspection' ? 'blue' : 'teal'}>{titleCase(record.type)}</Badge></td>
                  <td className="max-w-[280px]">
                    <p className="truncate text-xs text-app-text">{record.description}</p>
                    {record.notes ? <p className="truncate text-[10px] text-app-subtle">{record.notes}</p> : null}
                  </td>
                  <td className="whitespace-nowrap text-xs">{fmtDate(record.scheduledDate)}</td>
                  <td><StatusBadge status={record.status} /></td>
                  <td className="whitespace-nowrap text-right text-xs">{fmtKm(record.mileageKm)}</td>
                  <td className="whitespace-nowrap text-right text-xs">{fmtAoa(record.costAoa)}</td>
                  <td className="max-w-[160px] truncate text-xs text-app-muted">{record.provider}</td>
                  <td className="text-right text-xs">{fmtNumber(record.downtimeHours)} h</td>
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      {canEdit && record.status !== 'completed' ? (
                        <button
                          type="button"
                          aria-label="Mark completed"
                          title="Mark completed"
                          className="rounded p-1 text-app-subtle hover:bg-brand-emerald/10 hover:text-brand-emerald"
                          onClick={() => completeMutation.mutate(record)}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                      {canEdit ? (
                        <button
                          type="button"
                          aria-label="Edit record"
                          className="rounded p-1 text-app-subtle hover:bg-app-panel-2 hover:text-app-text"
                          onClick={() => setModal(record)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                      {canDelete ? (
                        <button
                          type="button"
                          aria-label="Delete record"
                          className="rounded p-1 text-app-subtle hover:bg-danger/10 hover:text-danger"
                          onClick={() => setDeleteTarget(record)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-bold text-app-text">Overdue records</h2>
              <p className="mt-0.5 text-[11px] text-app-muted">Requires workshop action</p>
            </div>
            <Badge tone="red">{summary?.overdueRecords.length ?? 0}</Badge>
          </div>
          <div className="mt-3 space-y-2">
            {(summary?.overdueRecords ?? []).map((record) => (
              <div key={record.id} className="rounded-lg border border-danger/25 bg-danger/5 px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11.5px] font-semibold text-app-text">{record.vehicleCode} · {titleCase(record.type)}</p>
                  <Badge tone="red">{Math.abs(record.daysUntilDue ?? 0)}d late</Badge>
                </div>
                <p className="mt-0.5 text-[10.5px] text-app-muted">{record.description}</p>
                <p className="mt-0.5 text-[10px] text-app-subtle">Scheduled {fmtDate(record.scheduledDate)} · {fmtAoa(record.costAoa)}</p>
              </div>
            ))}
            {(summary?.overdueRecords.length ?? 0) === 0 ? (
              <p className="rounded-lg border border-app-border px-3 py-4 text-center text-[11px] text-app-muted">No overdue records.</p>
            ) : null}
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-bold text-app-text">Upcoming schedule</h2>
              <p className="mt-0.5 text-[11px] text-app-muted">Next planned maintenance</p>
            </div>
            <Badge tone="teal">{summary?.upcoming.length ?? 0}</Badge>
          </div>
          <div className="mt-3 space-y-2">
            {(summary?.upcoming ?? []).slice(0, 5).map((record) => (
              <div key={record.id} className="flex items-start justify-between gap-2 rounded-lg border border-app-border px-3 py-2">
                <div className="min-w-0">
                  <p className="text-[11.5px] font-semibold text-app-text">{record.vehicleCode} · {titleCase(record.type)}</p>
                  <p className="truncate text-[10.5px] text-app-muted">{record.description}</p>
                  <p className="text-[10px] text-app-subtle">{fmtDate(record.scheduledDate)} · {fmtAoa(record.costAoa)}</p>
                </div>
                {typeof record.daysUntilDue === 'number' ? <Badge tone="neutral">{record.daysUntilDue}d</Badge> : null}
              </div>
            ))}
            {(summary?.upcoming.length ?? 0) === 0 ? (
              <p className="rounded-lg border border-app-border px-3 py-4 text-center text-[11px] text-app-muted">No upcoming maintenance.</p>
            ) : null}
          </div>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-app-border bg-app-panel px-4 py-3">
        <div>
          <p className="text-xs font-semibold text-app-text">Maintenance affects fleet availability and operating cost</p>
          <p className="text-[11px] text-app-muted">Review vehicle condition before assigning long-haul trips.</p>
        </div>
        <Link to="/fleet" className="link inline-flex items-center gap-1 text-[11px]">
          <Truck className="h-3.5 w-3.5" /> Open fleet
        </Link>
      </div>

      {modal ? (
        <MaintenanceModal
          open={Boolean(modal)}
          record={modal === 'new' ? null : modal}
          vehicles={vehicles}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            invalidate();
          }}
        />
      ) : null}

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete maintenance record"
        description={deleteTarget ? `${deleteTarget.vehicleCode} · ${titleCase(deleteTarget.type)}` : undefined}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="danger" loading={deleteMutation.isPending} onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}>
              Delete
            </Button>
          </>
        }
      >
        <p className="text-sm text-app-muted">This permanently removes the maintenance record from the demo workspace.</p>
      </Modal>
    </div>
  );
}

function MaintenanceModal({
  open,
  record,
  vehicles,
  onClose,
  onSaved,
}: {
  open: boolean;
  record: MaintenanceRecord | null;
  vehicles: { id: string; code: string; model: string }[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { success, error: toastError } = useToast();
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<MaintenanceFormValues>({
    defaultValues: {
      vehicleId: record?.vehicleId ?? vehicles[0]?.id ?? '',
      type: record?.type ?? 'preventive',
      description: record?.description ?? '',
      scheduledDate: fmtInputDate(record?.scheduledDate ?? new Date()),
      completedDate: fmtInputDate(record?.completedDate ?? ''),
      mileageKm: record?.mileageKm ?? 0,
      costAoa: record?.costAoa ?? 0,
      provider: record?.provider ?? '',
      status: record?.status ?? 'scheduled',
      downtimeHours: record?.downtimeHours ?? 0,
      notes: record?.notes ?? '',
    },
  });

  const status = watch('status');

  const mutation = useMutation({
    mutationFn: (values: MaintenanceFormValues) => {
      const payload: Record<string, unknown> = {
        type: values.type,
        description: values.description,
        scheduledDate: new Date(values.scheduledDate).toISOString(),
        mileageKm: Number(values.mileageKm),
        costAoa: Number(values.costAoa),
        provider: values.provider,
        status: values.status,
        downtimeHours: Number(values.downtimeHours),
        notes: values.notes || undefined,
      };
      if (status === 'completed' && values.completedDate) {
        payload.completedDate = new Date(values.completedDate).toISOString();
      }
      if (!record) payload.vehicleId = values.vehicleId;
      return record ? api.patch(`/maintenance/${record.id}`, payload) : api.post('/maintenance', payload);
    },
    onSuccess: () => {
      success(record ? 'Maintenance updated' : 'Maintenance scheduled', 'The register has been updated.');
      onSaved();
    },
    onError: (error) => toastError('Could not save maintenance', error instanceof ApiError ? error.message : 'Try again.'),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={record ? 'Edit maintenance record' : 'Schedule maintenance'}
      description="Records are synthetic workshop data used for demonstration."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button form="maintenance-form" type="submit" loading={mutation.isPending}>
            {record ? 'Save changes' : 'Schedule'}
          </Button>
        </>
      }
    >
      <form
        id="maintenance-form"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
      >
        <Field label="Vehicle" required error={errors.vehicleId?.message}>
          <Select {...register('vehicleId', { required: 'Select a vehicle' })} disabled={Boolean(record)}>
            {vehicles.map((vehicle) => (
              <option key={vehicle.id} value={vehicle.id}>{vehicle.code} · {vehicle.model}</option>
            ))}
          </Select>
        </Field>
        <Field label="Type" required>
          <Select {...register('type')}>
            {TYPES.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
          </Select>
        </Field>
        <Field label="Status" required>
          <Select {...register('status')}>
            {STATUSES.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
          </Select>
        </Field>
        <Field label="Provider" required error={errors.provider?.message}>
          <Input {...register('provider', { required: 'Provider is required' })} placeholder="Workshop or supplier" />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Description" required error={errors.description?.message}>
            <Input {...register('description', { required: 'Describe the work', minLength: { value: 3, message: 'At least 3 characters' } })} />
          </Field>
        </div>
        <Field label="Scheduled date" required>
          <Input type="date" {...register('scheduledDate', { required: true })} />
        </Field>
        <Field label="Completed date" hint={status === 'completed' ? 'Set when closed' : 'Optional until completed'}>
          <Input type="date" {...register('completedDate')} />
        </Field>
        <Field label="Mileage (km)" required>
          <Input type="number" min={0} step={1} {...register('mileageKm', { valueAsNumber: true, required: true })} />
        </Field>
        <Field label="Cost (AOA)" required>
          <Input type="number" min={0} step={1000} {...register('costAoa', { valueAsNumber: true, required: true })} />
        </Field>
        <Field label="Downtime (hours)">
          <Input type="number" min={0} step={1} {...register('downtimeHours', { valueAsNumber: true })} />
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
