import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import {
  ArrowUpRight,
  CalendarRange,
  CircleDollarSign,
  Fuel,
  Leaf,
  Save,
  TrendingUp,
  Truck,
  Zap,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useTransitionPlan } from '../lib/hooks';
import { useToast } from '../lib/toast';
import {
  canManageEnergy,
  fmtAoa,
  fmtAoaCompact,
  fmtCo2,
  fmtKg,
  fmtNumber,
  fmtPct,
} from '../lib/format';
import {
  Alert,
  Badge,
  Button,
  Card,
  Field,
  Input,
  Modal,
  PageHeader,
  ProgressBar,
  SectionHeading,
  SkeletonRows,
  StatCard,
  TableShell,
} from '../components/ui';
import { ChartCard, SeriesChart } from '../components/charts';

interface TransitionForm {
  fleetSize: number;
  targetAdoptionPct: number;
  annualKmPerVehicle: number;
  years: number;
  rampYears: number;
}

const DEFAULT_FORM: TransitionForm = {
  fleetSize: 18,
  targetAdoptionPct: 50,
  annualKmPerVehicle: 120000,
  years: 5,
  rampYears: 3,
};

export function TransitionPlanPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { success, error: toastError } = useToast();
  const [form, setForm] = useState<TransitionForm>(DEFAULT_FORM);
  const [params, setParams] = useState<Record<string, number>>({ ...DEFAULT_FORM });
  const [saveOpen, setSaveOpen] = useState(false);

  const planQuery = useTransitionPlan(params);
  const data = planQuery.data;
  const result = data?.result;
  const timeline = result?.timeline ?? [];

  const update = (key: keyof TransitionForm, value: number) => setForm((current) => ({ ...current, [key]: value }));

  const chartData = timeline.map((year) => ({
    label: year.label,
    adoption: year.adoptionPct,
    hydrogenVehicles: year.hydrogenVehicles,
    stations: year.stations,
    investment: year.investmentAoa,
    cumulativeInvestment: year.cumulativeInvestmentAoa,
    cumulativeOpex: year.cumulativeOpexDeltaAoa,
    hydrogenDemand: year.hydrogenDemandKg,
    co2Avoided: year.cumulativeCo2AvoidedTtwKg,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Hydrogen planning · investment pathway"
        title="Transition Plan"
        description="Model a multi-year hydrogen truck and refuelling transition: investment, demand, operating-cost change and avoided emissions. Indicative planning only."
        actions={
          <Button variant="outline" icon={<TrendingUp className="h-4 w-4" />} onClick={() => navigate('/compare')}>
            Fleet comparison
          </Button>
        }
      />

      <Card className="p-4">
        <div className="flex items-start justify-between gap-3">
          <SectionHeading title="Transition assumptions" description="Set the fleet, target adoption and ramp period." />
          <Badge tone="teal">{form.years}-year plan</Badge>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Field label="Fleet size"><Input type="number" min={1} value={form.fleetSize} onChange={(e) => update('fleetSize', Number(e.target.value))} /></Field>
          <Field label="Target adoption (%)"><Input type="number" min={0} max={100} value={form.targetAdoptionPct} onChange={(e) => update('targetAdoptionPct', Number(e.target.value))} /></Field>
          <Field label="Annual km / vehicle"><Input type="number" min={1000} step={1000} value={form.annualKmPerVehicle} onChange={(e) => update('annualKmPerVehicle', Number(e.target.value))} /></Field>
          <Field label="Plan horizon (years)"><Input type="number" min={1} max={15} value={form.years} onChange={(e) => update('years', Number(e.target.value))} /></Field>
          <Field label="Ramp period (years)"><Input type="number" min={1} max={15} value={form.rampYears} onChange={(e) => update('rampYears', Number(e.target.value))} /></Field>
          <div className="flex items-end">
            <Button className="w-full" icon={<CalendarRange className="h-4 w-4" />} onClick={() => setParams({ ...form })} loading={planQuery.isFetching}>
              Recalculate
            </Button>
          </div>
        </div>
      </Card>

      {planQuery.isLoading ? (
        <div className="card p-5"><SkeletonRows rows={8} /></div>
      ) : planQuery.isError || !result ? (
        <Alert tone="danger" title="Transition plan unavailable">The plan could not be calculated. Check the inputs and retry.</Alert>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Hydrogen trucks" value={fmtNumber(result.totalHydrogenVehicles)} hint={`${fmtPct(result.finalAdoptionPct)} of fleet`} icon={<Truck className="h-4 w-4" />} tone="emerald" />
            <StatCard label="Total investment" value={fmtAoaCompact(result.totalInvestmentAoa)} hint="Trucks + stations" icon={<CircleDollarSign className="h-4 w-4" />} tone="teal" />
            <StatCard label="Annual H₂ demand" value={fmtKg(result.annualHydrogenDemandKg, 0)} hint={`${fmtNumber(result.annualDieselAvoidedL)} L diesel avoided`} icon={<Zap className="h-4 w-4" />} tone="emerald" />
            <StatCard label="CO₂ avoided TTW" value={fmtCo2(result.annualCo2AvoidedTtwKg, true)} hint={`${fmtCo2(result.annualCo2AvoidedWtwKg, true)} WTW`} icon={<Leaf className="h-4 w-4" />} tone="teal" />
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Card className="p-4">
              <SectionHeading title="Payback" description="Simple planning payback on operating-cost savings" />
              <p className="font-display text-3xl font-bold text-app-text">
                {result.paybackYears === null ? 'Not within plan' : `${fmtNumber(result.paybackYears, 1)} years`}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-app-muted">
                Annual operating-cost change is {fmtAoa(result.annualOpexDeltaAoa)} versus diesel. A positive value means higher operating cost under the current hydrogen price assumption.
              </p>
              <div className="mt-3">
                <Badge tone={result.annualOpexDeltaAoa <= 0 ? 'emerald' : 'amber'}>
                  {result.annualOpexDeltaAoa <= 0 ? 'Operating saving' : 'Operating premium'}
                </Badge>
              </div>
            </Card>
            <ChartCard title="Adoption and stations" subtitle="Share of hydrogen trucks and cumulative stations" className="xl:col-span-2">
              <SeriesChart
                data={chartData}
                xKey="label"
                height={230}
                series={[
                  { key: 'adoption', label: 'Adoption %', kind: 'line', color: '#20A6A1' },
                  { key: 'stations', label: 'Stations', kind: 'bar', color: '#27AE83' },
                ]}
                valueFormatter={(value) => fmtNumber(value, 0)}
              />
            </ChartCard>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <ChartCard title="Investment profile" subtitle="Annual and cumulative capital · AOA">
              <SeriesChart
                data={chartData}
                xKey="label"
                height={250}
                series={[
                  { key: 'investment', label: 'Annual investment', kind: 'bar', color: '#D97706' },
                  { key: 'cumulativeInvestment', label: 'Cumulative investment', kind: 'line', color: '#102A36' },
                ]}
                valueFormatter={(value) => fmtAoa(value, true)}
              />
            </ChartCard>
            <ChartCard title="Cumulative impact" subtitle="Cumulative opex delta and CO₂ avoided">
              <SeriesChart
                data={chartData}
                xKey="label"
                height={250}
                series={[
                  { key: 'cumulativeOpex', label: 'Cumulative opex delta (AOA)', kind: 'bar', color: '#D97706' },
                  { key: 'co2Avoided', label: 'Cumulative CO₂ avoided (kg)', kind: 'line', color: '#27AE83' },
                ]}
                valueFormatter={(value) => fmtNumber(value, 0)}
              />
            </ChartCard>
          </div>

          <Card>
            <div className="flex items-start justify-between border-b border-app-border px-4 py-3">
              <div>
                <h2 className="font-display text-base font-bold text-app-text">Year-by-year pathway</h2>
                <p className="mt-0.5 text-xs text-app-muted">Ramp from current fleet to the target adoption</p>
              </div>
              <Button size="sm" variant="outline" icon={<Save className="h-3.5 w-3.5" />} onClick={() => setSaveOpen(true)} disabled={!canManageEnergy(user?.role)}>
                Save plan
              </Button>
            </div>
            <TableShell>
              <thead>
                <tr>
                  <th>Year</th>
                  <th className="text-right">Adoption</th>
                  <th className="text-right">H₂ trucks</th>
                  <th className="text-right">New trucks</th>
                  <th className="text-right">New stations</th>
                  <th className="text-right">Investment</th>
                  <th className="text-right">Cumulative</th>
                  <th className="text-right">H₂ demand</th>
                  <th className="text-right">CO₂ avoided</th>
                </tr>
              </thead>
              <tbody>
                {timeline.map((year) => (
                  <tr key={year.year}>
                    <td className="text-xs font-semibold">{year.label}</td>
                    <td className="text-right text-xs">
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-14"><ProgressBar value={year.adoptionPct} tone="emerald" /></div>
                        <span className="w-9 text-right">{fmtPct(year.adoptionPct, 1)}</span>
                      </div>
                    </td>
                    <td className="text-right text-xs">{fmtNumber(year.hydrogenVehicles)}</td>
                    <td className="text-right text-xs">{fmtNumber(year.newHydrogenVehicles)}</td>
                    <td className="text-right text-xs">{fmtNumber(year.newStations)}</td>
                    <td className="whitespace-nowrap text-right text-xs">{fmtAoa(year.investmentAoa)}</td>
                    <td className="whitespace-nowrap text-right text-xs">{fmtAoa(year.cumulativeInvestmentAoa)}</td>
                    <td className="whitespace-nowrap text-right text-xs">{fmtKg(year.hydrogenDemandKg, 0)}</td>
                    <td className="whitespace-nowrap text-right text-xs">{fmtCo2(year.co2AvoidedTtwKg, true)}</td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          </Card>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="p-4">
              <SectionHeading title="Assumptions" description="Capital and operating inputs" />
              <div className="space-y-1.5">
                {result.assumptions.map((assumption) => (
                  <div key={assumption.label} className="flex items-start justify-between gap-3 rounded-lg bg-app-panel-2 px-3 py-1.5">
                    <span className="text-[11px] text-app-muted">{assumption.label}</span>
                    <span className="text-right text-[11px] font-semibold text-app-text">{assumption.value}</span>
                  </div>
                ))}
              </div>
            </Card>
            <Card className="p-4">
              <SectionHeading title="Warnings" description="Important limits" />
              <div className="space-y-2">
                {result.warnings.map((warning) => (
                  <p key={warning} className="rounded-lg border border-warning/30 bg-amber-50/60 px-3 py-2 text-[11px] leading-relaxed text-app-muted dark:bg-warning/10">{warning}</p>
                ))}
              </div>
              <Alert tone="warning" className="mt-3">
                Transition economics are indicative and do not constitute an investment case. Hydrogen infrastructure is proposed, not operational.
              </Alert>
            </Card>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-app-border bg-app-panel px-4 py-3">
            <div>
              <p className="text-xs font-semibold text-app-text">Continue the planning workflow</p>
              <p className="text-[11px] text-app-muted">Validate corridor refuelling coverage before committing to adoption.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" icon={<Fuel className="h-3.5 w-3.5" />} onClick={() => navigate('/infrastructure')}>Infrastructure</Button>
              <Button size="sm" icon={<ArrowUpRight className="h-3.5 w-3.5" />} onClick={() => navigate('/reports')}>Generate report</Button>
            </div>
          </div>

          {saveOpen ? (
            <SaveTransitionModal
              open={saveOpen}
              onClose={() => setSaveOpen(false)}
              inputs={data?.input ?? { ...form }}
              defaultName={`Transition plan — ${form.targetAdoptionPct}% adoption over ${form.years} years`}
              onSaved={() => {
                setSaveOpen(false);
                success('Transition plan saved', 'The scenario is available in the scenario register.');
              }}
            />
          ) : null}
        </>
      )}
    </div>
  );
}

function SaveTransitionModal({
  open,
  onClose,
  inputs,
  defaultName,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  inputs: Record<string, unknown>;
  defaultName: string;
  onSaved: () => void;
}) {
  const { error: toastError } = useToast();
  const [name, setName] = useState(defaultName);
  const mutation = useMutation({
    mutationFn: () => api.post('/simulations/scenarios', { name, kind: 'transition_plan', inputs }),
    onSuccess: () => onSaved(),
    onError: (error) => toastError('Could not save plan', error instanceof ApiError ? error.message : 'Try again.'),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Save transition plan"
      description="Store the assumptions used for this pathway."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={mutation.isPending} onClick={() => mutation.mutate()} disabled={name.trim().length < 3}>Save plan</Button>
        </>
      }
    >
      <Field label="Scenario name" required>
        <Input value={name} onChange={(event) => setName(event.target.value)} />
      </Field>
      <Alert tone="info" className="mt-3">Saved plans are demonstration scenarios, not approved capital plans.</Alert>
    </Modal>
  );
}
