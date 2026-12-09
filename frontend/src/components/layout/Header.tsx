import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CloudOff, LogIn, Menu, Moon, Search, Sun, WifiOff, X } from 'lucide-react';
import { IconButton } from '@/components/ui';
import { useAuth } from '@/hooks';
import { useAppDispatch, useAppSelector } from '@/store';
import { setTheme } from '@/store/uiSlice';
import { useResolvedTheme } from '@/lib/theme';
import { useNotificationsQuery } from '@/store/api';
import { SIDEBAR_GROUPS, isActive } from './nav';
import { cx } from '@/lib/format';
import { useLocation } from 'react-router-dom';

export default function Header() {
  const nav = useNavigate();
  const loc = useLocation();
  const { isAuthed, isAdmin, user } = useAuth();
  const online = useAppSelector((s) => s.ui.online);
  const pending = useAppSelector((s) => s.ui.pendingSync);
  const { data: notes } = useNotificationsQuery(undefined, { skip: !isAuthed, pollingInterval: 120_000 });
  const [q, setQ] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const dispatch = useAppDispatch();
  const isDark = useResolvedTheme() === 'dark';

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    const t = q.trim();
    if (!t) return;
    nav(`/search?q=${encodeURIComponent(t)}`);
    setMenuOpen(false);
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-3 sm:px-4">
          <IconButton label="Цэс" className="md:hidden" onClick={() => setMenuOpen(true)}>
            <Menu className="h-5 w-5" />
          </IconButton>

          <Link to={isAuthed ? '/dashboard' : '/'} className="flex min-w-0 items-center gap-2 font-bold text-primary">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-xs text-accent">SA</span>
            <span className="truncate text-sm sm:text-base">STATE ACADEMY</span>
          </Link>

          <form onSubmit={onSearch} className="ml-auto hidden max-w-md flex-1 items-center gap-2 md:flex" role="search">
            <label className="sr-only" htmlFor="header-search">
              Хайх
            </label>
            <div className="relative w-full">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
              <input
                id="header-search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Хууль, түүх, нэр томьёо…"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm focus:border-secondary focus:bg-white focus:outline-none focus:ring-2 focus:ring-secondary/20"
              />
            </div>
          </form>

          <div className="ml-auto flex items-center gap-1 md:ml-2">
            {!online && (
              <span className="hidden items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-xs text-amber-800 sm:inline-flex" title="Офлайн горим">
                <WifiOff className="h-3.5 w-3.5" aria-hidden /> Офлайн
              </span>
            )}
            {pending > 0 && (
              <span className="hidden items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-xs text-ink-muted sm:inline-flex" title="Синк хүлээж буй">
                <CloudOff className="h-3.5 w-3.5" aria-hidden /> {pending}
              </span>
            )}

            <IconButton label="Хайлт" className="md:hidden" onClick={() => nav('/search')}>
              <Search className="h-5 w-5" />
            </IconButton>

            <IconButton
              label={isDark ? 'Цайвар загвар' : 'Бараан загвар'}
              title={isDark ? 'Цайвар загвар' : 'Бараан загвар'}
              onClick={() => dispatch(setTheme(isDark ? 'light' : 'dark'))}
            >
              {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </IconButton>

            {isAuthed ? (
              <>
                <IconButton label="Мэдэгдэл" onClick={() => nav('/profile')}>
                  <span className="relative">
                    <Bell className="h-5 w-5" />
                    {(notes?.unread ?? 0) > 0 && (
                      <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-0.5 text-[10px] text-white">
                        {notes!.unread > 9 ? '9+' : notes!.unread}
                      </span>
                    )}
                  </span>
                </IconButton>
                <Link
                  to="/profile"
                  className="ml-1 flex h-9 max-w-[9rem] items-center gap-2 truncate rounded-xl bg-primary-50 px-2 text-sm font-medium text-primary"
                  title={user?.fullName}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs text-white">
                    {(user?.fullName?.[0] ?? 'У').toUpperCase()}
                  </span>
                  <span className="hidden truncate lg:inline">{user?.fullName}</span>
                </Link>
              </>
            ) : (
              <Link
                to="/login"
                className="inline-flex min-h-touch items-center gap-1.5 rounded-xl bg-primary px-3 text-sm font-medium text-white"
              >
                <LogIn className="h-4 w-4" aria-hidden />
                Нэвтрэх
              </Link>
            )}
          </div>
        </div>
      </header>

      {menuOpen && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Цэс">
          <button type="button" className="absolute inset-0 bg-slate-900/40" aria-label="Хаах" onClick={() => setMenuOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[min(20rem,88vw)] flex-col bg-white pt-[env(safe-area-inset-top)] shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-3">
              <span className="font-bold text-primary">Цэс</span>
              <IconButton label="Хаах" onClick={() => setMenuOpen(false)}>
                <X className="h-5 w-5" />
              </IconButton>
            </div>
            <nav className="flex-1 overflow-y-auto p-3">
              {SIDEBAR_GROUPS.map((g) => {
                const items = g.items.filter((i) => (!i.auth || isAuthed) && (!i.admin || isAdmin));
                if (!items.length) return null;
                return (
                  <div key={g.title} className="mb-3">
                    <p className="mb-1 px-2 text-[11px] font-semibold uppercase text-slate-400">{g.title}</p>
                    <ul className="space-y-0.5">
                      {items.map((item) => {
                        const active = isActive(loc.pathname, item);
                        const Icon = item.icon;
                        return (
                          <li key={item.to}>
                            <Link
                              to={item.to}
                              onClick={() => setMenuOpen(false)}
                              className={cx(
                                'flex min-h-touch items-center gap-2 rounded-xl px-3 text-sm font-medium',
                                active ? 'bg-primary-50 text-primary' : 'text-ink-muted'
                              )}
                            >
                              <Icon className="h-4 w-4" aria-hidden />
                              {item.label}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </nav>
          </div>
        </div>
      )}
    </>
  );
}
