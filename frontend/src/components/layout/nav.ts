import {
  BarChart3,
  Bookmark,
  BookOpen,
  ClipboardCheck,
  Gamepad2,
  History,
  Home,
  Landmark,
  ListChecks,
  Monitor,
  NotebookPen,
  RotateCcw,
  Search,
  Settings,
  Shield,
  User,
  type LucideIcon
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Энэ цэс идэвхтэй гэж үзэх замын угтварууд */
  match: string[];
  auth?: boolean;
  admin?: boolean;
}

export const BOTTOM_NAV: NavItem[] = [
  { to: '/', label: 'Нүүр', icon: Home, match: ['/', '/dashboard'] },
  { to: '/laws', label: 'Судлах', icon: BookOpen, match: ['/laws', '/history', '/timeline', '/glossary', '/search', '/it'] },
  { to: '/games', label: 'Тоглоом', icon: Gamepad2, match: ['/games'] },
  { to: '/exams', label: 'Шалгалт', icon: ClipboardCheck, match: ['/exams'] },
  { to: '/profile', label: 'Профайл', icon: User, match: ['/profile', '/settings', '/progress', '/bookmarks', '/notes', '/review', '/admin'] }
];

export const SIDEBAR_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Үндсэн',
    items: [
      { to: '/dashboard', label: 'Хянах самбар', icon: Home, match: ['/dashboard'], auth: true },
      { to: '/search', label: 'Хайлт', icon: Search, match: ['/search'] }
    ]
  },
  {
    title: 'Судлах',
    items: [
      { to: '/laws', label: 'Хууль', icon: Landmark, match: ['/laws'] },
      { to: '/history', label: 'Түүх', icon: History, match: ['/history'] },
      { to: '/it', label: 'Мэдээллийн технологи', icon: Monitor, match: ['/it'] },
      { to: '/timeline', label: 'Он цагийн хэлхээс', icon: ListChecks, match: ['/timeline'] },
      { to: '/glossary', label: 'Нэр томьёо', icon: BookOpen, match: ['/glossary'] }
    ]
  },
  {
    title: 'Дадлага',
    items: [
      { to: '/games', label: 'Тоглоом', icon: Gamepad2, match: ['/games'] },
      { to: '/exams', label: 'Шалгалт', icon: ClipboardCheck, match: ['/exams'] },
      { to: '/review', label: 'Давтлага', icon: RotateCcw, match: ['/review'], auth: true }
    ]
  },
  {
    title: 'Миний',
    items: [
      { to: '/progress', label: 'Ахиц', icon: BarChart3, match: ['/progress'], auth: true },
      { to: '/bookmarks', label: 'Хадгалсан', icon: Bookmark, match: ['/bookmarks'], auth: true },
      { to: '/notes', label: 'Тэмдэглэл', icon: NotebookPen, match: ['/notes'], auth: true },
      { to: '/settings', label: 'Тохиргоо', icon: Settings, match: ['/settings'] },
      { to: '/admin', label: 'Админ', icon: Shield, match: ['/admin'], auth: true, admin: true }
    ]
  }
];

export function isActive(pathname: string, item: NavItem) {
  return item.match.some((m) => (m === '/' ? pathname === '/' : pathname === m || pathname.startsWith(`${m}/`)));
}
