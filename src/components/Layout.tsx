import React from 'react';
import { Outlet, useNavigate, NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Calendar,
  ClipboardList,
  Banknote,
  FileBarChart2,
  Settings,
  Sun,
  Moon,
  LogOut,
  Camera,
  Cloud,
  CloudOff,
  RefreshCw,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSync } from '../context/SyncContext';
import { useTheme } from '../context/ThemeContext';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/employees', label: 'Employees', icon: Users },
  { to: '/calendar', label: 'Calendar', icon: Calendar },
  { to: '/assignments', label: 'Assignments', icon: ClipboardList },
  { to: '/earnings', label: 'Earnings', icon: Banknote },
  { to: '/reports', label: 'Reports', icon: FileBarChart2 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const SyncIndicator: React.FC = () => {
  const { state, syncNow } = useSync();
  return (
    <button
      onClick={() => syncNow()}
      className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-platinum-100 dark:bg-navy-800 text-[11px] font-semibold text-platinum-600 dark:text-silver-400 hover:ring-2 hover:ring-navy-300/40 transition"
      title={state.lastSyncedAt ? `Last synced ${new Date(state.lastSyncedAt).toLocaleString()}` : 'Not yet synced'}
    >
      {state.isSyncing ? (
        <RefreshCw size={13} className="animate-spin" />
      ) : state.isOnline ? (
        state.pendingCount > 0 ? (
          <Cloud size={13} className="text-amber-500" />
        ) : (
          <CheckCircle2 size={13} className="text-emerald-500" />
        )
      ) : (
        <CloudOff size={13} className="text-platinum-400" />
      )}
      {state.isOnline ? (
        state.pendingCount > 0 ? `${state.pendingCount} pending` : 'Synced'
      ) : (
        'Offline'
      )}
    </button>
  );
};

const Layout: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top bar */}
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-white/80 dark:bg-navy-950/80 border-b border-platinum-200/60 dark:border-navy-800">
        <div className="flex items-center justify-between px-4 sm:px-6 h-16">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-navy-600 to-navy-900 flex items-center justify-center shadow-card flex-shrink-0">
              <Camera size={18} className="text-white" />
            </div>
            <div className="min-w-0">
              <p className="font-extrabold text-sm sm:text-base text-platinum-900 dark:text-white truncate leading-tight tracking-tight">
                LATIF STUDIO KRK
              </p>
              <p className="text-[10px] sm:text-[11px] text-platinum-500 dark:text-silver-400 font-semibold uppercase tracking-wider leading-tight">
                Photography &amp; Videography
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <SyncIndicator />
            <button
              onClick={toggle}
              className="w-9 h-9 rounded-full bg-platinum-100 dark:bg-navy-800 flex items-center justify-center text-platinum-600 dark:text-silver-400 hover:scale-105 transition"
              title="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <div className="hidden sm:flex items-center gap-2 pl-3 border-l border-platinum-200 dark:border-navy-800">
              <div className="text-right">
                <p className="text-xs font-bold text-platinum-700 dark:text-platinum-200 max-w-[140px] truncate">
                  {user?.name || 'Administrator'}
                </p>
                <p className="text-[10px] text-platinum-400 dark:text-silver-500">
                  {user?.email || 'admin@latifstudio.com'}
                </p>
              </div>
              <button
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
                className="w-9 h-9 rounded-full bg-platinum-100 dark:bg-navy-800 flex items-center justify-center text-platinum-500 dark:text-silver-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-900/30 transition"
                title="Logout"
              >
                <LogOut size={15} />
              </button>
            </div>
          </div>
        </div>

        {/* Desktop nav */}
        <nav className="hidden lg:flex items-center gap-1 px-6 pb-3">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `px-3.5 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2 ${
                  isActive
                    ? 'bg-navy-700 text-white shadow-card'
                    : 'text-platinum-600 dark:text-silver-400 hover:bg-platinum-100 dark:hover:bg-navy-800'
                }`
              }
            >
              <Icon size={15} />
              {label}
            </NavLink>
          ))}
        </nav>
      </header>

      {/* Content */}
      <main className="flex-1 px-4 sm:px-6 py-5 pb-24 lg:pb-8 max-w-[1400px] w-full mx-auto">
        <Outlet />
      </main>

      {/* Mobile bottom nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-navy-950/95 backdrop-blur-xl border-t border-platinum-200 dark:border-navy-800 pb-[env(safe-area-inset-bottom)]">
        <div className="flex items-stretch justify-around">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-2.5 px-1 min-w-[64px] text-[10px] font-semibold transition ${
                  isActive
                    ? 'text-navy-700 dark:text-navy-300'
                    : 'text-platinum-400 dark:text-silver-500'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`p-2 rounded-xl transition ${
                      isActive
                        ? 'bg-navy-100 dark:bg-navy-800'
                        : 'bg-transparent'
                    }`}
                  >
                    <Icon size={18} />
                  </span>
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
};

export default Layout;
