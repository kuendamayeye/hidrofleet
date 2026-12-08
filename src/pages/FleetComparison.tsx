import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpRight,
  CircleDollarSign,
  Fuel,
  Leaf,
  SlidersHorizontal,
  TrendingUp,
  Truck,
  Zap,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useFleetComparison } from '../lib/hooks';
import { useToast } from '../lib/toast';
import { canManageEnergy, fmtAoa, fmtAoaCompact, fmtCo2, fmtKg, fmtKm, fmtNumber, fmtPct } from '../lib/format';
import {
  Alert,
  Badge,
  Button,
  Card,
  Field,
  Input,
  Modal,
  PageHeader,
  SectionHeading,
  SkeletonRows,
  StatCard,
  TableShell,
  ProgressBar,
} from '../components/ui';
import { ChartCard, SeriesChart } from '../components/charts';

interface ComparisonForm {
  fleetSize: number;
  tripsPerWeek: number;
  distanceKm: number;
  cargoWeightT: number;
  workingWeeksPerYear: number;
  dieselConsumptionL100km: number;
  hydrogenConsumptionKg100km: number;
  dieselPriceAoaPerL: number;
  hydrogenPriceAoaPerKg: number;
  stationDailyCapacityKg: number;
  truckRangeKm: number;
}

const DEFAULT_FORM: ComparisonForm = {
  fleetSize: 18,
  tripsPerWeek: 3,
  distanceKm: 604.8,
  cargoWeightT: 30,
  workingWeeksPerYear: 48,
  dieselConsumptionL100km: 34.5,
  hydrogenConsumptionKg100km: 7.5,
  dieselPriceAoaPerL: 265,
  hydrogenPriceAoaPerKg: 6500,
  stationDailyCapacityKg: 400,
  truckRangeKm: 500,
};

export function FleetComparisonPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { success, error: toastError } = useToast();
  const [form, setForm] = useState<ComparisonForm>(DEFAULT_FORM);
  const [params, setParams] = useState<Record<string, string | number | boolean>>({ ...DEFAULT_FORM, returnJourney: true });
  const [saveOpen, setSaveOpen] = useState(false);

  const comparisonQuery = useFleetComparison(params);
  const data = comparisonQuery.data;

  const update = (key: keyof ComparisonForm, value: number) => setForm((current) => ({ ...current, [key]: value }));

  const apply = () => setParams({ ...form, returnJourney: true } as unknown as Record<string, string | number | boolean>);

  const scenarios = data?.result.scenarios ?? [];
  const baseline = scenarios.find((scenario) => scenario.adoptionPct === 0) ?? scenarios[0];
  const full = scenarios[scenarios.length - 1];
  const chartData = scenarios.map((scenario) => ({
    label: `${scenario.adoptionPct}%`,
    annualCost: scenario.annual.totalCostAoa,
    costDelta: scenario.annualCostDeltaVsDieselAoa,
    co2AvoidedTtw: scenario.co2AvoidedTtwKg,
    co2AvoidedWtw: scenario.co2AvoidedWtwKg,
    hydrogenDemand: scenario.annual.hydrogenDemandKg,
    stations: scenario.stationsForDemand,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Hydrogen planning · fleet economics"
        title="Fleet Comparison"
        description="Compare fleet-level diesel operation with hydrogen adoption scenarios across annual cost, energy demand and emissions. Planning estimates from synthetic operational assumptions."
        actions={
          <Button variant="outline" icon={<TrendingUp className="h-4 w-4" />} onClick={() => navigate('/transition')}>
            Transition plan
          </Button>
        }
      />

      <Card className="p-4">
        <div className="flex items-start justify-between gap-3">
          <SectionHeading title="Scenario inputs" description="Adjust the planning assumptions, then apply to recalculate." />
          <Badge tone="teal">{fmtNumber(form.fleetSize)} vehicles</Badge>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Field label="Fleet size"><Input type="number" min={1} value={form.fleetSize} onChange={(e) => update('fleetSize', Number(e.target.value))} /></Field>
          <Field label="Trips / truck / week"><Input type="number" min={0.1} step={0.5} value={form.tripsPerWeek} onChange={(e) => update('tripsPerWeek', Number(e.target.value))} /></Field>
          <Field label="Corridor distance (km)"><Input type="number" min={1} step={0.1} value={form.distanceKm} onChange={(e) => update('distanceKm', Number(e.target.value))} /></Field>
          <Field label="Cargo (t)"><Input type="number" min={0.1} step={0.5} value={form.cargoWeightT} onChange={(e) => update('cargoWeightT', Number(e.target.value))} /></Field>
          <Field label="Working weeks / year"><Input type="number" min={1} max={52} value={form.workingWeeksPerYear} onChange={(e) => update('workingWeeksPerYear', Number(e.target.value))} /></Field>
          <Field label="Station capacity (kg/day)"><Input type="number" min={1} value={form.stationDailyCapacityKg} onChange={(e) => update('stationDailyCapacityKg', Number(e.target.value))} /></Field>
          <Field label="Diesel use (L/100 km)"><Input type="number" min={1} step={0.1} value={form.dieselConsumptionL100km} onChange={(e) => update('dieselConsumptionL100km', Number(e.target.value))} /></Field>
          <Field label="H₂ use (kg/100 km)"><Input type="number" min={0.1} step={0.1} value={form.hydrogenConsumptionKg100km} onChange={(e) => update('hydrogenConsumptionKg100km', Number(e.target.value))} /></Field>
          <Field label="Diesel price (AOA/L)"><Input type="number" min={0} step={0.01} value={form.dieselPriceAoaPerL} onChange={(e) => update('dieselPriceAoaPerL', Number(e.target.value))} /></Field>
          <Field label="Hydrogen price (AOA/kg)"><Input type="number" min={0} step={1} value={form.hydrogenPriceAoaPerKg} onChange={(e) => update('hydrogenPriceAoaPerKg', Number(e.target.value))} /></Field>
          <Field label="Truck range (km)"><Input type="number" min={1} value={form.truckRangeKm} onChange={(e) => update('truckRangeKm', Number(e.target.value))} /></Field>
          <div className="flex items-end">
            <Button className="w-full" icon={<SlidersHorizontal className="h-4 w-4" />} onClick={apply} loading={comparisonQuery.isFetching}>
              Apply
            </Button>
          </div>
        </div>
      </Card>

      {comparisonQuery.isLoading ? (
        <div className="card p-5"><SkeletonRows rows={8} /></div>
      ) : comparisonQuery.isError || !data ? (
        <Alert tone="danger" title="Comparison unavailable">The fleet comparison could not be calculated. Check the inputs and retry.</Alert>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label={`${full?.adoptionPct ?? 100}% adoption cost`} value={fmtAoaCompact(full?.annual.totalCostAoa)} hint={`${full ? fmtAoa(full.annualCostDeltaVsDieselAoa, true) : '—'} vs diesel`} icon={<CircleDollarSign className="h-4 w-4" />} tone="amber" />
            <StatCard label="Annual H₂ demand" value={fmtKg(full?.annual.hydrogenDemandKg, 0)} hint={`${full?.hydrogenVehicles ?? 0} hydrogen trucks`} icon={<Zap className="h-4 w-4" />} tone="emerald" />
            <StatCard label="CO₂ avoided TTW" value={fmtCo2(full?.co2AvoidedTtwKg, true)} hint={`${fmtCo2(full?.co2AvoidedWtwKg, true)} WTW`} icon={<Leaf className="h-4 w-4" />} tone="teal" />
            <StatCard label="Stations for demand" value={fmtNumber(full?.stationsForDemand)} hint={`${full?.stationsForRouteCoverage ?? 0} for route coverage`} icon={<Fuel className="h-4 w-4" />} tone="teal" />
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <ChartCard title="Annual operating cost by adoption" subtitle="Total fleet cost · AOA per year">
              <SeriesChart
                data={chartData}
                xKey="label"
                height={250}
                series={[
                  { key: 'annualCost', label: 'Annual cost (AOA)', kind: 'bar', color: '#20A6A1' },
                ]}
                valueFormatter={(value) => fmtAoa(value, true)}
              />
            </ChartCard>
            <ChartCard title="Emissions avoided by adoption" subtitle="Tank-to-wheel and well-to-wheel · kg CO₂ per year">
              <SeriesChart
                data={chartData}
                xKey="label"
                height={250}
                series={[
                  { key: 'co2AvoidedTtw', label: 'TTW avoided', kind: 'bar', color: '#27AE83' },
                  { key: 'co2AvoidedWtw', label: 'WTW avoided', kind: 'bar', color: '#102A36' },
                ]}
                valueFormatter={(value) => fmtCo2(value, true)}
              />
            </ChartCard>
          </div>

          <Card>
            <div className="flex items-start justify-between border-b border-app-border px-4 py-3">
              <div>
                <h2 className="font-display text-base font-bold text-app-text">Adoption scenarios</h2>
                <p className="mt-0.5 text-xs text-app-muted">Annual results for each hydrogen adoption level</p>
              </div>
              <Badge tone="neutral">Baseline: {fmtAoaCompact(baseline?.annual.totalCostAoa)}/year</Badge>
            </div>
            <TableShell>
              <thead>
                <tr>
                  <th>Adoption</th>
                  <th className="text-right">Diesel</th>
                  <th className="text-right">Hydrogen</th>
                  <th className="text-right">Annual cost</th>
                  <th className="text-right">Δ vs diesel</th>
                  <th className="text-right">H₂ demand</th>
                  <th className="text-right">Diesel avoided</th>
                  <th className="text-right">CO₂ avoided TTW</th>
                  <th className="text-right">Stations</th>
                </tr>
              </thead>
              <tbody>
                {scenarios.map((scenario) => (
                  <tr key={scenario.adoptionPct}>
                    <td>
                      <div className="flex items-center gap-2">
                        <span className="w-10 text-xs font-bold text-app-text">{scenario.adoptionPct}%</span>
                        <div className="w-16"><ProgressBar value={scenario.adoptionPct} tone="emerald" /></div>
                      </div>
                    </td>
                    <td className="text-right text-xs">{fmtNumber(scenario.dieselVehicles)}</td>
                    <td className="text-right text-xs">{fmtNumber(scenario.hydrogenVehicles)}</td>
                    <td className="whitespace-nowrap text-right text-xs">{fmtAoa(scenario.annual.totalCostAoa)}</td>
                    <td className={`whitespace-nowrap text-right text-xs ${scenario.annualCostDeltaVsDieselAoa <= 0 ? 'text-brand-emerald' : 'text-danger'}`}>
                      {scenario.adoptionPct === 0 ? '—' : `${scenario.annualCostDeltaVsDieselAoa > 0 ? '+' : ''}${fmtAoaCompact(scenario.annualCostDeltaVsDieselAoa)}`}
                    </td>
                    <td className="whitespace-nowrap text-right text-xs">{fmtKg(scenario.annual.hydrogenDemandKg, 0)}</td>
                    <td className="whitespace-nowrap text-right text-xs">{fmtNumber(scenario.annual.dieselAvoidedL)} L</td>
                    <td className="whitespace-nowrap text-right text-xs">{fmtCo2(scenario.co2AvoidedTtwKg, true)}</td>
                    <td className="text-right text-xs">{fmtNumber(scenario.stationsForDemand)}</td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          </Card>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Card className="p-4 xl:col-span-2">
              <SectionHeading title="Reading the comparison" description="What changes as hydrogen adoption increases" />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-app-panel-2 px-3 py-2.5">
                  <p className="text-[10px] uppercase tracking-wide text-app-subtle">Baseline diesel cost</p>
                  <p className="mt-0.5 text-sm font-bold text-app-text">{fmtAoa(data.result.baselineAnnualCostAoa)}</p>
                </div>
                <div className="rounded-xl bg-app-panel-2 px-3 py-2.5">
                  <p className="text-[10px] uppercase tracking-wide text-app-subtle">Baseline CO₂ TTW</p>
                  <p className="mt-0.5 text-sm font-bold text-app-text">{fmtCo2(data.result.baselineAnnualCo2TtwKg, true)}</p>
                </div>
                <div className="rounded-xl bg-app-panel-2 px-3 py-2.5">
                  <p className="text-[10px] uppercase tracking-wide text-app-subtle">H₂ share of distance</p>
                  <p className="mt-0.5 text-sm font-bold text-app-text">{fmtPct(full?.h2ShareOfDistancePct ?? 0)}</p>
                </div>
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-app-muted">
                Higher adoption replaces diesel kilometres with hydrogen operation, reducing tailpipe CO₂ and diesel purchases while increasing hydrogen demand and requiring refuelling coverage. Cost direction depends on the hydrogen price assumption.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge tone="amber">Diesel {fmtNumber(form.dieselPriceAoaPerL)} AOA/L</Badge>
                <Badge tone="emerald">Hydrogen {fmtNumber(form.hydrogenPriceAoaPerKg)} AOA/kg</Badge>
                <Badge tone="neutral">{fmtKm(form.distanceKm)} corridor</Badge>
              </div>
            </Card>

            <Card className="p-4">
              <SectionHeading title="Use this scenario" />
              <div className="space-y-2">
                <Button className="w-full" icon={<TrendingUp className="h-4 w-4" />} onClick={() => navigate('/transition')}>
                  Build transition plan
                </Button>
                <Button className="w-full" variant="outline" icon={<Truck className="h-4 w-4" />} onClick={() => navigate('/simulator')}>
                  Route simulator
                </Button>
                <Button className="w-full" variant="secondary" onClick={() => setSaveOpen(true)} disabled={!canManageEnergy(user?.role)}>
                  Save comparison scenario
                </Button>
                {!canManageEnergy(user?.role) ? <p className="text-[10px] text-app-subtle">Your role can view but cannot save planning scenarios.</p> : null}
              </div>
              <Link to="/insights" className="link mt-3 inline-flex items-center gap-1 text-[11px]">
                Station opportunities <ArrowUpRight className="h-3 w-3" />
              </Link>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="p-4">
              <SectionHeading title="Assumptions" description="Inputs behind the comparison" />
              <div className="space-y-1.5">
                {data.result.assumptions.map((assumption) => (
                  <div key={assumption.label} className="flex items-start justify-between gap-3 rounded-lg bg-app-panel-2 px-3 py-1.5">
                    <span className="text-[11px] text-app-muted">{assumption.label}</span>
                    <span className="text-right text-[11px] font-semibold text-app-text">{assumption.value}</span>
                  </div>
                ))}
              </div>
            </Card>
            <Card className="p-4">
              <SectionHeading title="Warnings" description="Limits of the planning estimate" />
              <div className="space-y-2">
                {data.result.warnings.map((warning) => (
                  <p key={warning} className="rounded-lg border border-warning/30 bg-amber-50/60 px-3 py-2 text-[11px] leading-relaxed text-app-muted dark:bg-warning/10">{warning}</p>
                ))}
              </div>
              <Alert tone="warning" className="mt-3">Hydrogen demand is in kilograms. Proposed stations are not operational and must not be treated as available fuelling.</Alert>
            </Card>
          </div>

          {saveOpen ? (
            <SaveComparisonModal
              open={saveOpen}
              onClose={() => setSaveOpen(false)}
              inputs={comparisonQuery.data?.input ?? { ...form }}
              defaultName={`Fleet comparison — ${form.fleetSize} trucks · ${form.distanceKm} km`}
              onSaved={() => {
                setSaveOpen(false);
                void queryClient.invalidateQueries({ queryKey: ['scenarios'] });
              }}
            />
          ) : null}
        </>
      )}
    </div>
  );
}

function SaveComparisonModal({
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
  const { success, error: toastError } = useToast();
  const [name, setName] = useState(defaultName);
  const mutation = useMutation({
    mutationFn: () => api.post('/simulations/scenarios', { name, kind: 'fleet_comparison', inputs }),
    onSuccess: () => {
      success('Scenario saved', 'The fleet comparison is available in the scenario register.');
      onSaved();
    },
    onError: (error) => toastError('Could not save scenario', error instanceof ApiError ? error.message : 'Try again.'),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Save fleet comparison"
      description="Store the inputs used for this comparison."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={mutation.isPending} onClick={() => mutation.mutate()} disabled={name.trim().length < 3}>Save scenario</Button>
        </>
      }
    >
      <Field label="Scenario name" required>
        <Input value={name} onChange={(event) => setName(event.target.value)} />
      </Field>
      <Alert tone="info" className="mt-3">Saved fleet comparisons are planning scenarios, not committed investment plans.</Alert>
    </Modal>
  );
}
