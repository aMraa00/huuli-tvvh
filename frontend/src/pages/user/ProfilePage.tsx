import { Link } from 'react-router-dom';
import { Button, Card, LinkButton, PageHeader, StatCard } from '@/components/ui';
import { useAuth, useDocumentTitle, useToast } from '@/hooks';
import { useAppDispatch } from '@/store';
import { clearSession } from '@/store/authSlice';
import { API_BASE } from '@/lib/config';
import { readCsrf } from '@/store/baseQuery';
import { Flame, Trophy } from 'lucide-react';

export default function ProfilePage() {
  useDocumentTitle('Профайл');
  const { isAuthed, user, isAdmin } = useAuth();
  const dispatch = useAppDispatch();
  const toast = useToast();

  const logout = async () => {
    try {
      await fetch(`${API_BASE}/auth/logout`, { method: 'POST', credentials: 'include', headers: { 'X-CSRF-Token': readCsrf() } });
    } catch {
      /* ignore */
    }
    dispatch(clearSession());
    toast('success', 'Гарлаа');
  };

  if (!isAuthed || !user) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <PageHeader title="Профайл" subtitle="Нэвтэрч явц, тэмдэглэл, SRS хадгална." />
        <Card className="space-y-3 text-center">
          <p className="text-sm text-ink-muted">Зочин горимоор уншиж, жишээ тоглоом/шалгалт хийж болно.</p>
          <div className="flex justify-center gap-2">
            <LinkButton to="/login">Нэвтрэх</LinkButton>
            <LinkButton to="/register" variant="outline">
              Бүртгүүлэх
            </LinkButton>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader title={user.fullName} subtitle={user.email} />
      <div className="grid gap-3 sm:grid-cols-2">
        <StatCard label="Цуваа" value={`${user.currentStreak} өдөр`} hint={`Хамгийн урт ${user.longestStreak}`} icon={<Flame className="h-5 w-5" />} />
        <StatCard label="Нийт XP" value={user.totalXP} icon={<Trophy className="h-5 w-5" />} />
      </div>
      <Card>
        <nav className="flex flex-col divide-y divide-slate-100">
          {[
            { to: '/progress', label: 'Ахиц' },
            { to: '/bookmarks', label: 'Хадгалсан' },
            { to: '/notes', label: 'Тэмдэглэл' },
            { to: '/review', label: 'Давтлага' },
            { to: '/settings', label: 'Тохиргоо' },
            ...(isAdmin ? [{ to: '/admin', label: 'Админ самбар' }] : [])
          ].map((x) => (
            <Link key={x.to} to={x.to} className="min-h-touch py-3 font-medium text-ink hover:text-secondary">
              {x.label}
            </Link>
          ))}
        </nav>
      </Card>
      <Button variant="outline" block onClick={() => void logout()}>
        Гарах
      </Button>
    </div>
  );
}
