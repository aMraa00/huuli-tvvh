import { useEffect, useState } from 'react';
import { useAppSelector } from '@/store';

const DARK_QUERY = '(prefers-color-scheme: dark)';
const THEME_COLOR = { light: '#142D4E', dark: '#0B1220' } as const;

function systemPrefersDark(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.(DARK_QUERY).matches;
}

/** Сонгосон загвар + системийн тохиргооноос бодит загварыг гаргана. */
export function useResolvedTheme(): 'light' | 'dark' {
  const theme = useAppSelector((s) => s.ui.theme);
  const [systemDark, setSystemDark] = useState(systemPrefersDark);

  useEffect(() => {
    const mq = window.matchMedia?.(DARK_QUERY);
    if (!mq) return;
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;
}

/** <html>-д `dark` анги болон хөтчийн theme-color-ыг тохируулна. */
export function ThemeController() {
  const resolved = useResolvedTheme();
  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolved === 'dark');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[resolved]);
  }, [resolved]);
  return null;
}
