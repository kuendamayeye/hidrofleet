export type Role =
  | 'administrator'
  | 'fleet_manager'
  | 'operations_manager'
  | 'energy_analyst'
  | 'viewer';

export type VehicleStatus = 'active' | 'in_transit' | 'idle' | 'maintenance' | 'archived';
export type EnergySource = 'diesel' | 'hydrogen' | 'hybrid';
export type TripStatus =
  | 'draft'
  | 'scheduled'
  | 'assigned'
  | 'in_transit'
  | 'delayed'
  | 'completed'
  | 'cancelled';
export type StationStatus = 'existing' | 'confirmed' | 'proposed' | 'simulated';
export type Availability = 'available' | 'on_trip' | 'off_duty';

export type Powertrain = 'diesel' | 'hydrogen' | 'hybrid';
export type RoadCondition = 'good' | 'moderate' | 'poor';
export type TrafficLevel = 'low' | 'medium' | 'high';
export type TerrainProfile = 'flat' | 'rolling' | 'mountainous';
export type WeatherCondition = 'clear' | 'rain' | 'heavy_rain' | 'wind';
export type DrivingBehaviour = 'eco' | 'normal' | 'aggressive';
export type MaintenanceCondition = 'good' | 'fair' | 'poor';

export interface Organization {
  id: string;
  name: string;
  slug: string;
  country: string;
  currency: string;
  timezone: string;
  industry: string;
  plan: string;
  createdAt: string;
}

export interface SafeUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  organizationId: string;
  jobTitle?: string;
  phone?: string;
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export interface AuthResponse {
  accessToken: string;
  user: SafeUser;
  organization: Organization;
}

export interface MeResponse {
  user: SafeUser;
  organization: Organization;
}

export interface Vehicle {
  id: string;
  organizationId: string;
  code: string;
  plate: string;
  manufacturer: string;
  model: string;
  year: number;
  category: string;
  energySource: EnergySource;
  maxPayloadT: number;
  gcwT: number;
  mileageKm: number;
  tankCapacity: number;
  tankUnit: 'L' | 'kg';
  avgConsumption: number;
  status: VehicleStatus;
  assignedDriverId?: string;
  locationId: string;
  acquisitionCostAoa: number;
  acquiredAt: string;
  insuranceExpiry?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  archivedAt?: string;
  locationName?: string;
  locationProvince?: string;
  driverName?: string;
}

export interface Driver {
  id: string;
  organizationId: string;
  employeeId: string;
  fullName: string;
  licenseNumber: string;
  licenseCategory: string;
  licenseExpiry: string;
  phone: string;
  email: string;
  vehicleId?: string;
  availability: Availability;
  rating: number;
  totalTrips: number;
  totalKm: number;
  joinedAt: string;
  notes?: string;
  vehicleCode?: string;
  vehiclePlate?: string;
  licenseStatus?: string;
  daysToLicenseExpiry?: number;
}

export type LocationType = 'port' | 'city' | 'depot' | 'warehouse' | 'industrial' | 'custom';

export interface Location {
  id: string;
  organizationId: string | null;
  name: string;
  province: string;
  type: LocationType;
  lat: number;
  lng: number;
  description: string;
  isReference: boolean;
  createdAt: string;
}

export interface Route {
  id: string;
  organizationId: string;
  name: string;
  originId: string;
  destinationId: string;
  waypointIds: string[];
  distanceKm: number;
  durationHours: number;
  source: 'osrm' | 'demo' | 'estimated' | 'manual';
  geometry: [number, number][];
  notes?: string;
  createdAt: string;
  updatedAt?: string;
  originName?: string;
  destinationName?: string;
  waypointNames?: string[];
  tripCount?: number;
}

export interface EnergyStation {
  id: string;
  organizationId: string;
  name: string;
  energyType: 'diesel' | 'hydrogen';
  status: StationStatus;
  lat: number;
  lng: number;
  province: string;
  storageCapacity: number;
  capacityUnit: 'L' | 'kg';
  dailyCapacity: number;
  priceAoaPerUnit: number;
  operatingHours: string;
  hydrogenPathway?: 'green' | 'blue' | 'grey';
  notes?: string;
  createdAt: string;
}

export interface Trip {
  id: string;
  organizationId: string;
  ref: string;
  originId: string;
  destinationId: string;
  routeId?: string;
  vehicleId: string;
  driverId: string;
  cargoCategory: string;
  cargoWeightT: number;
  plannedDeparture: string;
  plannedArrival: string;
  actualDeparture?: string;
  actualArrival?: string;
  status: TripStatus;
  distanceKm: number;
  returnJourney: boolean;
  dieselL: number;
  hydrogenKg: number;
  energyCostAoa: number;
  operatingCostAoa: number;
  revenueAoa: number;
  co2TtwKg: number;
  co2WtwKg: number;
  onTime: boolean;
  emptyReturn: boolean;
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  vehicleCode?: string;
  vehicleName?: string;
  vehicleEnergy?: EnergySource;
  driverName?: string;
  originName?: string;
  destinationName?: string;
  origin?: Location;
  destination?: Location;
}

export interface RefuelEvent {
  id: string;
  organizationId: string;
  tripId: string;
  energyType: 'diesel' | 'hydrogen';
  quantity: number;
  unit: 'L' | 'kg';
  pricePerUnit: number;
  stationId?: string;
  at: string;
}

export interface MaintenanceRecord {
  id: string;
  organizationId: string;
  vehicleId: string;
  type: 'preventive' | 'corrective' | 'inspection';
  description: string;
  scheduledDate: string;
  completedDate?: string;
  mileageKm: number;
  costAoa: number;
  provider: string;
  status: 'scheduled' | 'in_progress' | 'completed' | 'overdue';
  downtimeHours: number;
  notes?: string;
  vehicleCode?: string;
  vehicleName?: string;
  plate?: string;
  isOverdue?: boolean;
  daysUntilDue?: number;
}

export interface EnergyPrice {
  id: string;
  organizationId: string;
  energyType: 'diesel' | 'hydrogen';
  priceAoaPerUnit: number;
  unit: 'L' | 'kg';
  effectiveDate: string;
  source: string;
  isAssumption: boolean;
}

export interface EmissionFactor {
  id: string;
  fuelType: string;
  label: string;
  factorKgCo2ePerUnit: number;
  unit: 'L' | 'kg';
  source: string;
  isAssumption: boolean;
}

export interface Notification {
  id: string;
  organizationId: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  category: 'maintenance' | 'compliance' | 'operations' | 'energy' | 'system';
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  link?: string;
}

export interface ReportSummaryRecord {
  id: string;
  organizationId: string;
  type: string;
  title: string;
  periodStart: string;
  periodEnd: string;
  generatedBy: string;
  createdAt: string;
  summary: string;
  saved?: boolean;
}

/* ---------------------------- Simulation ---------------------------- */

export interface SimulationVehicle {
  name: string;
  powertrain: Powertrain;
  payloadCapacityT: number;
  gvwT: number;
  dieselConsumptionL100km: number;
  hydrogenConsumptionKg100km: number;
  dieselTankL: number;
  hydrogenTankKg: number;
  refuelDurationMin: number;
  maxRangeKm: number;
  maintenanceCostPerKmAoa: number;
}

export interface SimulationCargo {
  category: string;
  weightT: number;
  refrigeration: boolean;
  loadingHours: number;
  unloadingHours: number;
}

export interface SimulationRoute {
  originName: string;
  destinationName: string;
  distanceKm: number;
  returnJourney: boolean;
  trips: number;
  routeSource: 'osrm' | 'demo' | 'estimated' | 'manual';
}

export interface SimulationEnergy {
  dieselPriceAoaPerL: number;
  hydrogenPriceAoaPerKg: number;
  dieselInitialLevelPct: number;
  hydrogenInitialLevelPct: number;
  reservePct: number;
  dieselTtwKgCo2PerL: number;
  dieselWtwKgCo2PerL: number;
  hydrogenWtwKgCo2PerKg: number;
  hydrogenPathway: 'green' | 'blue' | 'grey';
  dieselReferenceL100km: number;
}

export interface SimulationCosts {
  driverCostPerHourAoa: number;
  loadingCostPerHourAoa: number;
  routeExpensesPerTripAoa: number;
  otherCostAoa: number;
}

export interface SimulationConditions {
  roadCondition: RoadCondition;
  traffic: TrafficLevel;
  terrain: TerrainProfile;
  weather: WeatherCondition;
  drivingBehaviour: DrivingBehaviour;
  maintenanceCondition: MaintenanceCondition;
  averageSpeedKmh: number;
  restBreakMinutes: number;
}

export interface SimulationInput {
  vehicle: SimulationVehicle;
  cargo: SimulationCargo;
  route: SimulationRoute;
  energy: SimulationEnergy;
  costs: SimulationCosts;
  conditions: SimulationConditions;
}

export interface CostBreakdown {
  energy: number;
  driver: number;
  maintenance: number;
  routeExpenses: number;
  loading: number;
  other: number;
  total: number;
}

export interface SimulationResult {
  powertrain: Powertrain;
  transport: {
    distancePerTripKm: number;
    totalDistanceKm: number;
    drivingHoursPerTrip: number;
    totalDrivingHours: number;
    restHoursPerTrip: number;
    refuelStopsPerTrip: number;
    refuelHoursPerTrip: number;
    loadingHoursPerTrip: number;
    journeyHoursPerTrip: number;
    totalJourneyHours: number;
    averageSpeedKmh: number;
    effectiveSpeedKmh: number;
    trips: number;
    cargoWeightT: number;
    tonneKm: number;
  };
  energy: {
    type: 'diesel' | 'hydrogen';
    dieselConsumedL: number;
    hydrogenConsumedKg: number;
    energyConsumedKwh: number;
    dieselPer100km: number;
    hydrogenPer100km: number;
    consumptionPerKm: number;
    consumptionPerTonneKm: number;
    remainingAtDestination: number;
    remainingUnit: 'L' | 'kg';
    tankCapacity: number;
    tankUnit: 'L' | 'kg';
    rangeKm: number;
    refuelStopsTotal: number;
    refuelsRequiredTotal: number;
    initialLevelPct: number;
    reservePct: number;
    electrolysisKwhLow?: number;
    electrolysisKwhHigh?: number;
    compressionKwh?: number;
  };
  financial: CostBreakdown & {
    energyCost: number;
    costPerKm: number;
    costPerTonne: number;
    costPerTonneKm: number;
    revenuePerTonneKmAoa?: number;
  };
  environmental: {
    ttwKgCo2: number;
    wtwKgCo2: number;
    ttwPerKmKg: number;
    wtwPerKmKg: number;
    ttwPerTonneKg: number;
    baselineDieselL: number;
    avoidedTtwKg: number;
    avoidedWtwKg: number;
    hydrogenPathway: 'green' | 'blue' | 'grey';
  };
  feasibility: {
    withinPayload: boolean;
    payloadUtilisationPct: number;
    rangeFeasible: boolean;
    requiresRefuel: boolean;
    rangeWarning?: string;
    reserveWarning?: string;
  };
  assumptions: { label: string; value: string; note?: string }[];
  warnings: string[];
}

export interface SimulationRecord {
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  input: SimulationInput;
  result: SimulationResult;
  tags: string[];
  createdByName?: string;
}

export interface SavedScenario {
  id: string;
  organizationId: string;
  name: string;
  kind: 'fleet_comparison' | 'transition_plan';
  inputs: Record<string, unknown>;
  result: Record<string, unknown>;
  createdBy: string;
  createdAt: string;
}

export interface MetaOptionVehicle {
  id: string;
  code: string;
  plate: string;
  label: string;
  manufacturer: string;
  model: string;
  energySource: EnergySource;
  maxPayloadT: number;
  tankCapacity: number;
  tankUnit: 'L' | 'kg';
  avgConsumption: number;
  status: VehicleStatus;
}

export interface MetaOptionRoute {
  id: string;
  name: string;
  originId: string;
  destinationId: string;
  distanceKm: number;
  durationHours: number;
  source: string;
}

export interface MetaOptions {
  vehicles: MetaOptionVehicle[];
  routes: MetaOptionRoute[];
  locations: Location[];
  cargoCategories: string[];
  drivers: { id: string; fullName: string; availability: Availability; vehicleId?: string }[];
}

export interface SimulationDefaults {
  vehicleId: string;
  routeId: string;
  input: SimulationInput;
  context: {
    vehicle: Vehicle;
    route: Route;
    origin?: Location;
    destination?: Location;
    addresses: { origin: string; destination: string };
  };
}

export interface MetaOverview {
  dataMode: string;
  counts: { vehicles: number; drivers: number; routes: number; trips: number; simulations: number };
  prices: EnergyPrice[];
  disclaimer: string;
}

/* ---------------------------- Analytics ---------------------------- */

export interface KpiSet {
  trips: number;
  tripsDeltaPct: number | null;
  distanceKm: number;
  distanceDeltaPct: number | null;
  cargoT: number;
  cargoDeltaPct: number | null;
  dieselL: number;
  hydrogenKg: number;
  operatingCostAoa: number;
  operatingCostDeltaPct: number | null;
  energyCostAoa: number;
  revenueAoa: number;
  marginAoa: number;
  co2TtwKg: number;
  co2DeltaPct: number | null;
  avoidedTtwKg: number;
  onTimePct: number;
  emptyReturnPct: number;
  tonneKm: number;
}

export interface Dashboard {
  range: { from: string; to: string; label: string; days: number; period: string };
  fleet: {
    total: number;
    active: number;
    onRoad: number;
    idle: number;
    maintenance: number;
    hydrogen: number;
    diesel: number;
    hybrid: number;
    available: number;
    availabilityPct: number;
    utilisationPct: number;
  };
  kpis: KpiSet;
  series: {
    label: string;
    distanceKm: number;
    dieselL: number;
    hydrogenKg: number;
    co2TtwKg: number;
    costAoa: number;
    trips: number;
  }[];
  fleetByProvince: { province: string; total: number; diesel: number; hydrogen: number; hybrid: number }[];
  topRoutes: { name: string; trips: number; distanceKm: number; costAoa: number; co2TtwKg: number; hydrogenKg: number }[];
  recentTrips: Trip[];
  alerts: Notification[];
  upcomingMaintenance: MaintenanceRecord[];
  overdueMaintenance: number;
  stations: {
    total: number;
    dieselExisting: number;
    hydrogenConfirmed: number;
    hydrogenProposed: number;
    hydrogenSimulated: number;
    hydrogenCapacityKg: number;
  };
  costPer100Km: {
    dieselLitres: number;
    hydrogenKg: number;
    dieselAoa: number;
    hydrogenAoa: number;
    dieselPrice: number;
    hydrogenPrice: number;
    note: string;
  };
  notes: string[];
}

export interface DetailedAnalytics {
  range: { from: string; to: string; label: string; days: number; period: string };
  filters: {
    period?: string;
    from?: string;
    to?: string;
    vehicleId?: string;
    energyType?: string;
    cargo?: string;
    region?: string;
    cargoOptions: string[];
  };
  operational: {
    trips: number;
    averageTripDistanceKm: number;
    totalDistanceKm: number;
    cargoT: number;
    tonneKm: number;
    utilisationPct: number;
    availabilityPct: number;
    emptyRunningPct: number;
    onTimePct: number;
    downtimeHours: number;
    averageLoadFactorPct: number;
  };
  energy: {
    dieselL: number;
    hydrogenKg: number;
    totalEnergyKwh: number;
    dieselEfficiencyL100km: number;
    hydrogenEfficiencyKg100km: number;
    energyExpenditureAoa: number;
    hydrogenAnnualDemandKg: number;
    hydrogenDemandNote: string;
  };
  financial: {
    operatingCostAoa: number;
    energyCostAoa: number;
    maintenanceCostAoa: number;
    revenueAoa: number;
    marginAoa: number;
    marginPct: number;
    costPerTripAoa: number;
    costPerKm: number;
    costPerTonneAoa: number;
    costPerTonneKm: number;
    dieselCostPer100Km: number;
    hydrogenCostPer100Km: number;
  };
  environmental: {
    co2TtwKg: number;
    co2WtwKg: number;
    intensityKgPerTonneKm: number;
    avoidedTtwKg: number;
    avoidedWtwKg: number;
    hydrogenPathway: string;
    note: string;
  };
  charts: {
    monthlyTrend: {
      label: string;
      dieselL: number;
      hydrogenKg: number;
      co2TtwKg: number;
      costAoa: number;
      distanceKm: number;
    }[];
    byVehicle: {
      id: string;
      code: string;
      name: string;
      energySource: string;
      trips: number;
      distanceKm: number;
      dieselL: number;
      hydrogenKg: number;
      co2TtwKg: number;
      costAoa: number;
    }[];
    byRoute: {
      name: string;
      trips: number;
      distanceKm: number;
      dieselL: number;
      hydrogenKg: number;
      co2TtwKg: number;
      costAoa: number;
    }[];
    byCargo: { name: string; trips: number; tonnes: number; costAoa: number; co2TtwKg: number }[];
    byRegion: { name: string; trips: number; distanceKm: number; costAoa: number; co2TtwKg: number }[];
  };
}

/* ---------------------------- Fleet engines ---------------------------- */

export interface FleetPeriod {
  distanceKm: number;
  dieselL: number;
  hydrogenKg: number;
  energyCostAoa: number;
  maintenanceCostAoa: number;
  totalCostAoa: number;
  co2TtwKg: number;
  co2WtwKg: number;
}

export interface FleetScenario {
  adoptionPct: number;
  dieselVehicles: number;
  hydrogenVehicles: number;
  weekly: FleetPeriod;
  monthly: FleetPeriod;
  annual: FleetPeriod & {
    tonnesTransported: number;
    costPerTonneAoa: number;
    dieselAvoidedL: number;
    hydrogenDemandKg: number;
  };
  stationsForDemand: number;
  stationsForRouteCoverage: number;
  co2AvoidedTtwKg: number;
  co2AvoidedWtwKg: number;
  annualCostDeltaVsDieselAoa: number;
  h2ShareOfDistancePct: number;
}

export interface FleetComparison {
  input: Record<string, unknown>;
  result: {
    scenarios: FleetScenario[];
    baselineAnnualCostAoa: number;
    baselineAnnualCo2TtwKg: number;
    baselineAnnualCo2WtwKg: number;
    assumptions: { label: string; value: string }[];
    warnings: string[];
  };
}

export interface TransitionYear {
  year: number;
  label: string;
  adoptionPct: number;
  hydrogenVehicles: number;
  dieselVehicles: number;
  newHydrogenVehicles: number;
  newStations: number;
  stations: number;
  hydrogenDemandKg: number;
  dieselAvoidedL: number;
  vehicleCapexAoa: number;
  stationCapexAoa: number;
  investmentAoa: number;
  cumulativeInvestmentAoa: number;
  annualEnergyCostDeltaAoa: number;
  annualMaintenanceDeltaAoa: number;
  annualOpexDeltaAoa: number;
  cumulativeOpexDeltaAoa: number;
  co2AvoidedTtwKg: number;
  co2AvoidedWtwKg: number;
  cumulativeCo2AvoidedTtwKg: number;
  cumulativeCo2AvoidedWtwKg: number;
}

export interface TransitionPlan {
  input: Record<string, unknown>;
  result: {
    input: Record<string, number>;
    finalAdoptionPct: number;
    totalHydrogenVehicles: number;
    totalInvestmentAoa: number;
    annualHydrogenDemandKg: number;
    annualDieselAvoidedL: number;
    annualCo2AvoidedTtwKg: number;
    annualCo2AvoidedWtwKg: number;
    annualOpexDeltaAoa: number;
    paybackYears: number | null;
    timeline: TransitionYear[];
    assumptions: { label: string; value: string }[];
    warnings: string[];
  };
}

export interface EnergyForecast {
  input: Record<string, unknown>;
  result: {
    daily: { dieselL: number; hydrogenKg: number; energyKwh: number };
    weekly: { dieselL: number; hydrogenKg: number; energyKwh: number };
    monthly: { dieselL: number; hydrogenKg: number; energyKwh: number };
    annual: { dieselL: number; hydrogenKg: number; energyKwh: number };
    hydrogenVehicles: number;
    dieselVehicles: number;
    implementationNote: string;
  };
}

/* ---------------------------- Stations ---------------------------- */

export interface StationSummary {
  total: number;
  dieselExisting: number;
  hydrogenConfirmed: number;
  hydrogenProposed: number;
  hydrogenSimulated: number;
  hydrogenDailyCapacityKg: number;
  hydrogenStorageKg: number;
  provinces: string[];
  note: string;
}

export interface FeasibilityStop {
  stationId: string;
  name: string;
  km: number;
  status: StationStatus;
  distanceFromRouteKm: number;
}

export interface Feasibility {
  route: {
    id: string;
    name: string;
    distanceKm: number;
    originName?: string;
    destinationName?: string;
    geometry: [number, number][];
  };
  inputs: {
    tankKg: number;
    consumptionKg100km: number;
    startLevelPct: number;
    reservePct: number;
    rangeKm: number;
    usableRangeKm: number;
    includeProposed: boolean;
  };
  stations: {
    id: string;
    name: string;
    status: StationStatus;
    km: number;
    distanceFromRouteKm: number;
    priceAoaPerKg: number;
    storageCapacity: number;
    dailyCapacity: number;
    pathway?: string;
    operational: boolean;
    province: string;
  }[];
  operationalStops: FeasibilityStop[];
  plannedStops: FeasibilityStop[];
  gaps: { fromKm: number; toKm: number; lengthKm: number; reason: string }[];
  operationalGaps: { fromKm: number; toKm: number; lengthKm: number; reason: string }[];
  feasibleWithOperational: boolean;
  feasibleWithPlanned: boolean;
  maxGapKm: number;
  remainingAtDestinationKg: number;
  totalEnergyRequiredKg: number;
  refuelsRequired: number;
  segments: { km: number; label: string; stationId?: string }[];
  disclaimer: string;
}

/* ---------------------------- Insights ---------------------------- */

export interface BackhaulLane {
  routeId?: string;
  lane: string;
  returnLane: string;
  originId: string;
  destinationId: string;
  trips: number;
  returnJourneys: number;
  emptyReturns: number;
  emptyReturnPct: number;
  avgDistanceKm: number;
  avgCargoT: number;
  distanceKm: number;
  revenueAoa: number;
  operatingCostAoa: number;
  marginPct: number;
  co2TtwKg: number;
  cargoCategories: string[];
  recoverableTonneKm: number;
  estimatedRevenueRecoveredAoa: number;
  priority: 'high' | 'medium' | 'low';
  recommendation: string;
}

export interface BackhaulInsight {
  generatedAt: string;
  method: string;
  totals: {
    lanes: number;
    trips: number;
    emptyReturns: number;
    recoverableTonneKm: number;
    estimatedRevenueRecoveredAoa: number;
  };
  lanes: BackhaulLane[];
}

export interface StationOpportunity {
  id: string;
  routeId: string;
  routeName: string;
  label: string;
  km: number;
  lat: number;
  lng: number;
  nearestTown: string;
  priority: 'high' | 'medium' | 'low';
  status: 'proposed';
  existingStations: number;
  operationalStations: number;
  corridorTrips: number;
  estimatedDailyHydrogenKg: number;
  rationale: string;
  recommendedAction: string;
}

export interface StationOpportunities {
  generatedAt: string;
  method: string;
  usableRangeKm: number;
  opportunities: StationOpportunity[];
  notes: string[];
}

export interface InsightRisk {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  category: 'maintenance' | 'compliance' | 'operations' | 'energy';
  title: string;
  description: string;
  recommendation: string;
  link?: string;
}

export interface RisksInsight {
  generatedAt: string;
  score: number;
  level: 'low' | 'moderate' | 'elevated' | 'high';
  risks: InsightRisk[];
  counts: { critical: number; warning: number; info: number };
}

export interface InsightsOverview {
  generatedAt: string;
  backhaul: { totals: BackhaulInsight['totals']; topLanes: BackhaulLane[] };
  opportunities: { total: number; top: StationOpportunity[]; usableRangeKm: number };
  risks: {
    score: number;
    level: RisksInsight['level'];
    counts: RisksInsight['counts'];
    top: InsightRisk[];
  };
  notes: string[];
}

/* ---------------------------- Reports ---------------------------- */

export interface ReportHighlight {
  label: string;
  value: string;
  note?: string;
}

export interface ReportSection {
  title: string;
  body: string;
  bullets?: string[];
}

export interface ReportTable {
  title: string;
  columns: { key: string; label: string; align?: 'left' | 'right' | 'center' }[];
  rows: Record<string, string | number | null>[];
}

export interface ReportChart {
  kind: 'bar' | 'line' | 'pie' | 'area';
  title: string;
  xKey: string;
  unit?: string;
  series: { key: string; label: string; color?: string }[];
  data: Record<string, string | number>[];
}

export interface ReportDetail {
  id: string;
  saved: boolean;
  type: string;
  title: string;
  periodStart: string;
  periodEnd: string;
  range: { from: string; to: string; label: string; days: number };
  generatedAt: string;
  generatedBy: { id: string; name: string };
  sources: string[];
  notes: string[];
  summary: string;
  highlights: ReportHighlight[];
  sections: ReportSection[];
  tables: ReportTable[];
  charts: ReportChart[];
  assumptions: { label: string; value: string; note?: string }[];
}

export interface ReportTypeOption {
  value: string;
  label: string;
}

/* ---------------------------- Detail envelopes ---------------------------- */

export interface FleetDetail {
  vehicle: Vehicle;
  stats: {
    totalTrips: number;
    completedTrips: number;
    totalDistanceKm: number;
    dieselL: number;
    hydrogenKg: number;
    energyCostAoa: number;
    operatingCostAoa: number;
    co2TtwKg: number;
    maintenanceCostAoa: number;
    maintenanceDowntimeHours: number;
    averageDieselPer100Km: number;
    averageHydrogenPer100Km: number;
    utilisationPct: number;
  };
  recentTrips: Trip[];
  maintenance: MaintenanceRecord[];
  nextMaintenance?: MaintenanceRecord;
  energyCurve: { date: string; dieselL: number; hydrogenKg: number; distanceKm: number }[];
}

export interface TripDetail extends Trip {
  vehicle?: Vehicle;
  route?: Route;
  refuels: RefuelEvent[];
  performance: {
    energyCostPerKm: number;
    operatingCostPerKm: number;
    costPerTonne: number;
    marginAoa: number;
    marginPct: number;
    ttwPerTonne: number;
    plannedDurationHours: number;
    actualDurationHours: number;
  };
}

export interface DriverDetail {
  driver: Driver;
  trips: Trip[];
  performance: {
    totalTrips: number;
    completedTrips: number;
    distanceKm: number;
    onTimePct: number;
    co2TtwKg: number;
    revenueAoa: number;
  };
}
