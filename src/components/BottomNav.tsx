import { BarChart3, CheckSquare, Home, Users } from 'lucide-react';

export type AppRoute = 'dashboard' | 'students' | 'batches' | 'attendance' | 'records' | 'fees';

interface BottomNavProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

const NAV_ITEMS: Array<{ id: AppRoute; label: string; icon: typeof Home }> = [
  { id: 'dashboard', label: 'Dashboard', icon: Home },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'attendance', label: 'Attendance', icon: CheckSquare },
  { id: 'records', label: 'Records', icon: BarChart3 },
];

export function BottomNav({ activeRoute, onNavigate }: BottomNavProps) {
  return (
    <nav
      aria-label="Primary navigation"
      className="glass fixed inset-x-0 bottom-0 z-30 border-x-0 border-b-0 pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <div className="mx-auto grid max-w-2xl grid-cols-4 px-2">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            activeRoute === item.id || (item.id === 'students' && activeRoute === 'batches');

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`tap-toggle flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold ${
                isActive
                  ? 'text-blue-700 dark:text-blue-400'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span
                className={`inline-flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                  isActive ? 'bg-blue-600/12 dark:bg-blue-400/15' : ''
                }`}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={isActive ? 2.3 : 1.8} />
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export function DesktopSidebar({ activeRoute, onNavigate }: BottomNavProps) {
  return (
    <aside
      aria-label="Desktop navigation"
      className="hidden lg:sticky lg:top-20 lg:flex lg:w-52 lg:shrink-0 lg:flex-col"
    >
      <nav className="glass flex flex-col gap-1 rounded-2xl p-2">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            activeRoute === item.id || (item.id === 'students' && activeRoute === 'batches');

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`tap-toggle flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold ${
                isActive
                  ? 'bg-blue-600/12 text-blue-700 dark:bg-blue-400/15 dark:text-blue-400'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]/60 hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={isActive ? 2.3 : 1.8} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
