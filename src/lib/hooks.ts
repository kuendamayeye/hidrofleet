import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, toQuery } from './api';
import type {
  Dashboard,
  DetailedAnalytics,
  Driver,
  DriverDetail,
  EnergyForecast,
  EnergyStation,
  Feasibility,
  FleetComparison,
  FleetDetail,
  InsightsOverview,
  MaintenanceRecord,
  MetaOptions,
  MetaOverview,
  Organization,
  Route,
  SafeUser,
  StationSummary,
  TransitionPlan,
  Trip,
  TripDetail,
  Vehicle,
  Location,
  BackhaulInsight,
  RisksInsight,
  StationOpportunities,
  SimulationDefaults,
  SimulationRecord,
  SavedScenario,
  EnergyPrice,
  EmissionFactor,
  ReportSummaryRecord,
  ReportDetail,
  ReportTypeOption,
} from './types';

export function useDebounced<T>(value: T, delay = 320): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function useDashboard(period: string, enabled = true) {
  return useQuery({
    queryKey: ['dashboard', period],
    queryFn: () => api.get<Dashboard>(`/analytics/dashboard${toQuery({ period })}`),
    enabled,
    staleTime: 45_000,
  });
}

export function useDetailedAnalytics(params: Record<string, string | number | undefined>) {
  return useQuery({
    queryKey: ['analytics-detailed', params],
    queryFn: () => api.get<DetailedAnalytics>(`/analytics/detailed${toQuery(params)}`),
    staleTime: 30_000,
  });
}

export function useFleet(params: Record<string, string | boolean | undefined> = {}) {
  return useQuery({
    queryKey: ['fleet', params],
    queryFn: () => api.get<Vehicle[]>(`/fleet${toQuery(params)}`),
    staleTime: 30_000,
  });
}

export function useFleetDetail(id: string | undefined) {
  return useQuery({
    queryKey: ['fleet-detail', id],
    queryFn: () => api.get<FleetDetail>(`/fleet/${id}`),
    enabled: Boolean(id),
  });
}

export function useDrivers(params: Record<string, string | undefined> = {}) {
  return useQuery({
    queryKey: ['drivers', params],
    queryFn: () => api.get<Driver[]>(`/drivers${toQuery(params)}`),
    staleTime: 30_000,
  });
}

export function useDriverDetail(id: string | undefined) {
  return useQuery({
    queryKey: ['driver-detail', id],
    queryFn: () => api.get<DriverDetail>(`/drivers/${id}`),
    enabled: Boolean(id),
  });
}

export function useTrips(params: Record<string, string | number | undefined> = {}) {
  return useQuery({
    queryKey: ['trips', params],
    queryFn: () => api.get<Trip[]>(`/trips${toQuery(params)}`),
    staleTime: 20_000,
  });
}

export function useTripDetail(id: string | undefined) {
  return useQuery({
    queryKey: ['trip-detail', id],
    queryFn: () => api.get<TripDetail>(`/trips/${id}`),
    enabled: Boolean(id),
  });
}

export function useLocations() {
  return useQuery({
    queryKey: ['locations'],
    queryFn: () => api.get<Location[]>('/locations'),
    staleTime: 300_000,
  });
}

export function useRoutes() {
  return useQuery({
    queryKey: ['routes'],
    queryFn: () => api.get<Route[]>('/routes'),
    staleTime: 300_000,
  });
}

export function useStations(params: Record<string, string | undefined> = {}) {
  return useQuery({
    queryKey: ['stations', params],
    queryFn: () => api.get<EnergyStation[]>(`/energy-stations${toQuery(params)}`),
    staleTime: 60_000,
  });
}

export function useStationSummary() {
  return useQuery({
    queryKey: ['station-summary'],
    queryFn: () => api.get<StationSummary>('/energy-stations/summary'),
    staleTime: 120_000,
  });
}

export function useMetaOptions() {
  return useQuery({
    queryKey: ['meta-options'],
    queryFn: () => api.get<MetaOptions>('/meta/options'),
    staleTime: 300_000,
  });
}

export function useMetaOverview() {
  return useQuery({
    queryKey: ['meta-overview'],
    queryFn: () => api.get<MetaOverview>('/meta'),
    staleTime: 300_000,
  });
}

export function useMetaPrices() {
  return useQuery({
    queryKey: ['meta-prices'],
    queryFn: () =>
      api.get<{ prices: EnergyPrice[]; emissionFactors: EmissionFactor[]; dataMode: string; notes: string[] }>(
        '/meta/prices',
      ),
    staleTime: 300_000,
  });
}

export function useSimulationDefaults(params: Record<string, string | number | boolean | undefined>, enabled = true) {
  return useQuery({
    queryKey: ['simulation-defaults', params],
    queryFn: () => api.get<SimulationDefaults>(`/meta/simulation-defaults${toQuery(params)}`),
    enabled,
    staleTime: 60_000,
  });
}

export function useSimulations(params: Record<string, string | undefined> = {}) {
  return useQuery({
    queryKey: ['simulations', params],
    queryFn: () => api.get<SimulationRecord[]>(`/simulations${toQuery(params)}`),
  });
}

export function useSimulationDetail(id: string | undefined) {
  return useQuery({
    queryKey: ['simulation-detail', id],
    queryFn: () => api.get<SimulationRecord>(`/simulations/${id}`),
    enabled: Boolean(id),
  });
}

export function useScenarios() {
  return useQuery({
    queryKey: ['scenarios'],
    queryFn: () => api.get<SavedScenario[]>('/simulations/scenarios'),
  });
}

export function useFleetComparison(params: Record<string, string | number | boolean | undefined>) {
  return useQuery({
    queryKey: ['fleet-comparison', params],
    queryFn: () => api.get<FleetComparison>(`/analytics/fleet-comparison${toQuery(params)}`),
    staleTime: 30_000,
  });
}

export function useTransitionPlan(params: Record<string, string | number | undefined>) {
  return useQuery({
    queryKey: ['transition-plan', params],
    queryFn: () => api.get<TransitionPlan>(`/analytics/transition-plan${toQuery(params)}`),
    staleTime: 30_000,
  });
}

export function useEnergyForecast(params: Record<string, string | number | boolean | undefined>) {
  return useQuery({
    queryKey: ['energy-forecast', params],
    queryFn: () => api.get<EnergyForecast>(`/analytics/energy-forecast${toQuery(params)}`),
    staleTime: 30_000,
  });
}

export function useFeasibility() {
  return useQuery({
    queryKey: ['feasibility'],
    queryFn: () => api.get<Feasibility>('/energy-stations/feasibility'),
    enabled: false,
  });
}

export function useMaintenance(params: Record<string, string | undefined> = {}) {
  return useQuery({
    queryKey: ['maintenance', params],
    queryFn: () => api.get<MaintenanceRecord[]>(`/maintenance${toQuery(params)}`),
    staleTime: 30_000,
  });
}

export function useMaintenanceSummary() {
  return useQuery({
    queryKey: ['maintenance-summary'],
    queryFn: () =>
      api.get<{
        scheduled: number;
        inProgress: number;
        completed: number;
        overdue: number;
        upcoming: MaintenanceRecord[];
        overdueRecords: MaintenanceRecord[];
        upcomingCostAoa: number;
        totalCostAoa: number;
        downtimeHours: number;
        complianceNote: string;
      }>('/maintenance/summary'),
    staleTime: 60_000,
  });
}

export function useReports(params: Record<string, string | undefined> = {}) {
  return useQuery({
    queryKey: ['reports', params],
    queryFn: () => api.get<ReportSummaryRecord[]>(`/reports${toQuery(params)}`),
    staleTime: 20_000,
  });
}

export function useReportDetail(id: string | undefined) {
  return useQuery({
    queryKey: ['report-detail', id],
    queryFn: () => api.get<ReportDetail>(`/reports/${id}`),
    enabled: Boolean(id),
  });
}

export function useReportTypes() {
  return useQuery({
    queryKey: ['report-types'],
    queryFn: () => api.get<ReportTypeOption[]>('/reports/types'),
    staleTime: 600_000,
  });
}

export function useRegions() {
  return useQuery({
    queryKey: ['regions'],
    queryFn: () => api.get<string[]>('/analytics/regions'),
    staleTime: 600_000,
  });
}

export function useInsightsOverview() {
  return useQuery({
    queryKey: ['insights-overview'],
    queryFn: () => api.get<InsightsOverview>('/insights/overview'),
    staleTime: 120_000,
  });
}

export function useBackhaul() {
  return useQuery({
    queryKey: ['insights-backhaul'],
    queryFn: () => api.get<BackhaulInsight>('/insights/backhaul'),
    staleTime: 120_000,
  });
}

export function useStationOpportunities(usableRangeKm: number) {
  return useQuery({
    queryKey: ['insights-opportunities', usableRangeKm],
    queryFn: () => api.get<StationOpportunities>(`/insights/station-opportunities${toQuery({ usableRangeKm })}`),
    staleTime: 120_000,
  });
}

export function useRisks() {
  return useQuery({
    queryKey: ['insights-risks'],
    queryFn: () => api.get<RisksInsight>('/insights/risks'),
    staleTime: 120_000,
  });
}

export function useOrganization() {
  return useQuery({
    queryKey: ['organization'],
    queryFn: async () => {
      // The API returns { organization, stats }; expose the organisation itself.
      const response = await api.get<{ organization: Organization }>('/organizations/current');
      return response.organization;
    },
    staleTime: 300_000,
  });
}

export function useUsers() {
  return useQuery({
    queryKey: ['users'],
    queryFn: () => api.get<SafeUser[]>('/users'),
    staleTime: 120_000,
  });
}
