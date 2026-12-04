import { Monitor, Moon, Search, Settings, Sun } from 'lucide-react';
import type { ThemeMode } from '../types/attendance';

interface HeaderProps {
  theme: ThemeMode;
  onCycleTheme: () => void;
  onOpenSettings: () => void;
  onOpenSearch: () => void;
}

export function Header({ theme, onCycleTheme, onOpenSettings, onOpenSearch }: HeaderProps) {
  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;
  const themeLabel =
    theme === 'dark' ? 'Dark theme' : theme === 'light' ? 'Light theme' : 'System theme';

  return (
    <header className="glass sticky top-0 z-30 border-x-0 border-t-0 pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4 lg:max-w-[1160px] lg:px-6">
        <h1 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
          ClassLedger
        </h1>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search students"
            title="Search students"
            className="tap-toggle inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <Search className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Backup and restore settings"
            className="tap-toggle inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <Settings className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
            <span>Settings</span>
          </button>

          <button
            type="button"
            onClick={onCycleTheme}
            aria-label={themeLabel}
            title={themeLabel}
            className="tap-toggle inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <ThemeIcon className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
