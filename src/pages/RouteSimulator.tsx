import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CircleDollarSign,
  ClipboardCheck,
  Download,
  FlaskConical,
  Fuel,
  Gauge,
  Leaf,
  MapPin,
  Package,
  Save,
  ShieldAlert,
  Truck,
  Zap,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import {
  useMetaOptions,
  useRoutes,
  useSimulationDefaults,
  useStations,
  useStationOpportunities,
} from '../lib/hooks';
import { useToast } from '../lib/toast';
import {
  canManageEnergy,
  fmtAoa,
  fmtAoaCompact,
  fmtCo2,
  fmtKg,
  fmtKm,
  fmtNumber,
  fmtPct,
  titleCase,
} from '../lib/format';
import type {
  Feasibility,
  SimulationInput,
  SimulationResult,
} from '../lib/types';
import {
  Alert,
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  EnergyBadge,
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
import { MapView } from '../components/MapView';

type Step = 1 | 2 | 3 | 4;

const STEPS: { id: Step; label: string; hint: string }[] = [
  { id: 1, label: 'Route & truck', hint: 'Corridor and heavy vehicle' },
  { id: 2, label: 'Cargo & energy', hint: 'Payload and assumptions' },
  { id: 3, label: 'Conditions', hint: 'Road, terrain and driving' },
  { id: 4, label: 'Results', hint: 'Diesel vs hydrogen' },
];

const ROAD_CONDITIONS = ['good', 'moderate', 'poor'] as const;
const TRAFFIC = ['low', 'medium', 'high'] as const;
const TERRAIN = ['flat', 'rolling', 'mountainous'] as const;
const WEATHER = ['clear', 'rain', 'heavy_rain', 'wind'] as const;
const BEHAVIOUR = ['eco', 'normal', 'aggressive'] as const;
const MAINTENANCE = ['good', 'fair', 'poor'] as const;

interface Comparison {
  diesel: SimulationResult;
  hydrogen: SimulationResult;
}

export function RouteSimulatorPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { success, error: toastError } = useToast();
  const optionsQuery = useMetaOptions();
  const geometryQuery = useRoutes();
  const hydrogenStationsQuery = useStations({ energyType: 'hydrogen' });

  const [vehicleId, setVehicleId] = useState('veh_001');
  const [routeId, setRouteId] = useState('rte_luanda_huambo');
  const [step, setStep] = useState<Step>(1);
  const [maxStep, setMaxStep] = useState<Step>(1);
  const [input, setInput] = useState<SimulationInput | null>(null);
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [feasibility, setFeasibility] = useState<Feasibility | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);

  const defaultsQuery = useSimulationDefaults({ vehicleId, routeId });

  useEffect(() => {
    if (defaultsQuery.data) {
      setInput(defaultsQuery.data.input);
      setComparison(null);
      setFeasibility(null);
      setStep(1);
      setMaxStep(1);
    }
  }, [defaultsQuery.data]);

  const options = optionsQuery.data;
  const vehicles = useMemo(
    () => [...(options?.vehicles ?? [])].sort((a, b) => b.maxPayloadT - a.maxPayloadT || a.code.localeCompare(b.code)),
    [options],
  );
  const selectedVehicle = vehicles.find((vehicle) => vehicle.id === vehicleId);
  const selectedRouteMeta = options?.routes.find((route) => route.id === routeId);
  const selectedRoute = geometryQuery.data?.find((route) => route.id === routeId);
  const usableRangeKm = comparison
    ? Math.max(60, Math.round(comparison.hydrogen.energy.rangeKm * (1 - input!.energy.reservePct / 100)))
    : 380;
  const opportunitiesQuery = useStationOpportunities(usableRangeKm);

  const update = <K extends keyof SimulationInput>(section: K, values: Partial<SimulationInput[K]>) => {
    setInput((current) => (current ? { ...current, [section]: { ...current[section], ...values } } : current));
  };

  const payloadOk = input ? input.cargo.weightT <= input.vehicle.payloadCapacityT : false;

  const runMutation = useMutation({
    mutationFn: async () => {
      if (!input) throw new Error('Simulation inputs are not ready.');
      if (input.cargo.weightT > input.vehicle.payloadCapacityT) {
        throw new Error(`Cargo ${input.cargo.weightT} t exceeds the selected truck payload of ${input.vehicle.payloadCapacityT} t.`);
      }
      const dieselInput: SimulationInput = {
        ...input,
        vehicle: {
          ...input.vehicle,
          powertrain: 'diesel',
          dieselConsumptionL100km: input.vehicle.dieselConsumptionL100km || 31.5,
          dieselTankL: input.vehicle.dieselTankL || 600,
          maxRangeKm: input.vehicle.dieselTankL
            ? Math.round(((input.vehicle.dieselTankL || 600) / (input.vehicle.dieselConsumptionL100km || 31.5)) * 100 * 0.9)
            : 1905,
        },
      };
      const hydrogenInput: SimulationInput = {
        ...input,
        vehicle: {
          ...input.vehicle,
          powertrain: 'hydrogen',
          hydrogenConsumptionKg100km: input.vehicle.hydrogenConsumptionKg100km || 7.2,
          hydrogenTankKg: input.vehicle.hydrogenTankKg || 45,
          maxRangeKm: input.vehicle.hydrogenTankKg
            ? Math.round(((input.vehicle.hydrogenTankKg || 45) / (input.vehicle.hydrogenConsumptionKg100km || 7.2)) * 100 * 0.9)
            : 500,
        },
      };
      const [diesel, hydrogen, feas] = await Promise.all([
        api.post<{ input: SimulationInput; result: SimulationResult }>('/simulations/calculate', { input: dieselInput }),
        api.post<{ input: SimulationInput; result: SimulationResult }>('/simulations/calculate', { input: hydrogenInput }),
        api.post<Feasibility>('/energy-stations/feasibility', {
          routeId,
          tankKg: hydrogenInput.vehicle.hydrogenTankKg || 45,
          consumptionKg100km: hydrogenInput.vehicle.hydrogenConsumptionKg100km || 7.2,
          startLevelPct: input.energy.hydrogenInitialLevelPct,
          reservePct: input.energy.reservePct,
          rangeKm: hydrogenInput.vehicle.maxRangeKm,
          includeProposed: true,
        }),
      ]);
      return { diesel: diesel.result, hydrogen: hydrogen.result, feasibility: feas };
    },
    onSuccess: (data) => {
      setComparison({ diesel: data.diesel, hydrogen: data.hydrogen });
      setFeasibility(data.feasibility);
      setStep(4);
      setMaxStep(4);
      success('Simulation complete', 'Diesel and hydrogen results are ready, including corridor refuelling coverage.');
    },
    onError: (error) =>
      toastError('Simulation failed', error instanceof ApiError || error instanceof Error ? error.message : 'Try again.'),
  });

  if (optionsQuery.isLoading || defaultsQuery.isLoading || !input) {
    return (
      <div>
        <PageHeader title="Route Simulator" description="Loading vehicle and corridor defaults…" />
        <div className="card p-5"><SkeletonRows rows={10} /></div>
      </div>
    );
  }

  if (optionsQuery.isError || defaultsQuery.isError) {
    return (
      <div>
        <PageHeader title="Route Simulator" />
        <EmptyState
          title="Simulation defaults could not be loaded"
          description="Confirm the API is running and retry."
          action={<Button onClick={() => void defaultsQuery.refetch()}>Retry</Button>}
        />
      </div>
    );
  }

  const routes = options?.routes ?? [];
  const dieselVehicle = comparison?.diesel;
  const hydrogenVehicle = comparison?.hydrogen;
  const totalDistance = comparison ? comparison.hydrogen.transport.totalDistanceKm : 0;

  const costChart = comparison
    ? [
        {
          label: 'Diesel',
          energy: comparison.diesel.financial.energy,
          maintenance: comparison.diesel.financial.maintenance,
          driver: comparison.diesel.financial.driver,
          routeExpenses: comparison.diesel.financial.routeExpenses,
          loading: comparison.diesel.financial.loading,
          other: comparison.diesel.financial.other,
        },
        {
          label: 'Hydrogen',
          energy: comparison.hydrogen.financial.energy,
          maintenance: comparison.hydrogen.financial.maintenance,
          driver: comparison.hydrogen.financial.driver,
          routeExpenses: comparison.hydrogen.financial.routeExpenses,
          loading: comparison.hydrogen.financial.loading,
          other: comparison.hydrogen.financial.other,
        },
      ]
    : [];

  const emissionChart = comparison
    ? [
        { label: 'Diesel', ttw: comparison.diesel.environmental.ttwKgCo2, wtw: comparison.diesel.environmental.wtwKgCo2 },
        { label: 'Hydrogen', ttw: comparison.hydrogen.environmental.ttwKgCo2, wtw: comparison.hydrogen.environmental.wtwKgCo2 },
      ]
    : [];

  const goNext = () => {
    if (step === 3) {
      runMutation.mutate();
      return;
    }
    const next = Math.min(4, step + 1) as Step;
    setStep(next);
    setMaxStep((current) => (next > current ? next : current));
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Hydrogen planning · transparent model"
        title="Route Simulator"
        description="Compare diesel and hydrogen fuel-cell operation on a corridor, including refuelling requirements and station opportunities. All energy, cost and emissions values are planning estimates from synthetic data."
        actions={
          <Button variant="outline" icon={<Download className="h-4 w-4" />} onClick={() => navigate('/reports')}>
            Reports
          </Button>
        }
      />

      <Card className="p-3">
        <div className="grid grid-cols-2 gap-1.5 md:grid-cols-4">
          {STEPS.map((item) => {
            const active = step === item.id;
            const complete = item.id < step || item.id <= maxStep;
            return (
              <button
                key={item.id}
                type="button"
                disabled={item.id > maxStep}
                onClick={() => item.id <= maxStep && setStep(item.id)}
                className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-left transition disabled:cursor-not-allowed ${
                  active
                    ? 'border-brand-teal/60 bg-brand-teal-50/70 dark:bg-brand-teal/10'
                    : 'border-app-border hover:bg-app-panel-2 disabled:opacity-45'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                    active
                      ? 'bg-brand-teal text-white'
                      : complete
                        ? 'bg-brand-emerald/15 text-brand-emerald'
                        : 'bg-app-panel-2 text-app-subtle'
                  }`}
                >
                  {complete && !active ? <CheckCircle2 className="h-3.5 w-3.5" /> : item.id}
                </span>
                <span className="min-w-0">
                  <span className="block text-[11.5px] font-semibold text-app-text">{item.label}</span>
                  <span className="block text-[10px] text-app-subtle">{item.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      {step === 1 ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_420px]">
          <Card className="p-5">
            <SectionHeading title="Select the corridor and heavy truck" description="The demo corridor uses real OSRM road geometry between Luanda Port and Huambo." />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Corridor" hint={`${routes.length} saved routes`}>
                <Select value={routeId} onChange={(event) => setRouteId(event.target.value)}>
                  {routes.map((route) => (
                    <option key={route.id} value={route.id}>{route.name} · {fmtKm(route.distanceKm)}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Vehicle" hint={selectedVehicle ? `${selectedVehicle.code} · payload ${selectedVehicle.maxPayloadT} t` : undefined}>
                <Select value={vehicleId} onChange={(event) => setVehicleId(event.target.value)}>
                  {vehicles.map((vehicle) => (
                    <option key={vehicle.id} value={vehicle.id}>
                      {vehicle.code} · {vehicle.manufacturer} {vehicle.model} · {vehicle.maxPayloadT} t · {vehicle.energySource}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Cargo weight (t)" hint="The acceptance scenario uses a 30 t heavy load.">
                <Input
                  type="number"
                  min={0.1}
                  max={input.vehicle.payloadCapacityT}
                  step={0.5}
                  value={input.cargo.weightT}
                  onChange={(event) => update('cargo', { weightT: Number(event.target.value) })}
                />
              </Field>
              <Field label="Trips in this scenario" hint="Multiplies distance, energy and cost.">
                <Input
                  type="number"
                  min={1}
                  step={1}
                  value={input.route.trips}
                  onChange={(event) => update('route', { trips: Math.max(1, Number(event.target.value)) })}
                />
              </Field>
            </div>
            <div className="mt-4 rounded-xl border border-app-border bg-app-panel-2 px-3.5 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-app-text">{selectedRouteMeta?.name ?? 'Saved corridor'}</p>
                  <p className="mt-0.5 text-[11px] text-app-muted">
                    {selectedRouteMeta?.distanceKm ? fmtKm(selectedRouteMeta.distanceKm) : '—'} one-way ·{' '}
                    {selectedRouteMeta?.durationHours ? `${fmtNumber(selectedRouteMeta.durationHours, 1)} h` : '—'} ·{' '}
                    {titleCase(selectedRouteMeta?.source ?? 'demo')} geometry
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={payloadOk ? 'emerald' : 'red'}>{payloadOk ? 'Payload feasible' : 'Over payload'}</Badge>
                  <Badge tone="neutral">{input.vehicle.payloadCapacityT} t capacity</Badge>
                </div>
              </div>
              <div className="mt-2"><ProgressBar value={(input.cargo.weightT / input.vehicle.payloadCapacityT) * 100} tone={payloadOk ? 'emerald' : 'red'} /></div>
            </div>
            {!payloadOk ? (
              <Alert tone="danger" title="Cargo exceeds payload" className="mt-3">
                Reduce the cargo weight or choose a heavier truck before running the simulation.
              </Alert>
            ) : null}
            <div className="mt-4 flex justify-end">
              <Button icon={<ArrowRight className="h-4 w-4" />} onClick={goNext} disabled={!payloadOk}>
                Continue to cargo
              </Button>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <MapView
              routes={geometryQuery.data ?? []}
              locations={options?.locations ?? []}
              stations={(hydrogenStationsQuery.data ?? []).filter((station) => station.status === 'proposed' || station.status === 'simulated')}
              selectedRouteId={routeId}
              height={430}
              showLegend
              fitKey={routeId}
            />
            <div className="border-t border-app-border px-4 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-app-subtle">Corridor note</p>
              <p className="mt-1 text-[11px] leading-relaxed text-app-muted">
                Hydrogen markers shown are proposed or simulated planning sites only. No operational hydrogen station exists on this corridor in the demo dataset.
              </p>
            </div>
          </Card>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_400px]">
          <Card className="p-5">
            <SectionHeading title="Cargo and energy assumptions" description="Hydrogen is always priced and measured per kilogram." />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Cargo category">
                <Select
                  value={input.cargo.category}
                  onChange={(event) => update('cargo', { category: event.target.value })}
                >
                  {(options?.cargoCategories ?? ['General cargo']).map((category) => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Cargo weight (t)">
                <Input
                  type="number"
                  min={0.1}
                  max={input.vehicle.payloadCapacityT}
                  step={0.5}
                  value={input.cargo.weightT}
                  onChange={(event) => update('cargo', { weightT: Number(event.target.value) })}
                />
              </Field>
              <Field label="Loading time (h)">
                <Input type="number" min={0} step={0.5} value={input.cargo.loadingHours} onChange={(event) => update('cargo', { loadingHours: Number(event.target.value) })} />
              </Field>
              <Field label="Unloading time (h)">
                <Input type="number" min={0} step={0.5} value={input.cargo.unloadingHours} onChange={(event) => update('cargo', { unloadingHours: Number(event.target.value) })} />
              </Field>
              <Field label="Diesel price (AOA/L)" hint="Synthetic planning assumption">
                <Input type="number" min={0} step={0.01} value={input.energy.dieselPriceAoaPerL} onChange={(event) => update('energy', { dieselPriceAoaPerL: Number(event.target.value) })} />
              </Field>
              <Field label="Hydrogen price (AOA/kg)" hint="Delivered green H₂ planning assumption">
                <Input type="number" min={0} step={1} value={input.energy.hydrogenPriceAoaPerKg} onChange={(event) => update('energy', { hydrogenPriceAoaPerKg: Number(event.target.value) })} />
              </Field>
              <Field label="Diesel consumption (L/100 km)" hint="At 50% payload before condition factors">
                <Input type="number" min={1} step={0.1} value={input.vehicle.dieselConsumptionL100km || 31.5} onChange={(event) => update('vehicle', { dieselConsumptionL100km: Number(event.target.value) })} />
              </Field>
              <Field label="Hydrogen consumption (kg/100 km)" hint="Fuel-cell heavy truck assumption">
                <Input type="number" min={0.1} step={0.1} value={input.vehicle.hydrogenConsumptionKg100km || 7.2} onChange={(event) => update('vehicle', { hydrogenConsumptionKg100km: Number(event.target.value) })} />
              </Field>
              <Field label="Hydrogen tank (kg)" hint="Usable on-board storage">
                <Input type="number" min={1} step={1} value={input.vehicle.hydrogenTankKg || 45} onChange={(event) => update('vehicle', { hydrogenTankKg: Number(event.target.value) })} />
              </Field>
              <Field label="Reserve (%)" hint="Safety reserve kept at all times">
                <Input type="number" min={0} max={50} step={1} value={input.energy.reservePct} onChange={(event) => update('energy', { reservePct: Number(event.target.value) })} />
              </Field>
              <Field label="Initial hydrogen level (%)">
                <Input type="number" min={0} max={100} step={1} value={input.energy.hydrogenInitialLevelPct} onChange={(event) => update('energy', { hydrogenInitialLevelPct: Number(event.target.value) })} />
              </Field>
              <Field label="Hydrogen pathway">
                <Select value={input.energy.hydrogenPathway} onChange={(event) => update('energy', { hydrogenPathway: event.target.value as SimulationInput['energy']['hydrogenPathway'] })}>
                  <option value="green">Green (renewable electrolysis)</option>
                  <option value="blue">Blue (fossil + CCS)</option>
                  <option value="grey">Grey (fossil)</option>
                </Select>
              </Field>
            </div>
            <div className="mt-3">
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-app-border px-3 py-2.5">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 rounded border-app-border accent-brand-teal"
                  checked={input.cargo.refrigeration}
                  onChange={(event) => update('cargo', { refrigeration: event.target.checked })}
                />
                <span>
                  <span className="block text-sm font-medium text-app-text">Refrigerated cargo</span>
                  <span className="block text-xs text-app-muted">Adds a 3% energy penalty for cooling load.</span>
                </span>
              </label>
            </div>
            <div className="mt-4 flex justify-between">
              <Button variant="ghost" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => setStep(1)}>Back</Button>
              <Button icon={<ArrowRight className="h-4 w-4" />} onClick={goNext}>Continue to conditions</Button>
            </div>
          </Card>

          <Card className="p-5">
            <SectionHeading title="Scenario summary" description="Review before applying operating conditions" />
            <dl className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
              <KeyValue label="Corridor" value={selectedRouteMeta?.name ?? '—'} />
              <KeyValue label="Distance" value={fmtKm(selectedRouteMeta?.distanceKm)} />
              <KeyValue label="Truck" value={`${input.vehicle.name}`} />
              <KeyValue label="Payload capacity" value={`${fmtNumber(input.vehicle.payloadCapacityT)} t`} />
              <KeyValue label="Cargo" value={`${input.cargo.category} · ${input.cargo.weightT} t`} />
              <KeyValue label="Trips" value={fmtNumber(input.route.trips)} />
              <KeyValue label="Diesel" value={`${fmtNumber(input.energy.dieselPriceAoaPerL)} AOA/L`} />
              <KeyValue label="Hydrogen" value={`${fmtNumber(input.energy.hydrogenPriceAoaPerKg)} AOA/kg`} />
            </dl>
            <Divider className="my-4" />
            <Alert tone="info" title="Transparent comparison">
              The same truck, cargo and conditions are evaluated twice: once with a diesel powertrain and once with a hydrogen fuel-cell powertrain. Consumption values are planning assumptions.
            </Alert>
          </Card>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_400px]">
          <Card className="p-5">
            <SectionHeading title="Operating conditions" description="Condition factors are applied deterministically to energy consumption and speed." />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Road condition">
                <Select value={input.conditions.roadCondition} onChange={(event) => update('conditions', { roadCondition: event.target.value as SimulationInput['conditions']['roadCondition'] })}>
                  {ROAD_CONDITIONS.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
                </Select>
              </Field>
              <Field label="Traffic">
                <Select value={input.conditions.traffic} onChange={(event) => update('conditions', { traffic: event.target.value as SimulationInput['conditions']['traffic'] })}>
                  {TRAFFIC.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
                </Select>
              </Field>
              <Field label="Terrain">
                <Select value={input.conditions.terrain} onChange={(event) => update('conditions', { terrain: event.target.value as SimulationInput['conditions']['terrain'] })}>
                  {TERRAIN.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
                </Select>
              </Field>
              <Field label="Weather">
                <Select value={input.conditions.weather} onChange={(event) => update('conditions', { weather: event.target.value as SimulationInput['conditions']['weather'] })}>
                  {WEATHER.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
                </Select>
              </Field>
              <Field label="Driving behaviour">
                <Select value={input.conditions.drivingBehaviour} onChange={(event) => update('conditions', { drivingBehaviour: event.target.value as SimulationInput['conditions']['drivingBehaviour'] })}>
                  {BEHAVIOUR.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
                </Select>
              </Field>
              <Field label="Vehicle maintenance condition">
                <Select value={input.conditions.maintenanceCondition} onChange={(event) => update('conditions', { maintenanceCondition: event.target.value as SimulationInput['conditions']['maintenanceCondition'] })}>
                  {MAINTENANCE.map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
                </Select>
              </Field>
              <Field label="Average speed (km/h)">
                <Input type="number" min={10} max={120} step={1} value={input.conditions.averageSpeedKmh} onChange={(event) => update('conditions', { averageSpeedKmh: Number(event.target.value) })} />
              </Field>
              <Field label="Rest break (minutes)">
                <Input type="number" min={0} max={240} step={5} value={input.conditions.restBreakMinutes} onChange={(event) => update('conditions', { restBreakMinutes: Number(event.target.value) })} />
              </Field>
            </div>
            <div className="mt-4 flex justify-between">
              <Button variant="ghost" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => setStep(2)}>Back</Button>
              <Button icon={<FlaskConical className="h-4 w-4" />} loading={runMutation.isPending} onClick={() => runMutation.mutate()}>
                Run diesel vs hydrogen simulation
              </Button>
            </div>
          </Card>

          <Card className="p-5">
            <SectionHeading title="Model factors" description="What the conditions change" />
            <div className="space-y-2 text-[11px] leading-relaxed text-app-muted">
              <p><span className="font-semibold text-app-text">Road:</span> poor roads increase consumption and reduce speed.</p>
              <p><span className="font-semibold text-app-text">Terrain:</span> rolling and mountainous profiles raise energy use.</p>
              <p><span className="font-semibold text-app-text">Weather:</span> rain and wind add consumption; heavy rain reduces speed.</p>
              <p><span className="font-semibold text-app-text">Behaviour:</span> eco driving saves fuel; aggressive driving uses more.</p>
              <p><span className="font-semibold text-app-text">Maintenance:</span> poor condition increases consumption.</p>
            </div>
            <Divider className="my-4" />
            <Alert tone="warning" title="Planning estimate">
              This is a rule-based engineering estimate, not a certified vehicle test or a real operating result. Use it to screen options and assumptions.
            </Alert>
          </Card>
        </div>
      ) : null}

      {step === 4 && comparison && hydrogenVehicle && dieselVehicle ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Scenario distance" value={fmtKm(totalDistance)} hint={`${hydrogenVehicle.transport.trips} trip(s)${input.route.returnJourney ? ' · return' : ''}`} icon={<MapPin className="h-4 w-4" />} tone="teal" />
            <StatCard label="Diesel cost" value={fmtAoaCompact(dieselVehicle.financial.total)} hint={`${fmtNumber(dieselVehicle.energy.dieselConsumedL)} L`} icon={<Fuel className="h-4 w-4" />} tone="amber" />
            <StatCard label="Hydrogen cost" value={fmtAoaCompact(hydrogenVehicle.financial.total)} hint={fmtKg(hydrogenVehicle.energy.hydrogenConsumedKg)} icon={<Zap className="h-4 w-4" />} tone="emerald" />
            <StatCard label="TTW CO₂ avoided" value={fmtCo2(hydrogenVehicle.environmental.avoidedTtwKg, true)} hint={`${fmtCo2(hydrogenVehicle.environmental.avoidedWtwKg, true)} WTW`} icon={<Leaf className="h-4 w-4" />} tone="teal" />
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card>
              <div className="border-b border-app-border px-4 py-3">
                <h2 className="font-display text-base font-bold text-app-text">Diesel vs hydrogen</h2>
                <p className="mt-0.5 text-xs text-app-muted">Same truck, cargo, corridor and conditions</p>
              </div>
              <TableShell>
                <thead>
                  <tr><th>Metric</th><th className="text-right">Diesel</th><th className="text-right">Hydrogen</th><th className="text-right">Difference</th></tr>
                </thead>
                <tbody>
                  {[
                    ['Energy consumed', `${fmtNumber(dieselVehicle.energy.dieselConsumedL)} L`, fmtKg(hydrogenVehicle.energy.hydrogenConsumedKg), ''],
                    ['Energy cost', fmtAoa(dieselVehicle.financial.energyCost), fmtAoa(hydrogenVehicle.financial.energyCost), fmtDelta(dieselVehicle.financial.energyCost, hydrogenVehicle.financial.energyCost)],
                    ['Total operating cost', fmtAoa(dieselVehicle.financial.total), fmtAoa(hydrogenVehicle.financial.total), fmtDelta(dieselVehicle.financial.total, hydrogenVehicle.financial.total)],
                    ['Cost per tonne-km', fmtAoa(dieselVehicle.financial.costPerTonneKm), fmtAoa(hydrogenVehicle.financial.costPerTonneKm), ''],
                    ['CO₂ TTW', fmtCo2(dieselVehicle.environmental.ttwKgCo2), fmtCo2(hydrogenVehicle.environmental.ttwKgCo2), ''],
                    ['CO₂ WTW', fmtCo2(dieselVehicle.environmental.wtwKgCo2), fmtCo2(hydrogenVehicle.environmental.wtwKgCo2), ''],
                    ['Journey time', `${fmtNumber(dieselVehicle.transport.totalJourneyHours, 1)} h`, `${fmtNumber(hydrogenVehicle.transport.totalJourneyHours, 1)} h`, ''],
                    ['Refuel stops', fmtNumber(dieselVehicle.energy.refuelStopsTotal), fmtNumber(hydrogenVehicle.energy.refuelStopsTotal), ''],
                  ].map(([label, diesel, hydrogen, diff]) => (
                    <tr key={label}>
                      <td className="text-xs font-medium">{label}</td>
                      <td className="whitespace-nowrap text-right text-xs">{diesel}</td>
                      <td className="whitespace-nowrap text-right text-xs">{hydrogen}</td>
                      <td className="whitespace-nowrap text-right text-[11px] text-app-muted">{diff || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </TableShell>
              <div className="border-t border-app-border px-4 py-3">
                <p className="text-[10px] leading-relaxed text-app-subtle">
                  Hydrogen fuel-cell operation is zero tank-to-wheel CO₂. WTW emissions depend on the selected {titleCase(input.energy.hydrogenPathway)} hydrogen pathway and are not zero. Hydrogen quantities are always in kilograms.
                </p>
              </div>
            </Card>

            <ChartCard title="Cost structure" subtitle="Scenario total cost by component · AOA">
              <SeriesChart
                data={costChart}
                xKey="label"
                height={260}
                stacked
                series={[
                  { key: 'energy', label: 'Energy', color: '#D97706' },
                  { key: 'maintenance', label: 'Maintenance', color: '#20A6A1' },
                  { key: 'driver', label: 'Driver', color: '#102A36' },
                  { key: 'routeExpenses', label: 'Route expenses', color: '#7C3AED' },
                  { key: 'loading', label: 'Loading', color: '#0EA5E9' },
                  { key: 'other', label: 'Other', color: '#64748B' },
                ]}
                valueFormatter={(value) => fmtAoa(value, true)}
              />
            </ChartCard>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <ChartCard title="Emissions comparison" subtitle="Tank-to-wheel vs well-to-wheel · kg CO₂">
              <SeriesChart
                data={emissionChart}
                xKey="label"
                height={240}
                series={[
                  { key: 'ttw', label: 'TTW', color: '#D97706' },
                  { key: 'wtw', label: 'WTW', color: '#20A6A1' },
                ]}
                valueFormatter={(value) => fmtCo2(value)}
              />
            </ChartCard>

            <Card className="p-4">
              <SectionHeading title="Refuelling requirements" description="Hydrogen range, reserve and corridor coverage" />
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-app-panel-2 px-3 py-2.5">
                  <p className="text-[10px] uppercase tracking-wide text-app-subtle">Usable range</p>
                  <p className="text-lg font-bold text-app-text">{fmtKm(usableRangeKm)}</p>
                </div>
                <div className="rounded-xl bg-app-panel-2 px-3 py-2.5">
                  <p className="text-[10px] uppercase tracking-wide text-app-subtle">Refuels required</p>
                  <p className="text-lg font-bold text-app-text">{fmtNumber(feasibility?.refuelsRequired ?? hydrogenVehicle.energy.refuelsRequiredTotal)}</p>
                </div>
                <div className="rounded-xl bg-app-panel-2 px-3 py-2.5">
                  <p className="text-[10px] uppercase tracking-wide text-app-subtle">Tank</p>
                  <p className="text-lg font-bold text-app-text">{fmtKg(input.vehicle.hydrogenTankKg || 45)}</p>
                </div>
                <div className="rounded-xl bg-app-panel-2 px-3 py-2.5">
                  <p className="text-[10px] uppercase tracking-wide text-app-subtle">Reserve</p>
                  <p className="text-lg font-bold text-app-text">{fmtPct(input.energy.reservePct)}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Badge tone={feasibility?.feasibleWithOperational ? 'emerald' : 'red'}>
                  {feasibility?.feasibleWithOperational ? 'Operational coverage' : 'No operational H₂ coverage'}
                </Badge>
                <Badge tone={feasibility?.feasibleWithPlanned ? 'teal' : 'amber'}>
                  {feasibility?.feasibleWithPlanned ? 'Feasible with planned stops' : 'Planned coverage insufficient'}
                </Badge>
              </div>
              {feasibility?.plannedStops.length ? (
                <div className="mt-3 space-y-1.5">
                  {feasibility.plannedStops.map((stop) => (
                    <div key={stop.stationId} className="flex items-center justify-between rounded-lg border border-app-border px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-[11px] font-semibold text-app-text">{stop.name}</p>
                        <p className="text-[10px] text-app-subtle">{fmtKm(stop.km)} from origin · {fmtNumber(stop.distanceFromRouteKm, 1)} km off route</p>
                      </div>
                      <StatusBadge status={stop.status} />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-[11px] text-app-muted">No planned stop is required or available for the current inputs.</p>
              )}
              <Link to="/infrastructure" className="link mt-3 inline-flex items-center gap-1 text-[11px]">
                Review full infrastructure feasibility <ArrowRight className="h-3 w-3" />
              </Link>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_400px]">
            <Card>
              <div className="flex items-center justify-between border-b border-app-border px-4 py-3">
                <div>
                  <h2 className="font-display text-base font-bold text-app-text">Station opportunities</h2>
                  <p className="mt-0.5 text-xs text-app-muted">Coverage gaps for a {fmtKm(usableRangeKm)} usable hydrogen range · screening proposals only</p>
                </div>
                <Badge tone="teal">{opportunitiesQuery.data?.opportunities.length ?? 0} candidates</Badge>
              </div>
              {opportunitiesQuery.isLoading ? (
                <div className="p-4"><SkeletonRows rows={3} /></div>
              ) : opportunitiesQuery.data?.opportunities.length ? (
                <div className="divide-y divide-app-border">
                  {opportunitiesQuery.data.opportunities.slice(0, 4).map((opportunity) => (
                    <div key={opportunity.id} className="px-4 py-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-app-text">{opportunity.nearestTown} · {fmtKm(opportunity.km)}</p>
                          <p className="mt-0.5 text-[10.5px] text-app-muted">{opportunity.routeName}</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Badge tone={opportunity.priority === 'high' ? 'red' : opportunity.priority === 'medium' ? 'amber' : 'slate'}>{titleCase(opportunity.priority)}</Badge>
                          <Badge tone="neutral">{fmtNumber(opportunity.estimatedDailyHydrogenKg)} kg/day</Badge>
                        </div>
                      </div>
                      <p className="mt-1.5 text-[10.5px] leading-relaxed text-app-muted">{opportunity.rationale}</p>
                      <p className="mt-1 text-[10px] leading-relaxed text-app-subtle"><span className="font-semibold text-app-text">Next step: </span>{opportunity.recommendedAction}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4">
                  <EmptyState compact title="No station opportunities returned" description={opportunitiesQuery.data?.notes?.[0] ?? 'No coverage gap was detected for the current usable range.'} icon={<ShieldAlert className="h-5 w-5" />} />
                </div>
              )}
              <div className="border-t border-app-border px-4 py-2.5">
                <Link to="/insights" className="link inline-flex items-center gap-1 text-[11px]">Open insights <ArrowRight className="h-3 w-3" /></Link>
              </div>
            </Card>

            <Card className="p-4">
              <SectionHeading title="Save this scenario" description="Persist inputs and results to the demo workspace" />
              <p className="text-[11px] leading-relaxed text-app-muted">
                Saving stores the hydrogen simulation input and computed result. You can reuse the assumptions in reports and share the scenario with the team.
              </p>
              <div className="mt-4 space-y-2">
                <Button className="w-full" icon={<Save className="h-4 w-4" />} onClick={() => setSaveOpen(true)} disabled={!canManageEnergy(user?.role)}>
                  Save scenario
                </Button>
                {!canManageEnergy(user?.role) ? <p className="text-[10px] text-app-subtle">Your role can view results but cannot save scenarios.</p> : null}
                <Button className="w-full" variant="outline" icon={<Truck className="h-4 w-4" />} onClick={() => navigate('/compare')}>
                  Compare fleet adoption
                </Button>
                <Button className="w-full" variant="ghost" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => { setStep(3); }}>
                  Adjust conditions
                </Button>
              </div>
            </Card>
          </div>

          <Card className="p-4">
            <SectionHeading title="Assumptions & warnings" description="Every number is traceable to a planning assumption" />
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-app-subtle">Model assumptions</p>
                <div className="space-y-1.5">
                  {hydrogenVehicle.assumptions.map((assumption) => (
                    <div key={assumption.label} className="flex items-start justify-between gap-3 rounded-lg bg-app-panel-2 px-3 py-1.5">
                      <span className="text-[11px] text-app-muted">{assumption.label}</span>
                      <span className="text-right text-[11px] font-semibold text-app-text">{assumption.value}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-app-subtle">Warnings</p>
                <div className="space-y-1.5">
                  {[...hydrogenVehicle.warnings, ...dieselVehicle.warnings].slice(0, 5).map((warning) => (
                    <p key={warning} className="rounded-lg border border-warning/30 bg-amber-50/60 px-3 py-1.5 text-[11px] leading-relaxed text-app-muted dark:bg-warning/10">{warning}</p>
                  ))}
                  {hydrogenVehicle.warnings.length + dieselVehicle.warnings.length === 0 ? <p className="text-[11px] text-app-muted">No warnings for the current inputs.</p> : null}
                </div>
              </div>
            </div>
          </Card>
        </div>
      ) : null}

      {saveOpen && comparison ? (
        <SaveScenarioModal
          open={saveOpen}
          onClose={() => setSaveOpen(false)}
          defaultName={`${selectedRouteMeta?.name ?? 'Luanda–Huambo'} · ${input.cargo.weightT} t hydrogen`}
          input={{
            ...input,
            vehicle: {
              ...input.vehicle,
              powertrain: 'hydrogen',
              hydrogenConsumptionKg100km: input.vehicle.hydrogenConsumptionKg100km || 7.2,
              hydrogenTankKg: input.vehicle.hydrogenTankKg || 45,
            },
          }}
          onSaved={() => {
            setSaveOpen(false);
            void queryClient.invalidateQueries({ queryKey: ['simulations'] });
            void queryClient.invalidateQueries({ queryKey: ['scenarios'] });
            void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
          }}
        />
      ) : null}
    </div>
  );
}

function fmtDelta(diesel: number, hydrogen: number): string {
  if (!diesel) return '—';
  const pct = ((hydrogen - diesel) / diesel) * 100;
  return `${pct > 0 ? '+' : ''}${fmtNumber(pct, 1)}%`;
}

function SaveScenarioModal({
  open,
  onClose,
  defaultName,
  input,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  defaultName: string;
  input: SimulationInput;
  onSaved: () => void;
}) {
  const { success, error: toastError } = useToast();
  const [name, setName] = useState(defaultName);
  const [description, setDescription] = useState('Diesel vs hydrogen comparison for the Luanda–Huambo demonstration corridor.');
  const [tags, setTags] = useState('luanda-huambo, heavy-truck, hydrogen');

  const mutation = useMutation({
    mutationFn: () =>
      api.post('/simulations', {
        name,
        description: description || undefined,
        tags: tags.split(',').map((tag) => tag.trim()).filter(Boolean),
        input,
      }),
    onSuccess: () => {
      success('Scenario saved', 'The simulation is available in the workspace scenario register.');
      onSaved();
    },
    onError: (error) => toastError('Could not save scenario', error instanceof ApiError ? error.message : 'Try again.'),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Save scenario"
      description="Hydrogen simulation input and results will be stored."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={mutation.isPending} icon={<Save className="h-4 w-4" />} onClick={() => mutation.mutate()} disabled={name.trim().length < 3}>
            Save scenario
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Scenario name" required>
          <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Luanda–Huambo 30 t hydrogen scenario" />
        </Field>
        <Field label="Description">
          <Textarea rows={2} value={description} onChange={(event) => setDescription(event.target.value)} />
        </Field>
        <Field label="Tags" hint="Comma-separated">
          <Input value={tags} onChange={(event) => setTags(event.target.value)} />
        </Field>
        <Alert tone="info">Saved scenarios use synthetic assumptions and are for demonstration only.</Alert>
      </div>
    </Modal>
  );
}
