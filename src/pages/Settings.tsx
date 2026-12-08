import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import {
  Building2,
  Check,
  Moon,
  Plus,
  Shield,
  Sun,
  Trash2,
  UserCog,
  Users,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/theme';
import { useMetaOverview, useOrganization, useUsers } from '../lib/hooks';
import { useToast } from '../lib/toast';
import { fmtDate, initials, roleLabel, titleCase } from '../lib/format';
import type { Role, SafeUser } from '../lib/types';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  SectionHeading,
  Select,
  SkeletonRows,
  StatusBadge,
  TableShell,
  Tabs,
} from '../components/ui';

const ROLES: Role[] = ['administrator', 'fleet_manager', 'operations_manager', 'energy_analyst', 'viewer'];

const ROLE_DESCRIPTION: Record<Role, string> = {
  administrator: 'Full access including settings, users and deletions',
  fleet_manager: 'Fleet, drivers, trips and maintenance management',
  operations_manager: 'Operations, trips and maintenance execution',
  energy_analyst: 'Energy stations, simulations and scenarios',
  viewer: 'Read-only access to dashboards and reports',
};

type Tab = 'organisation' | 'users' | 'preferences' | 'data';

interface OrganisationFormValues {
  name: string;
  industry: string;
  currency: string;
  timezone: string;
}

interface UserFormValues {
  fullName: string;
  email: string;
  password: string;
  role: Role;
  jobTitle: string;
  active: boolean;
}

export function SettingsPage() {
  const { user, refresh } = useAuth();
  const queryClient = useQueryClient();
  const { success, error: toastError } = useToast();
  const [tab, setTab] = useState<Tab>('organisation');
  const isAdmin = user?.role === 'administrator';

  const organisationQuery = useOrganization();
  const usersQuery = useUsers();
  const metaQuery = useMetaOverview();

  const organisation = organisationQuery.data;
  const users = usersQuery.data ?? [];
  const activeUsers = users.filter((item) => item.active).length;

  const [userModal, setUserModal] = useState<SafeUser | 'new' | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<SafeUser | null>(null);

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/users/${id}`),
    onSuccess: () => {
      success('User deactivated', 'The account can no longer sign in.');
      setDeactivateTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (error) => toastError('Could not deactivate user', error instanceof ApiError ? error.message : 'Try again.'),
  });

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Workspace · administration"
        title="Settings"
        description="Organisation profile, user roles, appearance and data disclosures. Administrative actions are restricted by role."
      />

      <Tabs
        value={tab}
        onChange={(value) => setTab(value as Tab)}
        items={[
          { value: 'organisation', label: 'Organisation' },
          { value: 'users', label: 'Users', count: users.length },
          { value: 'preferences', label: 'Preferences' },
          { value: 'data', label: 'Data & disclosure' },
        ]}
      />

      {tab === 'organisation' ? (
        <OrganisationPanel
          organisation={organisation}
          canEdit={isAdmin}
          loading={organisationQuery.isLoading}
          onSaved={() => {
            void queryClient.invalidateQueries({ queryKey: ['organization'] });
            void refresh();
          }}
        />
      ) : null}

      {tab === 'users' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="card p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-app-subtle">Total users</p>
              <p className="mt-1 font-display text-2xl font-bold text-app-text">{users.length}</p>
            </div>
            <div className="card p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-app-subtle">Active</p>
              <p className="mt-1 font-display text-2xl font-bold text-brand-emerald">{activeUsers}</p>
            </div>
            <div className="card p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-app-subtle">Administrators</p>
              <p className="mt-1 font-display text-2xl font-bold text-app-text">{users.filter((item) => item.role === 'administrator').length}</p>
            </div>
            <div className="card p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-app-subtle">Your role</p>
              <p className="mt-1 font-display text-lg font-bold text-app-text">{user ? roleLabel(user.role) : '—'}</p>
            </div>
          </div>

          <Card>
            <div className="flex flex-col gap-2 border-b border-app-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-base font-bold text-app-text">Team members</h2>
                <p className="mt-0.5 text-xs text-app-muted">Demo accounts share the password Hydrofleet2026! — change it for any real deployment.</p>
              </div>
              {isAdmin ? (
                <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setUserModal('new')}>Add user</Button>
              ) : (
                <Badge tone="neutral">Admin only</Badge>
              )}
            </div>
            {usersQuery.isLoading ? (
              <div className="p-4"><SkeletonRows rows={6} /></div>
            ) : users.length === 0 ? (
              <div className="p-4"><EmptyState title="No users" description="No team members are registered for this organisation." icon={<Users className="h-5 w-5" />} /></div>
            ) : (
              <TableShell>
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Role</th>
                    <th>Job title</th>
                    <th>Status</th>
                    <th>Last login</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((member) => (
                    <tr key={member.id}>
                      <td className="min-w-[220px]">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-navy text-[10px] font-bold text-white dark:bg-brand-teal dark:text-brand-navy">
                            {initials(member.fullName)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-app-text">
                              {member.fullName}
                              {member.id === user?.id ? <span className="ml-1 text-[10px] text-app-subtle">(you)</span> : null}
                            </p>
                            <p className="truncate text-[10px] text-app-subtle">{member.email}</p>
                          </div>
                        </div>
                      </td>
                      <td><Badge tone={member.role === 'administrator' ? 'teal' : 'neutral'}>{roleLabel(member.role)}</Badge></td>
                      <td className="text-xs text-app-muted">{member.jobTitle ?? '—'}</td>
                      <td><StatusBadge status={member.active ? 'active' : 'archived'} label={member.active ? 'Active' : 'Inactive'} /></td>
                      <td className="whitespace-nowrap text-[11px] text-app-muted">{member.lastLoginAt ? fmtDate(member.lastLoginAt) : 'Never'}</td>
                      <td>
                        <div className="flex items-center justify-end gap-1">
                          {isAdmin ? (
                            <>
                              <button
                                type="button"
                                aria-label="Edit user"
                                className="rounded p-1 text-app-subtle hover:bg-app-panel-2 hover:text-app-text"
                                onClick={() => setUserModal(member)}
                              >
                                <UserCog className="h-3.5 w-3.5" />
                              </button>
                              {member.id !== user?.id && member.active ? (
                                <button
                                  type="button"
                                  aria-label="Deactivate user"
                                  className="rounded p-1 text-app-subtle hover:bg-danger/10 hover:text-danger"
                                  onClick={() => setDeactivateTarget(member)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              ) : null}
                            </>
                          ) : (
                            <span className="text-[10px] text-app-subtle">—</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </TableShell>
            )}
          </Card>

          <Card className="p-4">
            <SectionHeading title="Role permissions" description="What each role can do in this demonstration" />
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
              {ROLES.map((role) => (
                <div key={role} className="flex items-start gap-2.5 rounded-lg border border-app-border px-3 py-2.5">
                  <Shield className="mt-0.5 h-4 w-4 shrink-0 text-brand-teal" />
                  <div>
                    <p className="text-[11.5px] font-semibold text-app-text">{roleLabel(role)}</p>
                    <p className="mt-0.5 text-[10.5px] leading-relaxed text-app-muted">{ROLE_DESCRIPTION[role]}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {userModal ? (
            <UserModal
              key={userModal === 'new' ? 'new' : userModal.id}
              open={Boolean(userModal)}
              member={userModal === 'new' ? null : userModal}
              onClose={() => setUserModal(null)}
              onSaved={() => {
                setUserModal(null);
                void queryClient.invalidateQueries({ queryKey: ['users'] });
              }}
            />
          ) : null}

          <Modal
            open={Boolean(deactivateTarget)}
            onClose={() => setDeactivateTarget(null)}
            title="Deactivate user"
            description={deactivateTarget?.fullName}
            size="sm"
            footer={
              <>
                <Button variant="ghost" onClick={() => setDeactivateTarget(null)}>Cancel</Button>
                <Button variant="danger" loading={deactivateMutation.isPending} onClick={() => deactivateTarget && deactivateMutation.mutate(deactivateTarget.id)}>
                  Deactivate
                </Button>
              </>
            }
          >
            <p className="text-sm text-app-muted">
              The account remains in the workspace but can no longer sign in. This is safer than deleting operational history.
            </p>
          </Modal>
        </div>
      ) : null}

      {tab === 'preferences' ? <PreferencesPanel /> : null}

      {tab === 'data' ? (
        <div className="space-y-4">
          <Card className="p-5">
            <SectionHeading title="Data mode" description="Everything in this prototype is synthetic" />
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="amber">{metaQuery.data?.dataMode ?? 'synthetic-demo'}</Badge>
              <Badge tone="neutral">No live telemetry</Badge>
              <Badge tone="neutral">No real supplier integration</Badge>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-5">
              {[
                { label: 'Vehicles', value: metaQuery.data?.counts.vehicles },
                { label: 'Drivers', value: metaQuery.data?.counts.drivers },
                { label: 'Routes', value: metaQuery.data?.counts.routes },
                { label: 'Trips', value: metaQuery.data?.counts.trips },
                { label: 'Simulations', value: metaQuery.data?.counts.simulations },
              ].map((item) => (
                <div key={item.label} className="rounded-lg bg-app-panel-2 px-3 py-2.5">
                  <p className="text-[10px] uppercase tracking-wide text-app-subtle">{item.label}</p>
                  <p className="mt-0.5 text-lg font-bold text-app-text">{item.value ?? '—'}</p>
                </div>
              ))}
            </div>
          </Card>

          <Alert tone="warning" title="Synthetic demonstration data">
            All fleet, driver, trip, station and financial records are synthetic demo data. They do not represent a real company's operations.
            The Luanda–Huambo corridor uses real OSRM road geometry, but travel times and consumption are planning estimates.
          </Alert>

          <Alert tone="info" title="Hydrogen disclosure">
            Hydrogen is measured and priced in kilograms, never litres. No hydrogen station in this dataset is confirmed operational:
            proposed and simulated stations are planning assumptions. Tank-to-wheel (TTW) and well-to-wheel (WTW) emissions are reported separately.
          </Alert>

          <Card className="p-5">
            <SectionHeading title="Authentication & persistence" description="How this prototype stores data" />
            <ul className="space-y-1.5">
              {[
                'Authentication uses a local JWT with bcrypt password hashing for the demo — not Supabase Auth.',
                'Operational data is persisted to a local JSON file in the API. Supabase migrations and RLS policies are provided as a separate production path.',
                'The Supabase service-role key is never shipped to the browser.',
                'No live third-party integrations (telematics, fuel cards or hydrogen suppliers) are connected.',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2 text-[11.5px] leading-relaxed text-app-muted">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-emerald" />
                  {item}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      ) : null}
    </div>
  );
}

function OrganisationPanel({
  organisation,
  canEdit,
  loading,
  onSaved,
}: {
  organisation: { id: string; name: string; industry: string; currency: string; timezone: string; country: string; plan: string } | undefined;
  canEdit: boolean;
  loading: boolean;
  onSaved: () => void;
}) {
  const { success, error: toastError } = useToast();
  const { register, handleSubmit, reset } = useForm<OrganisationFormValues>({
    defaultValues: {
      name: organisation?.name ?? '',
      industry: organisation?.industry ?? '',
      currency: organisation?.currency ?? 'AOA',
      timezone: organisation?.timezone ?? 'Africa/Luanda',
    },
  });

  useEffect(() => {
    if (organisation) {
      reset({
        name: organisation.name,
        industry: organisation.industry,
        currency: organisation.currency,
        timezone: organisation.timezone,
      });
    }
  }, [organisation, reset]);

  const mutation = useMutation({
    mutationFn: (values: OrganisationFormValues) => api.patch('/organizations/current', values),
    onSuccess: () => {
      success('Organisation updated', 'Profile details have been saved.');
      onSaved();
    },
    onError: (error) => toastError('Could not save organisation', error instanceof ApiError ? error.message : 'Try again.'),
  });

  if (loading) return <div className="card p-5"><SkeletonRows rows={5} /></div>;

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_360px]">
      <Card className="p-5">
        <SectionHeading title="Organisation profile" description={canEdit ? 'Update the workspace identity.' : 'Only administrators can edit these details.'} />
        <form className="grid grid-cols-1 gap-3 sm:grid-cols-2" onSubmit={handleSubmit((values) => mutation.mutate(values))}>
          <div className="sm:col-span-2">
            <Field label="Organisation name" required>
              <Input {...register('name', { required: true })} disabled={!canEdit} />
            </Field>
          </div>
          <Field label="Industry">
            <Input {...register('industry')} disabled={!canEdit} />
          </Field>
          <Field label="Currency" hint="ISO 4217 code">
            <Input {...register('currency')} disabled={!canEdit} maxLength={3} />
          </Field>
          <Field label="Timezone">
            <Input {...register('timezone')} disabled={!canEdit} />
          </Field>
          <div className="flex items-end justify-end sm:col-span-2">
            {canEdit ? (
              <Button type="submit" loading={mutation.isPending} icon={<Building2 className="h-4 w-4" />}>Save profile</Button>
            ) : (
              <Badge tone="neutral">Read-only</Badge>
            )}
          </div>
        </form>
      </Card>

      <Card className="p-4">
        <SectionHeading title="Workspace" />
        <dl className="space-y-2 text-[11px]">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-app-subtle">Plan</dt>
            <dd className="font-semibold text-app-text">{organisation ? titleCase(organisation.plan) : '—'}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-app-subtle">Country</dt>
            <dd className="font-semibold text-app-text">{organisation?.country ?? '—'}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-app-subtle">Currency</dt>
            <dd className="font-semibold text-app-text">{organisation?.currency ?? '—'}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-app-subtle">Timezone</dt>
            <dd className="font-semibold text-app-text">{organisation?.timezone ?? '—'}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-app-subtle">Organisation ID</dt>
            <dd className="truncate font-mono text-[10px] text-app-muted">{organisation?.id ?? '—'}</dd>
          </div>
        </dl>
        <Alert tone="info" className="mt-3">
          Organisation changes affect labelling only in this demo; they do not provision infrastructure.
        </Alert>
      </Card>
    </div>
  );
}

function PreferencesPanel() {
  const { theme, setTheme } = useTheme();
  const { user } = useAuth();

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <Card className="p-5">
        <SectionHeading title="Appearance" description="Light theme is the default; dark mode is optional." />
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`rounded-xl border p-4 text-left transition ${theme === 'light' ? 'border-brand-teal/60 bg-brand-teal-50/60 dark:bg-brand-teal/10' : 'border-app-border hover:bg-app-panel-2'}`}
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-app-text"><Sun className="h-4 w-4 text-warning" /> Light</span>
            <span className="mt-1 block text-[11px] text-app-muted">Bright, enterprise-default palette.</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`rounded-xl border p-4 text-left transition ${theme === 'dark' ? 'border-brand-teal/60 bg-brand-teal-50/60 dark:bg-brand-teal/10' : 'border-app-border hover:bg-app-panel-2'}`}
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-app-text"><Moon className="h-4 w-4 text-brand-teal" /> Dark</span>
            <span className="mt-1 block text-[11px] text-app-muted">Reduced-glare control-room theme.</span>
          </button>
        </div>
      </Card>

      <Card className="p-5">
        <SectionHeading title="Your account" description="Signed-in demonstration user" />
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-navy text-sm font-bold text-white dark:bg-brand-teal dark:text-brand-navy">
            {initials(user?.fullName)}
          </span>
          <div>
            <p className="text-sm font-bold text-app-text">{user?.fullName ?? '—'}</p>
            <p className="text-[11px] text-app-muted">{user?.email ?? '—'}</p>
          </div>
        </div>
        <dl className="mt-4 space-y-2 text-[11px]">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-app-subtle">Role</dt>
            <dd className="font-semibold text-app-text">{user ? roleLabel(user.role) : '—'}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-app-subtle">Job title</dt>
            <dd className="font-semibold text-app-text">{user?.jobTitle ?? '—'}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-app-subtle">Organisation</dt>
            <dd className="font-semibold text-app-text">{user?.organizationId ?? '—'}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-app-subtle">Status</dt>
            <dd><StatusBadge status={user?.active ? 'active' : 'archived'} label={user?.active ? 'Active' : 'Inactive'} /></dd>
          </div>
        </dl>
        <Alert tone="info" className="mt-4">
          Sign out and back in from the top-right menu to refresh your session.
        </Alert>
      </Card>
    </div>
  );
}

function UserModal({
  open,
  member,
  onClose,
  onSaved,
}: {
  open: boolean;
  member: SafeUser | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { success, error: toastError } = useToast();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<UserFormValues>({
    defaultValues: {
      fullName: member?.fullName ?? '',
      email: member?.email ?? '',
      password: '',
      role: member?.role ?? 'viewer',
      jobTitle: member?.jobTitle ?? '',
      active: member?.active ?? true,
    },
  });

  const mutation = useMutation({
    mutationFn: (values: UserFormValues) => {
      if (member) {
        return api.patch(`/users/${member.id}`, {
          role: values.role,
          jobTitle: values.jobTitle || undefined,
          active: values.active,
        });
      }
      return api.post('/users', {
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        role: values.role,
        jobTitle: values.jobTitle || undefined,
      });
    },
    onSuccess: () => {
      success(member ? 'User updated' : 'User added', 'The workspace team has been updated.');
      onSaved();
    },
    onError: (error) => toastError('Could not save user', error instanceof ApiError ? error.message : 'Try again.'),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={member ? 'Edit user' : 'Add user'}
      description={member ? member.email : 'Create a demonstration workspace account.'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button form="user-form" type="submit" loading={mutation.isPending}>{member ? 'Save changes' : 'Add user'}</Button>
        </>
      }
    >
      <form id="user-form" className="grid grid-cols-1 gap-3 sm:grid-cols-2" onSubmit={handleSubmit((values) => mutation.mutate(values))}>
        {!member ? (
          <>
            <div className="sm:col-span-2">
              <Field label="Full name" required error={errors.fullName?.message}>
                <Input {...register('fullName', { required: 'Name is required', minLength: { value: 2, message: 'At least 2 characters' } })} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Email" required error={errors.email?.message}>
                <Input type="email" {...register('email', { required: 'Email is required' })} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Temporary password" required hint="At least 8 characters" error={errors.password?.message}>
                <Input type="password" {...register('password', { required: 'Password is required', minLength: { value: 8, message: 'At least 8 characters' } })} />
              </Field>
            </div>
          </>
        ) : null}
        <Field label="Role" required>
          <Select {...register('role')}>
            {ROLES.map((role) => <option key={role} value={role}>{roleLabel(role)}</option>)}
          </Select>
        </Field>
        <Field label="Job title">
          <Input {...register('jobTitle')} placeholder="e.g. Corridor planner" />
        </Field>
        {member ? (
          <div className="sm:col-span-2">
            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-app-border px-3 py-2.5">
              <input type="checkbox" className="h-4 w-4 rounded border-app-border accent-brand-teal" {...register('active')} />
              <span>
                <span className="block text-sm font-medium text-app-text">Active account</span>
                <span className="block text-xs text-app-muted">Inactive accounts cannot sign in.</span>
              </span>
            </label>
          </div>
        ) : null}
        <div className="sm:col-span-2">
          <Alert tone="warning">
            Demo accounts share a known password. Never use these credentials for production data.
          </Alert>
        </div>
      </form>
    </Modal>
  );
}
