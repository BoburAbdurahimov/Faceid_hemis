'use client';

import { useEffect } from 'react';
import { useAppStore } from '@/store/app-store';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { theme } = useAppStore();

  useEffect(() => {
    // Apply saved theme on mount
    const saved = useAppStore.getState().theme;
    document.documentElement.classList.toggle('dark', saved === 'dark');
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  return <>{children}</>;
}
