import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import AppShell from './components/layout/AppShell';
import { Spinner } from './components/ui';
import { useAuth } from './hooks';
import SessionBootstrap from './components/SessionBootstrap';
import { ThemeController } from './lib/theme';

const HomePage = lazy(() => import('./pages/HomePage'));
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const LawsPage = lazy(() => import('./pages/laws/LawsPage'));
const LawReaderPage = lazy(() => import('./pages/laws/LawReaderPage'));
const ArticlePage = lazy(() => import('./pages/laws/ArticlePage'));
const HistoryPage = lazy(() => import('./pages/history/HistoryPage'));
const HistoryTopicPage = lazy(() => import('./pages/history/HistoryTopicPage'));
const HistoryEventPage = lazy(() => import('./pages/history/HistoryEventPage'));
const TimelinePage = lazy(() => import('./pages/history/TimelinePage'));
const GlossaryPage = lazy(() => import('./pages/GlossaryPage'));
const SearchPage = lazy(() => import('./pages/SearchPage'));
const GamesPage = lazy(() => import('./pages/games/GamesPage'));
const FlashcardsPage = lazy(() => import('./pages/games/FlashcardsPage'));
const MatchingPage = lazy(() => import('./pages/games/MatchingPage'));
const TimelineGamePage = lazy(() => import('./pages/games/TimelineGamePage'));
const FillBlankPage = lazy(() => import('./pages/games/FillBlankPage'));
const ExamsPage = lazy(() => import('./pages/exams/ExamsPage'));
const ExamSetupPage = lazy(() => import('./pages/exams/ExamSetupPage'));
const ExamSessionPage = lazy(() => import('./pages/exams/ExamSessionPage'));
const ExamResultPage = lazy(() => import('./pages/exams/ExamResultPage'));
const ReviewPage = lazy(() => import('./pages/user/ReviewPage'));
const BookmarksPage = lazy(() => import('./pages/user/BookmarksPage'));
const NotesPage = lazy(() => import('./pages/user/NotesPage'));
const ProgressPage = lazy(() => import('./pages/user/ProgressPage'));
const ProfilePage = lazy(() => import('./pages/user/ProfilePage'));
const SettingsPage = lazy(() => import('./pages/user/SettingsPage'));
const AdminPage = lazy(() => import('./pages/admin/AdminPage'));
const ItHubPage = lazy(() => import('./pages/it/ItHubPage'));
const ItChapterPage = lazy(() => import('./pages/it/ItChapterPage'));
const ItQuizGamePage = lazy(() => import('./pages/games/ItQuizGamePage'));
const ItShortcutsPage = lazy(() => import('./pages/it/ItReferencePages').then((m) => ({ default: m.ItShortcutsPage })));
const ItExcelPage = lazy(() => import('./pages/it/ItReferencePages').then((m) => ({ default: m.ItExcelPage })));
const ItExtensionsPage = lazy(() => import('./pages/it/ItReferencePages').then((m) => ({ default: m.ItExtensionsPage })));
const ItGlossaryPage = lazy(() => import('./pages/it/ItReferencePages').then((m) => ({ default: m.ItGlossaryPage })));
const ExcelLabPage = lazy(() => import('./pages/it/labs/ExcelLabPage').then((m) => ({ default: m.ExcelLabPage })));
const WordLabPage = lazy(() => import('./pages/it/labs/WordLabPage').then((m) => ({ default: m.WordLabPage })));
const ExplorerLabPage = lazy(() => import('./pages/it/labs/ExplorerLabPage').then((m) => ({ default: m.ExplorerLabPage })));
const PowerPointLabPage = lazy(() => import('./pages/it/labs/PowerPointLabPage').then((m) => ({ default: m.PowerPointLabPage })));
const EmailLabPage = lazy(() => import('./pages/it/labs/EmailLabPage').then((m) => ({ default: m.EmailLabPage })));
const TypingLabPage = lazy(() => import('./pages/it/labs/TypingLabPage').then((m) => ({ default: m.TypingLabPage })));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

function RequireAuth({ children, admin }: { children: ReactNode; admin?: boolean }) {
  const { isAuthed, isAdmin, initialized } = useAuth();
  const loc = useLocation();
  if (!initialized) return <Spinner />;
  if (!isAuthed) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (admin && !isAdmin) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function GuestOnly({ children }: { children: ReactNode }) {
  const { isAuthed, initialized } = useAuth();
  if (!initialized) return <Spinner />;
  return isAuthed ? <Navigate to="/dashboard" replace /> : <>{children}</>;
}

export default function App() {
  return (
    <>
      <SessionBootstrap />
      <ThemeController />
      <AppShell>
        <Suspense fallback={<Spinner />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
            <Route path="/register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
            <Route path="/dashboard" element={<RequireAuth><DashboardPage /></RequireAuth>} />

            <Route path="/laws" element={<LawsPage />} />
            <Route path="/laws/:slug" element={<LawReaderPage />} />
            <Route path="/laws/:slug/articles/:articleId" element={<ArticlePage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/history/events/:slug" element={<HistoryEventPage />} />
            <Route path="/history/:slug" element={<HistoryTopicPage />} />
            <Route path="/timeline" element={<TimelinePage />} />
            <Route path="/glossary" element={<GlossaryPage />} />
            <Route path="/search" element={<SearchPage />} />

            <Route path="/games" element={<GamesPage />} />
            <Route path="/games/flashcards" element={<FlashcardsPage />} />
            <Route path="/games/matching" element={<MatchingPage />} />
            <Route path="/games/timeline" element={<TimelineGamePage />} />
            <Route path="/games/fill-blank" element={<FillBlankPage />} />
            <Route path="/games/it-quiz" element={<ItQuizGamePage />} />

            <Route path="/it" element={<ItHubPage />} />
            <Route path="/it/reference/shortcuts" element={<ItShortcutsPage />} />
            <Route path="/it/reference/excel" element={<ItExcelPage />} />
            <Route path="/it/reference/extensions" element={<ItExtensionsPage />} />
            <Route path="/it/glossary" element={<ItGlossaryPage />} />
            <Route path="/it/labs/excel" element={<ExcelLabPage />} />
            <Route path="/it/labs/word" element={<WordLabPage />} />
            <Route path="/it/labs/explorer" element={<ExplorerLabPage />} />
            <Route path="/it/labs/powerpoint" element={<PowerPointLabPage />} />
            <Route path="/it/labs/email" element={<EmailLabPage />} />
            <Route path="/it/labs/typing" element={<TypingLabPage />} />
            <Route path="/it/:slug" element={<ItChapterPage />} />

            <Route path="/exams" element={<ExamsPage />} />
            <Route path="/exams/setup" element={<ExamSetupPage />} />
            <Route path="/exams/session/:id" element={<ExamSessionPage />} />
            <Route path="/exams/results/:id" element={<ExamResultPage />} />

            <Route path="/review" element={<RequireAuth><ReviewPage /></RequireAuth>} />
            <Route path="/bookmarks" element={<RequireAuth><BookmarksPage /></RequireAuth>} />
            <Route path="/notes" element={<RequireAuth><NotesPage /></RequireAuth>} />
            <Route path="/progress" element={<RequireAuth><ProgressPage /></RequireAuth>} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/admin/*" element={<RequireAuth admin><AdminPage /></RequireAuth>} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </AppShell>
    </>
  );
}
