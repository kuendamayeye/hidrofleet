import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lightbulb, RefreshCw } from 'lucide-react';
import { useStationOpportunities } from '../lib/hooks';
import { fmtKg, fmtKm, fmtNumber, titleCase } from '../lib/format';
import type { StationOpportunity } from '../lib/types';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  SectionHeading,
  SkeletonRows,
} from '../components/ui';

export function InsightsPage() {
  const navigate = useNavigate();
  const [range, setRange] = useState(380);
  const [appliedRange, setAppliedRange] = useState(380);

  const opportunitiesQuery = useStationOpportunities(appliedRange);
  const opportunities = opportunitiesQuery.data?.opportunities ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Hydrogen planning · decision support"
        title="Station opportunities"
        description="Rule-based corridor screening for candidate hydrogen refuelling stops. Deterministic planning support, not operational advice."
        actions={
          <Button
            variant="outline"
            icon={<RefreshCw className="h-4 w-4" />}
            onClick={() => void opportunitiesQuery.refetch()}
            loading={opportunitiesQuery.isFetching}
          >
            Refresh
          </Button>
        }
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <p className="text-xs font-semibold text-app-text">Usable hydrogen range</p>
            <p className="mt-0.5 text-[11px] text-app-muted">
              Screening threshold after reserve. Lower ranges surface more candidate stops.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              min={80}
              max={900}
              step={10}
              value={range}
              onChange={(event) => setRange(Number(event.target.value))}
              className="w-28"
            />
            <Button size="sm" onClick={() => setAppliedRange(Math.max(80, range))} loading={opportunitiesQuery.isFetching}>
              Apply
            </Button>
          </div>
        </div>
      </Card>

      {opportunitiesQuery.isLoading ? (
        <div className="card p-5"><SkeletonRows rows={5} /></div>
      ) : opportunitiesQuery.isError ? (
        <ErrorState message="Station opportunities could not be loaded." onRetry={() => void opportunitiesQuery.refetch()} />
      ) : opportunities.length === 0 ? (
        <Card className="p-4">
          <EmptyState
            title="No coverage gap at this range"
            description={opportunitiesQuery.data?.notes?.[0] ?? 'Every segment is within the usable range or no operational baseline exists.'}
            icon={<Lightbulb className="h-5 w-5" />}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {opportunities.map((opportunity) => (
            <OpportunityCard key={opportunity.id} opportunity={opportunity} onOpen={() => navigate('/infrastructure')} />
          ))}
        </div>
      )}

      <Card className="p-4">
        <SectionHeading title="Method" description="How candidates are produced" />
        <p className="text-[11px] leading-relaxed text-app-muted">{opportunitiesQuery.data?.method}</p>
        <div className="mt-2 space-y-1">
          {(opportunitiesQuery.data?.notes ?? []).map((note) => (
            <p key={note} className="text-[10.5px] leading-relaxed text-app-subtle">• {note}</p>
          ))}
        </div>
      </Card>
    </div>
  );
}

function OpportunityCard({ opportunity, onOpen }: { opportunity: StationOpportunity; onOpen: () => void }) {
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-display text-sm font-bold text-app-text">{opportunity.nearestTown}</p>
          <p className="text-[10px] text-app-subtle">
            {opportunity.routeName} · {fmtKm(opportunity.km)} from origin
          </p>
        </div>
        <Badge tone={opportunity.priority === 'high' ? 'red' : opportunity.priority === 'medium' ? 'amber' : 'slate'}>
          {titleCase(opportunity.priority)} priority
        </Badge>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Metric label="Est. daily demand" value={`${fmtKg(opportunity.estimatedDailyHydrogenKg, 0)}/day`} />
        <Metric label="Corridor trips" value={fmtNumber(opportunity.corridorTrips)} />
        <Metric label="Existing stations" value={fmtNumber(opportunity.existingStations)} />
        <Metric label="Operational stations" value={fmtNumber(opportunity.operationalStations)} />
      </div>

      <p className="mt-3 text-[10.5px] leading-relaxed text-app-muted">{opportunity.rationale}</p>
      <p className="mt-1.5 text-[10.5px] leading-relaxed text-app-subtle">{opportunity.recommendedAction}</p>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-app-border pt-3">
        <p className="text-[10px] text-app-subtle">Coordinates {opportunity.lat.toFixed(4)}, {opportunity.lng.toFixed(4)}</p>
        <Button size="sm" variant="outline" onClick={onOpen}>Open map</Button>
      </div>
    </Card>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-app-panel-2 px-2.5 py-2">
      <p className="text-[9.5px] font-semibold uppercase tracking-wide text-app-subtle">{label}</p>
      <p className="mt-0.5 text-xs font-semibold text-app-text">{value}</p>
    </div>
  );
}
