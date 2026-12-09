import { NavLink, useLocation } from 'react-router-dom';
import { SIDEBAR_GROUPS, isActive } from './nav';
import { cx } from '@/lib/format';
import { useAuth } from '@/hooks';

export default function Sidebar() {
  const loc = useLocation();
  const { isAuthed, isAdmin } = useAuth();

  return (
    <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white md:block lg:w-64">
      <div className="sticky top-14 h-[calc(100dvh-3.5rem)] overflow-y-auto px-3 py-4">
        <p className="mb-4 px-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Цэс</p>
        {SIDEBAR_GROUPS.map((g) => {
          const items = g.items.filter((i) => (!i.auth || isAuthed) && (!i.admin || isAdmin));
          if (!items.length) return null;
          return (
            <div key={g.title} className="mb-4">
              <p className="mb-1 px-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{g.title}</p>
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const active = isActive(loc.pathname, item);
                  const Icon = item.icon;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        aria-current={active ? 'page' : undefined}
                        className={cx(
                          'flex min-h-touch items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition-colors',
                          active ? 'bg-primary-50 text-primary' : 'text-ink-muted hover:bg-slate-50 hover:text-ink'
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden />
                        {item.label}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
