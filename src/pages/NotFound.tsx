import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Compass, LayoutDashboard } from 'lucide-react';
import { Button, Card } from '../components/ui';

export function NotFoundPage() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Card className="w-full max-w-lg p-8 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-teal-50 text-brand-teal-600 dark:bg-brand-teal/10 dark:text-brand-teal">
          <Compass className="h-7 w-7" />
        </span>
        <p className="mt-4 font-display text-4xl font-bold text-app-text">404</p>
        <h1 className="mt-1 font-display text-lg font-bold text-app-text">This route is off the map</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-app-muted">
          The page <span className="font-mono text-xs text-app-subtle">{location.pathname}</span> does not exist in the
          HYDROFLEET workspace. Check the address or return to the command center.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button variant="outline" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => navigate(-1)}>
            Go back
          </Button>
          <Button icon={<LayoutDashboard className="h-4 w-4" />} onClick={() => navigate('/')}>
            Command center
          </Button>
        </div>
        <p className="mt-4 text-[10px] text-app-subtle">
          Or open the <Link to="/map" className="link">network map</Link> or <Link to="/reports" className="link">reports</Link>.
        </p>
      </Card>
    </div>
  );
}
