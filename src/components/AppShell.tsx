import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Bell,
  Building2,
  ChevronLeft,
  FileText,
  FlaskConical,
  Fuel,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  Map as MapIcon,
  Menu,
  Moon,
  Route as RouteIcon,
  Settings,
  Sun,
  Truck,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import clsx from 'clsx';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/theme';
import { fmtNumber, initials, roleLabel, timeAgo } from '../lib/format';
import type { Notification } from '../lib/types';
import { Badge } from './ui';

interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  end?: boolean;
}

interface NavSection {
  label: string;
  items: NavItem[];
}

export const navSections: NavSection[] = [
  {
    label: 'Operations',
    items: [
      { label: 'Command Center', to: '/', icon: LayoutDashboard, end: true },
      { label: 'Fleet', to: '/fleet', icon: Truck },
      { label: 'Drivers', to: '/drivers', icon: Users },
      { label: 'Trips', to: '/trips', icon: RouteIcon },
      { label: 'Network Map', to: '/map', icon: MapIcon },
    ],
  },
  {
    label: 'Hydrogen planning',
    items: [
      { label: 'Route Simulator', to: '/simulator', icon: FlaskConical },
      { label: 'Infrastructure', to: '/infrastructure', icon: Fuel },
      { label: 'Insights', to: '/insights', icon: Lightbulb },
    ],
  },
  {
    label: 'Analyse & govern',
    items: [
      { label: 'Analytics', to: '/analytics', icon: BarChart3 },
      { label: 'Reports', to: '/reports', icon: FileText },
    ],
  },
];

const flatNav = navSections.flatMap((section) => section.items);

function useClickOutside(onOutside: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handler = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) onOutside();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onOutside]);
  return ref;
}

function BrandMark({ collapsed }: { collapsed: boolean }) {
  return (
    <div className="flex items-center gap-2.5 px-1">
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-teal to-brand-emerald shadow-lg shadow-brand-teal/20">
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <path d="M3 16c2.2 0 2.2-2 4.5-2s2.3 2 4.5 2 2.3-2 4.5-2 2.3 2 4.5 2" />
          <path d="M3 20c2.2 0 2.2-2 4.5-2s2.3 2 4.5 2 2.3-2 4.5-2 2.3 2 4.5 2" opacity="0.55" />
          <path d="M12 3v7m0-7L8.5 7M12 3l3.5 4" />
        </svg>
      </span>
      {!collapsed ? (
        <div className="min-w-0">
          <p className="font-display text-[15px] font-extrabold tracking-[0.06em] text-white">
            HYDROFLEET
          </p>
        </div>
      ) : null}
    </div>
  );
}

export function AppShell() {
  const { user, organization, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('hydrofleet_sidebar') === 'collapsed';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem('hydrofleet_sidebar', collapsed ? 'collapsed' : 'expanded');
    } catch {
      /* ignore */
    }
  }, [collapsed]);

  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
    setUserOpen(false);
  }, [location.pathname]);

  const notificationsQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get<Notification[]>('/notifications'),
    staleTime: 60_000,
  });
  const unread = notificationsQuery.data?.filter((item) => !item.read).length ?? 0;

  const markAllRead = useMutation({
    mutationFn: () => api.patch('/notifications/read-all'),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const markRead = useMutation({
    mutationFn: (id: string) => api.patch(`/notifications/${id}/read`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const notifRef = useClickOutside(() => setNotifOpen(false));
  const userRef = useClickOutside(() => setUserOpen(false));

  const currentSection = useMemo(() => {
    const match = flatNav
      .filter((item) => (item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)))
      .sort((a, b) => b.to.length - a.to.length)[0];
    return match?.label ?? 'Workspace';
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    queryClient.clear();
    navigate('/login', { replace: true });
  };

  const openNotification = (item: Notification) => {
    if (!item.read) markRead.mutate(item.id);
    setNotifOpen(false);
    if (item.link) navigate(item.link);
  };

  const sidebarWidth = collapsed ? 'lg:w-[76px]' : 'lg:w-[258px]';

  return (
    <div className="min-h-screen bg-app-bg">
      {/* Mobile overlay */}
      {mobileOpen ? (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-[60] bg-brand-navy/50 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        className={clsx(
          'fixed inset-y-0 left-0 z-[70] flex w-[258px] flex-col bg-brand-navy text-white transition-all duration-200 dark:border-r dark:border-white/10',
          sidebarWidth,
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        )}
      >
        <div className={clsx('flex h-[68px] items-center border-b border-white/10 px-4', collapsed && 'lg:justify-center lg:px-2')}>
          <BrandMark collapsed={collapsed} />
          <button
            type="button"
            className="ml-auto rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-4">
          {navSections.map((section) => (
            <div key={section.label} className="mb-4">
              {!collapsed ? (
                <p className="mb-1.5 px-2.5 text-[9.5px] font-bold uppercase tracking-[0.16em] text-white/35">
                  {section.label}
                </p>
              ) : (
                <div className="mx-auto mb-2 h-px w-8 bg-white/10" />
              )}
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        clsx(
                          'group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition',
                          collapsed && 'lg:justify-center lg:px-2',
                          isActive
                            ? 'bg-white/12 text-white shadow-sm ring-1 ring-inset ring-white/10'
                            : 'text-white/60 hover:bg-white/6 hover:text-white',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <Icon
                            className={clsx(
                              'h-[17px] w-[17px] shrink-0',
                              isActive ? 'text-brand-teal' : 'text-white/55 group-hover:text-white/85',
                            )}
                          />
                          {!collapsed ? <span className="truncate">{item.label}</span> : null}
                          {!collapsed && isActive ? (
                            <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brand-teal" />
                          ) : null}
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 p-2.5">
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              clsx(
                'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition',
                collapsed && 'lg:justify-center lg:px-2',
                isActive ? 'bg-white/12 text-white' : 'text-white/60 hover:bg-white/6 hover:text-white',
              )
            }
          >
            <Settings className="h-[17px] w-[17px] shrink-0 text-white/55" />
            {!collapsed ? 'Settings' : null}
          </NavLink>
          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            className={clsx(
              'mt-1 hidden w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-white/45 transition hover:bg-white/6 hover:text-white lg:flex',
              collapsed && 'lg:justify-center lg:px-2',
            )}
          >
            <ChevronLeft className={clsx('h-[17px] w-[17px] shrink-0 transition-transform', collapsed && 'rotate-180')} />
            {!collapsed ? 'Collapse sidebar' : null}
          </button>

        </div>
      </aside>

      <div className={clsx('flex min-h-screen flex-col transition-all duration-200', collapsed ? 'lg:pl-[76px]' : 'lg:pl-[258px]')}>
        <header className="sticky top-0 z-50 flex h-[68px] items-center gap-3 border-b border-app-border bg-app-panel px-4 backdrop-blur-md sm:px-6 no-print">
          <button
            type="button"
            className="rounded-lg border border-app-border p-2 text-app-muted hover:text-app-text lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-sm font-bold text-app-text">HYDROFLEET</p>
          </div>

          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((value) => !value)}
              className="relative rounded-lg p-2 text-app-muted transition hover:bg-app-panel-2 hover:text-app-text"
              aria-label="Notifications"
            >
              <Bell className="h-[19px] w-[19px]" />
              {unread > 0 ? (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[9px] font-bold text-white">
                  {unread > 9 ? '9+' : unread}
                </span>
              ) : null}
            </button>
            {notifOpen ? (
              <div className="absolute right-0 top-12 z-50 w-[min(90vw,360px)] overflow-hidden rounded-xl border border-app-border bg-app-panel shadow-pop animate-fade-in">
                <div className="flex items-center justify-between border-b border-app-border px-3.5 py-2.5">
                  <p className="text-xs font-bold text-app-text">Notifications</p>
                  <button
                    type="button"
                    onClick={() => markAllRead.mutate()}
                    className="text-[10px] font-semibold text-brand-teal-600 hover:underline dark:text-brand-teal"
                  >
                    Mark all read
                  </button>
                </div>
                <div className="max-h-[330px] overflow-y-auto">
                  {notificationsQuery.isLoading ? (
                    <p className="p-4 text-xs text-app-muted">Loading…</p>
                  ) : notificationsQuery.data?.length ? (
                    notificationsQuery.data.slice(0, 8).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => openNotification(item)}
                        className={clsx(
                          'flex w-full items-start gap-2.5 border-b border-app-border px-3.5 py-2.5 text-left transition hover:bg-app-panel-2',
                          !item.read && 'bg-brand-teal-50/40 dark:bg-brand-teal/5',
                        )}
                      >
                        <span
                          className={clsx(
                            'mt-1 h-2 w-2 shrink-0 rounded-full',
                            item.severity === 'critical'
                              ? 'bg-danger'
                              : item.severity === 'warning'
                                ? 'bg-warning'
                                : item.severity === 'success'
                                  ? 'bg-brand-emerald'
                                  : 'bg-brand-teal',
                          )}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[11.5px] font-semibold text-app-text">{item.title}</span>
                          <span className="mt-0.5 block text-[10.5px] leading-snug text-app-muted">{item.message}</span>
                          <span className="mt-1 block text-[9.5px] text-app-subtle">{timeAgo(item.createdAt)}</span>
                        </span>
                      </button>
                    ))
                  ) : (
                    <p className="p-4 text-xs text-app-muted">No notifications.</p>
                  )}
                </div>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-lg p-2 text-app-muted transition hover:bg-app-panel-2 hover:text-app-text"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun className="h-[19px] w-[19px]" /> : <Moon className="h-[19px] w-[19px]" />}
          </button>

          <div className="relative" ref={userRef}>
            <button
              type="button"
              onClick={() => setUserOpen((value) => !value)}
              className="flex items-center gap-2 rounded-xl border border-app-border bg-app-panel py-1 pl-1 pr-2 transition hover:bg-app-panel-2"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-navy text-[11px] font-bold text-white dark:bg-brand-teal dark:text-brand-navy">
                {initials(user?.fullName)}
              </span>
              <span className="hidden text-left md:block">
                <span className="block max-w-[130px] truncate text-[11.5px] font-semibold leading-tight text-app-text">
                  {user?.fullName}
                </span>
                <span className="block text-[9.5px] leading-tight text-app-subtle">
                  {user ? roleLabel(user.role) : ''}
                </span>
              </span>
            </button>
            {userOpen ? (
              <div className="absolute right-0 top-12 z-50 w-64 overflow-hidden rounded-xl border border-app-border bg-app-panel shadow-pop animate-fade-in">
                <div className="border-b border-app-border px-4 py-3">
                  <p className="text-sm font-semibold text-app-text">{user?.fullName}</p>
                  <p className="text-[11px] text-app-muted">{user?.email}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <Badge tone="teal">{user ? roleLabel(user.role) : '—'}</Badge>
                  </div>
                </div>
                <div className="p-1.5">
                  <button
                    type="button"
                    onClick={() => navigate('/settings')}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-app-muted transition hover:bg-app-panel-2 hover:text-app-text"
                  >
                    <Building2 className="h-4 w-4" /> Profile & organization
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-danger transition hover:bg-danger/10"
                  >
                    <LogOut className="h-4 w-4" /> Sign out
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </header>

        <main className="flex-1 px-4 py-5 sm:px-6 sm:py-6">
          <div className="mx-auto w-full max-w-[1580px] animate-fade-in">
            <Outlet />
          </div>
        </main>

        <footer className="border-t border-app-border px-4 py-4 text-center text-[10px] leading-relaxed text-app-subtle sm:px-6 no-print">
          HYDROFLEET demo · {fmtNumber(new Date().getFullYear())}
        </footer>
      </div>
    </div>
  );
}
