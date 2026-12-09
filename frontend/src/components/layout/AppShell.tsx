import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import Header from './Header';
import Sidebar from './Sidebar';
import BottomNav from './BottomNav';
import Toasts from './Toasts';
import { ActiveExamBanner } from '@/components/exam/ActiveExamBanner';
import { cx } from '@/lib/format';

export default function AppShell({ children }: { children: ReactNode }) {
  const loc = useLocation();
  const bare = loc.pathname.startsWith('/exams/session');

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      {!bare && <Header />}
      <div className="mx-auto flex w-full max-w-7xl flex-1">
        {!bare && <Sidebar />}
        <main
          id="main"
          className={cx('min-w-0 flex-1 px-3 py-4 sm:px-4 sm:py-6', !bare && 'pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-8')}
        >
          {!bare && <ActiveExamBanner />}
          {children}
        </main>
      </div>
      {!bare && <BottomNav />}
      <Toasts />
    </div>
  );
}
