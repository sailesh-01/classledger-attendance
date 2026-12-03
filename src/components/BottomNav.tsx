import { BarChart3, CheckSquare, Home, Users } from 'lucide-react';

export type AppRoute = 'dashboard' | 'students' | 'batches' | 'attendance' | 'records';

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
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm"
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
