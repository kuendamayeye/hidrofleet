import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './lib/auth';
import { AppShell } from './components/AppShell';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LoginPage } from './pages/Login';
import { CommandCenterPage } from './pages/CommandCenter';
import { FleetPage } from './pages/Fleet';
import { FleetDetailPage } from './pages/FleetDetail';
import { DriversPage } from './pages/Drivers';
import { DriverDetailPage } from './pages/DriverDetail';
import { TripsPage } from './pages/Trips';
import { TripDetailPage } from './pages/TripDetail';
import { NetworkMapPage } from './pages/NetworkMap';
import { RouteSimulatorPage } from './pages/RouteSimulator';
import { InfrastructurePage } from './pages/Infrastructure';
import { InsightsPage } from './pages/Insights';
import { AnalyticsPage } from './pages/Analytics';
import { ReportsPage } from './pages/Reports';
import { ReportDetailPage } from './pages/ReportDetail';
import { SettingsPage } from './pages/Settings';
import { NotFoundPage } from './pages/NotFound';

export function App() {
  const { status } = useAuth();

  return (
    <Routes>
      <Route
        path="/login"
        element={status === 'authenticated' ? <Navigate to="/" replace /> : <LoginPage />}
      />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route index element={<CommandCenterPage />} />
          <Route path="fleet" element={<FleetPage />} />
          <Route path="fleet/:id" element={<FleetDetailPage />} />
          <Route path="drivers" element={<DriversPage />} />
          <Route path="drivers/:id" element={<DriverDetailPage />} />
          <Route path="trips" element={<TripsPage />} />
          <Route path="trips/:id" element={<TripDetailPage />} />
          <Route path="map" element={<NetworkMapPage />} />
          <Route path="simulator" element={<RouteSimulatorPage />} />
          <Route path="infrastructure" element={<InfrastructurePage />} />
          <Route path="insights" element={<InsightsPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="reports/:id" element={<ReportDetailPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
