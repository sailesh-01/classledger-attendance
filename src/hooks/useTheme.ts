import { useEffect } from 'react';
import type { ThemeMode } from '../types/attendance';

export function useTheme(theme: ThemeMode, reduceEffects: boolean = false) {
  useEffect(() => {
    const root = document.documentElement;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const isDark = theme === 'dark' || (theme === 'system' && mediaQuery.matches);
      root.classList.toggle('dark', isDark);
    };

    applyTheme();

    if (theme === 'system') {
      mediaQuery.addEventListener('change', applyTheme);
      return () => mediaQuery.removeEventListener('change', applyTheme);
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-effects', reduceEffects);
  }, [reduceEffects]);
}
