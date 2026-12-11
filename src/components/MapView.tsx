import { useEffect, useMemo } from 'react';
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import type { EnergyStation, Location, Route } from '../lib/types';
import clsx from 'clsx';
import { useTheme } from '../lib/theme';

const TILE_LIGHT = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_DARK = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png';

function stationMarker(station: EnergyStation) {
  let modifier = 'diesel';
  let glyph = 'D';
  if (station.energyType === 'hydrogen') {
    glyph = 'H₂';
    if (station.status === 'proposed') modifier = 'proposed';
    else if (station.status === 'simulated') modifier = 'simulated';
    else modifier = 'hydrogen';
  }
  return L.divIcon({
    className: '',
    html: `<div class="hf-marker hf-marker--${modifier}" style="width:24px;height:24px">${glyph}</div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -12],
  });
}

function locationMarker() {
  return L.divIcon({
    className: '',
    html: '<div class="hf-marker hf-marker--location"></div>',
    iconSize: [14, 14],
    iconAnchor: [7, 7],
    popupAnchor: [0, -7],
  });
}

function FitBounds({
  points,
  fitKey,
}: {
  points: [number, number][];
  fitKey: string;
}) {
  const map = useMap();
  const { theme } = useTheme();

  useEffect(() => {
    // ensure correct sizing when switching theme/layout
    const t = window.setTimeout(() => map.invalidateSize(), 80);
    if (points.length === 0) return () => window.clearTimeout(t);
    if (points.length === 1) {
      map.setView(points[0], 9);
      return () => window.clearTimeout(t);
    }
    const bounds = L.latLngBounds(points.map(([lat, lng]) => L.latLng(lat, lng)));
    map.fitBounds(bounds, { padding: [34, 34], maxZoom: 9 });
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, map]);

  useEffect(() => {
    const t = window.setTimeout(() => map.invalidateSize(), 120);
    return () => window.clearTimeout(t);
  }, [theme, map]);

  return null;
}

export interface MapViewProps {
  locations?: Location[];
  stations?: EnergyStation[];
  routes?: Route[];
  selectedRouteId?: string;
  focusGeometry?: [number, number][];
  height?: number | string;
  showLocations?: boolean;
  showStations?: boolean;
  showAllRoutes?: boolean;
  showLegend?: boolean;
  className?: string;
  interactive?: boolean;
  fitKey?: string;
}

export function MapView({
  locations = [],
  stations = [],
  routes = [],
  selectedRouteId,
  focusGeometry,
  height = 460,
  showLocations = true,
  showStations = true,
  showAllRoutes = true,
  showLegend = true,
  className,
  interactive = true,
  fitKey,
}: MapViewProps) {
  const { theme } = useTheme();
  const tileUrl = theme === 'dark' ? TILE_DARK : TILE_LIGHT;

  const stationIcons = useMemo(
    () => new Map(stations.map((station) => [station.id, stationMarker(station)])),
    [stations],
  );
  const locationIcon = useMemo(() => locationMarker(), []);

  const activeGeometry =
    focusGeometry ??
    routes.find((route) => route.id === selectedRouteId)?.geometry ??
    (routes.length === 1 ? routes[0].geometry : undefined);

  const boundsPoints = useMemo(() => {
    if (activeGeometry && activeGeometry.length > 1) return activeGeometry;
    const points: [number, number][] = [];
    for (const station of stations) points.push([station.lat, station.lng]);
    for (const location of locations) points.push([location.lat, location.lng]);
    for (const route of routes) {
      if (route.geometry?.length) points.push(route.geometry[0], route.geometry[route.geometry.length - 1]);
    }
    return points;
  }, [activeGeometry, stations, locations, routes]);

  const resolvedFitKey = fitKey ?? `${selectedRouteId ?? 'all'}-${boundsPoints.length}`;

  return (
    <div
      className={clsx('relative overflow-hidden rounded-2xl border border-app-border', className)}
      style={{ height }}
    >
      <MapContainer
        center={[-11.6, 14.4]}
        zoom={6}
        scrollWheelZoom={interactive}
        dragging={interactive}
        zoomControl={interactive}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          key={theme}
          url={tileUrl}
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
        />
        <FitBounds points={boundsPoints} fitKey={resolvedFitKey} />

        {showAllRoutes
          ? routes
              .filter((route) => route.geometry?.length > 1 && route.id !== selectedRouteId)
              .map((route) => (
                <Polyline
                  key={route.id}
                  positions={route.geometry}
                  pathOptions={{ color: '#8AA0A7', weight: 2, opacity: 0.5, dashArray: '5 6' }}
                />
              ))
          : null}

        {routes
          .filter((route) => route.geometry?.length > 1)
          .map((route) => {
            const selected = route.id === selectedRouteId || (!selectedRouteId && routes.length === 1);
            if (!selected && showAllRoutes) return null;
            return (
              <Polyline
                key={`active-${route.id}`}
                positions={route.geometry}
                pathOptions={{
                  color: '#20A6A1',
                  weight: selected ? 6 : 3,
                  opacity: selected ? 0.95 : 0.6,
                  lineCap: 'round',
                }}
              />
            );
          })}

        {focusGeometry && focusGeometry.length > 1 ? (
          <Polyline
            positions={focusGeometry}
            pathOptions={{ color: '#20A6A1', weight: 6, opacity: 0.95, lineCap: 'round' }}
          />
        ) : null}

        {showLocations
          ? locations.map((location) => (
              <Marker
                key={location.id}
                position={[location.lat, location.lng]}
                icon={locationIcon}
              >
                <Tooltip direction="top" offset={[0, -6]} className="hf-tooltip">
                  {location.name}
                  {location.province ? ` · ${location.province}` : ''}
                </Tooltip>
              </Marker>
            ))
          : null}

        {showStations
          ? stations.map((station) => (
              <Marker
                key={station.id}
                position={[station.lat, station.lng]}
                icon={stationIcons.get(station.id)}
              >
                <Tooltip direction="top" offset={[0, -12]} className="hf-tooltip">
                  {station.name} · {station.status}
                </Tooltip>
              </Marker>
            ))
          : null}
      </MapContainer>

      {showLegend ? (
        <div className="absolute bottom-3 left-3 z-[400] rounded-xl border border-app-border bg-app-panel px-3 py-2 shadow-card backdrop-blur">
          <p className="mb-1 text-[9px] font-bold uppercase tracking-[0.12em] text-app-subtle">
            Legend
          </p>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] text-app-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-diesel" /> Diesel station
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-hydrogen" /> H₂ confirmed
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full border-2 border-dashed border-brand-teal-600 bg-white" />
              H₂ proposed
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full border-2 border-dotted border-brand-teal-600 bg-brand-teal-50" />
              H₂ simulated
            </span>
            <span className="col-span-2 flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded bg-brand-teal" /> Demo road corridor
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
