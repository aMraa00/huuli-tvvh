import { NavLink, useLocation } from 'react-router-dom';
import { BOTTOM_NAV, isActive } from './nav';
import { cx } from '@/lib/format';
import { useAuth } from '@/hooks';

export default function BottomNav() {
  const loc = useLocation();
  const { isAuthed } = useAuth();
  // Шалгалтын үеэр доод цэсийг нууна — анхаарал сарниулахгүй.
  if (loc.pathname.startsWith('/exams/session')) return null;

  return (
    <nav
      aria-label="Үндсэн цэс"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {BOTTOM_NAV.map((item) => {
          const to = item.to === '/' && isAuthed ? '/dashboard' : item.to;
          const active = isActive(loc.pathname, item);
          const Icon = item.icon;
          return (
            <li key={item.to}>
              <NavLink
                to={to}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors',
                  active ? 'text-secondary' : 'text-ink-muted hover:text-ink'
                )}
              >
                <Icon className="h-5 w-5" aria-hidden strokeWidth={active ? 2.4 : 2} />
                {item.label}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
