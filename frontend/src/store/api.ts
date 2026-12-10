import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQueryWithReauth } from './baseQuery';
import type {
  AnswerValue,
  AppNotification,
  Article,
  AuthResponse,
  Bookmark,
  Dashboard,
  ExamAttempt,
  ExamTemplate,
  Flashcard,
  GameResult,
  ExcelFunctionRef,
  FileExtensionRef,
  GlossaryItem,
  HistoryEvent,
  ItChapterDetail,
  ItChapterSummary,
  ItGlossaryEntry,
  ItShortcut,
  QuestionMedia,
  HistoryTopic,
  Law,
  LawVersion,
  Mistake,
  Note,
  Paged,
  ProgressReport,
  ReadingProgress,
  Recommendation,
  SearchResults,
  SourceReference,
  StudyPlan,
  TocItem,
  User
} from '@/types';

export interface LawDetail {
  law: Law;
  version: LawVersion | null;
  toc: TocItem[];
  progress: ReadingProgress | null;
}

export interface ArticleDetail {
  law: Law;
  article: Article;
  prev: { _id: string; articleNumber: string; articleTitle: string } | null;
  next: { _id: string; articleNumber: string; articleTitle: string } | null;
  isCurrentVersion: boolean;
}

export interface LawQuestion {
  _id: string;
  questionType: 'single_choice' | 'true_false' | 'fill_blank';
  questionText: string;
  options: { id: string; text: string }[];
  blankContext?: { before?: string; after?: string };
  difficulty: string;
  sourceReference?: { articleNumber?: string; clauseNumber?: string; articleId?: string };
}

export interface GameSessionStart {
  id: string;
  gameType: 'matching' | 'timeline' | 'fill_blank' | 'quiz';
  difficulty: string;
  category: string;
  mode?: 'choices' | 'typing';
  questions?: {
    key: string;
    questionText: string;
    questionType?: string;
    blankContext?: { before?: string; after?: string };
    options?: { id: string; text: string }[];
    hint?: string | null;
    topicLabel?: string;
    topicId?: string;
    category?: string;
    difficulty?: string;
    skill?: string | null;
    media?: QuestionMedia | null;
  }[];
  events?: { key: string; title: string }[];
  left?: { key: string; text: string }[];
  right?: { key: string; text: string }[];
}

export interface GameAnswerResult {
  isCorrect: boolean;
  /** matching */
  correctKey?: string;
  /** fill_blank */
  correctAnswer?: AnswerValue;
  correctOptionId?: string | null;
  /** quiz */
  correctText?: string | null;
  topicId?: string;
  explanation?: string;
  sourceReference?: SourceReference;
  /** timeline */
  positions?: boolean[];
  correctPositions?: number;
  correctOrder?: { key: string; title: string; dateLabel: string; slug: string; source: { title?: string; url?: string; pageNumber?: string } | null }[];
}

export const api = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Me', 'Laws', 'History', 'Glossary', 'Bookmarks', 'Notes', 'Dashboard', 'Progress', 'Flashcards', 'Exams', 'Mistakes', 'Plans', 'Notifications', 'Games', 'It'],
  endpoints: (b) => ({
    // ---------------------------------------------------------------- auth
    register: b.mutation<AuthResponse, { fullName: string; email: string; password: string }>({
      query: (body) => ({ url: '/auth/register', method: 'POST', body })
    }),
    login: b.mutation<AuthResponse, { email: string; password: string }>({
      query: (body) => ({ url: '/auth/login', method: 'POST', body })
    }),
    me: b.query<{ user: User }, void>({ query: () => '/auth/me', providesTags: ['Me'] }),
    updateMe: b.mutation<{ user: User }, Partial<Pick<User, 'fullName' | 'avatar'>> & { dailyGoal?: Partial<User['dailyGoal']>; preferences?: Partial<User['preferences']> }>({
      query: (body) => ({ url: '/auth/me', method: 'PATCH', body }),
      invalidatesTags: ['Me', 'Dashboard']
    }),
    changePassword: b.mutation<{ ok: boolean }, { currentPassword: string; newPassword: string }>({
      query: (body) => ({ url: '/auth/change-password', method: 'POST', body })
    }),

    // ---------------------------------------------------------------- laws
    laws: b.query<{ items: Law[] }, void>({ query: () => '/laws', providesTags: ['Laws'] }),
    law: b.query<LawDetail, string>({ query: (slug) => `/laws/${slug}`, providesTags: ['Laws'] }),
    lawArticles: b.query<{ lawId: string; versionId: string; items: Article[] }, string>({ query: (slug) => `/laws/${slug}/articles`, providesTags: ['Laws'] }),
    lawArticle: b.query<ArticleDetail, { slug: string; articleId: string }>({ query: ({ slug, articleId }) => `/laws/${slug}/articles/${encodeURIComponent(articleId)}` }),
    lawSearch: b.query<{ items: { _id: string; articleNumber: string; articleTitle: string; chapterTitle: string; snippet?: string }[] }, { slug: string; q: string }>({
      query: ({ slug, q }) => ({ url: `/laws/${slug}/search`, params: { q } })
    }),
    lawVersions: b.query<{ items: LawVersion[]; currentVersionId: string }, string>({ query: (slug) => `/laws/${slug}/versions` }),
    lawVersionArticles: b.query<{ version: LawVersion; items: Article[] }, { slug: string; versionId: string }>({
      query: ({ slug, versionId }) => `/laws/${slug}/versions/${versionId}/articles`
    }),
    lawConcepts: b.query<{ keyConcepts: string[]; terms: GlossaryItem[] }, string>({ query: (slug) => `/laws/${slug}/concepts` }),
    lawQuestions: b.query<Paged<LawQuestion>, { slug: string; articleId?: string; page?: number; limit?: number }>({
      query: ({ slug, ...params }) => ({ url: `/laws/${slug}/questions`, params })
    }),
    lawQuestionAnswer: b.query<
      { item: { _id: string; questionType: string; correctAnswer: AnswerValue; acceptedAnswers?: string[]; explanation?: string; sourceReference?: SourceReference } },
      { slug: string; questionId: string }
    >({ query: ({ slug, questionId }) => `/laws/${slug}/questions/${questionId}/answer` }),

    // ---------------------------------------------------------------- history
    historyTopics: b.query<{ items: HistoryTopic[] }, { category?: string; program?: string } | void>({
      query: (params) => ({ url: '/history/topics', params: params ?? undefined }),
      providesTags: ['History']
    }),
    historyTopic: b.query<{ topic: HistoryTopic; events: HistoryEvent[]; progress: ReadingProgress | null }, string>({
      query: (slug) => `/history/topics/${slug}`,
      providesTags: ['History']
    }),
    historyEvent: b.query<{ event: HistoryEvent; topic: Pick<HistoryTopic, '_id' | 'title' | 'slug' | 'category' | 'program'> | null }, string>({
      query: (slug) => `/history/events/${slug}`
    }),
    timeline: b.query<{ items: HistoryEvent[]; topics: { _id: string; title: string; slug: string }[] }, { category?: string; program?: string; from?: number; to?: number } | void>({
      query: (params) => ({ url: '/history/timeline', params: params ?? undefined }),
      providesTags: ['History']
    }),
    glossary: b.query<{ items: GlossaryItem[] }, { q?: string; lawId?: string } | void>({
      query: (params) => ({ url: '/glossary', params: params ?? undefined }),
      providesTags: ['Glossary']
    }),

    // ---------------------------------------------------------------- IT Academy
    itChapters: b.query<{ items: ItChapterSummary[] }, void>({ query: () => '/it/chapters', providesTags: ['It'] }),
    itChapter: b.query<ItChapterDetail, string>({ query: (slug) => `/it/chapters/${slug}`, providesTags: ['It'] }),
    itShortcuts: b.query<{ apps: Record<string, { label: string; source: { title: string; url: string } }>; items: ItShortcut[]; conflicting: string[] }, void>({
      query: () => '/it/reference/shortcuts',
      keepUnusedDataFor: 600
    }),
    itExcel: b.query<
      {
        groups: Record<string, string>;
        versions: Record<string, string>;
        items: ExcelFunctionRef[];
        errors: { code: string; cause: string; fix: string; example: string }[];
        limits: { version: string; rows: string; columns: string }[];
      },
      void
    >({ query: () => '/it/reference/excel', keepUnusedDataFor: 600 }),
    itExtensions: b.query<{ categories: Record<string, string>; items: FileExtensionRef[] }, void>({ query: () => '/it/reference/extensions', keepUnusedDataFor: 600 }),
    itGlossary: b.query<{ items: ItGlossaryEntry[] }, void>({ query: () => '/it/glossary', keepUnusedDataFor: 600 }),

    // ---------------------------------------------------------------- search
    search: b.query<SearchResults, { q: string; type?: string; category?: string; year?: number; lawId?: string }>({
      query: (params) => ({ url: '/search', params })
    }),
    suggest: b.query<{ items: { type: string; label: string; link: string }[] }, string>({
      query: (q) => ({ url: '/search/suggest', params: { q } })
    }),

    // ---------------------------------------------------------------- flashcards
    flashcards: b.query<{ cards: Flashcard[]; dueCount: number; newCount: number }, { mode?: string; category?: string; topicId?: string; limit?: number }>({
      query: (params) => ({ url: '/flashcards', params }),
      providesTags: ['Flashcards'],
      keepUnusedDataFor: 0
    }),
    flashcardStats: b.query<{ due: number; studied: number; mastered: number }, void>({ query: () => '/flashcards/stats', providesTags: ['Flashcards'] }),
    reviewFlashcard: b.mutation<{ progress: Flashcard['progress'] }, { id: string; rating: 'again' | 'hard' | 'good' | 'easy' }>({
      query: ({ id, rating }) => ({ url: `/flashcards/${id}/review`, method: 'POST', body: { rating } }),
      invalidatesTags: ['Dashboard', 'Progress']
    }),
    createPersonalCard: b.mutation<{ card: Flashcard }, { articleId: string; clauseId?: string; front?: string }>({
      query: (body) => ({ url: '/flashcards/personal', method: 'POST', body }),
      invalidatesTags: ['Flashcards']
    }),
    deletePersonalCard: b.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/flashcards/personal/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Flashcards']
    }),

    // ---------------------------------------------------------------- games
    startGame: b.mutation<GameSessionStart, { gameType: string; category?: string; topicId?: string; difficulty?: string; count?: number; mode?: 'choices' | 'typing'; skills?: string[] }>({
      query: (body) => ({ url: '/games/sessions', method: 'POST', body })
    }),
    answerGame: b.mutation<GameAnswerResult, { id: string; key: string; value: AnswerValue; hintUsed?: boolean }>({
      query: ({ id, ...body }) => ({ url: `/games/sessions/${id}/answer`, method: 'POST', body })
    }),
    finishGame: b.mutation<GameResult, { id: string; durationSec: number }>({
      query: ({ id, durationSec }) => ({ url: `/games/sessions/${id}/finish`, method: 'POST', body: { durationSec } }),
      invalidatesTags: ['Dashboard', 'Progress', 'Mistakes', 'Games']
    }),
    gameHistory: b.query<{ items: GameResult[] }, void>({ query: () => '/games/history', providesTags: ['Games'] }),

    // ---------------------------------------------------------------- exams
    examTemplates: b.query<{ items: ExamTemplate[] }, void>({ query: () => '/exams/templates' }),
    examAvailability: b.query<{ available: number }, { examType?: string; categories?: string; topicIds?: string; difficulty?: string; questionTypes?: string }>({
      query: (params) => ({ url: '/exams/availability', params })
    }),
    startExam: b.mutation<
      { id: string; shortages: { label: string; requested: number; available: number }[]; questionCount: number },
      {
        templateId?: string;
        title?: string;
        examType?: string;
        categories?: string[];
        topicIds?: string[];
        questionCount?: number;
        duration?: number;
        difficulty?: string;
        questionTypes?: string[];
        mode: 'practice' | 'exam';
        passingScore?: number;
      }
    >({
      query: (body) => ({ url: '/exams/start', method: 'POST', body }),
      invalidatesTags: ['Exams', 'Dashboard']
    }),
    activeExam: b.query<
      { attempt: { id: string; title: string; mode: string; expiresAt: string | null; remainingSec: number | null; questionCount: number; answeredCount: number } | null },
      void
    >({
      query: () => '/exams/active',
      providesTags: ['Exams']
    }),
    examAttempts: b.query<Paged<ExamAttempt & { _id: string; createdAt: string }>, { page?: number; limit?: number } | void>({
      query: (params) => ({ url: '/exams/attempts', params: params ?? undefined }),
      providesTags: ['Exams']
    }),
    examAttempt: b.query<ExamAttempt, string>({
      query: (id) => `/exams/attempts/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Exams', id }],
      keepUnusedDataFor: 0
    }),
    saveExamAnswer: b.mutation<{ saved: boolean; feedback?: Partial<ExamAttempt['questions'][number]> & { isCorrect: boolean } }, { id: string; index: number; value: AnswerValue }>({
      query: ({ id, index, value }) => ({ url: `/exams/attempts/${id}/answers/${index}`, method: 'PUT', body: { value } }),
      // Сонголтыг сервер хариулахаас өмнө харуулж, дадлагын горимд хариуг нэмж тусгана
      async onQueryStarted({ id, index, value }, { dispatch, queryFulfilled }) {
        const isEmpty = (v: AnswerValue | undefined) =>
          v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length);
        const patch = dispatch(
          api.util.updateQueryData('examAttempt', id, (draft) => {
            const q = draft.questions[index];
            if (!q) return;
            q.answer = value;
            draft.answeredCount = draft.questions.filter((x) => !isEmpty(x.answer)).length;
          })
        );
        try {
          const { data } = await queryFulfilled;
          if (data.feedback) {
            dispatch(
              api.util.updateQueryData('examAttempt', id, (draft) => {
                const q = draft.questions[index];
                if (q) Object.assign(q, data.feedback, { answer: value });
              })
            );
          }
        } catch {
          patch.undo();
        }
      }
    }),
    submitExam: b.mutation<ExamAttempt, string>({
      query: (id) => ({ url: `/exams/attempts/${id}/submit`, method: 'POST' }),
      invalidatesTags: (_r, _e, id) => [{ type: 'Exams', id }, 'Exams', 'Dashboard', 'Progress', 'Mistakes']
    }),

    // ---------------------------------------------------------------- user
    dashboard: b.query<Dashboard, void>({ query: () => '/user/dashboard', providesTags: ['Dashboard'] }),
    progress: b.query<ProgressReport, number>({ query: (range) => ({ url: '/user/progress', params: { range } }), providesTags: ['Progress'] }),
    recommendations: b.query<{ items: Recommendation[] }, void>({ query: () => '/user/recommendations', providesTags: ['Dashboard'] }),
    saveReadingProgress: b.mutation<
      { progress: ReadingProgress; newlyCompleted: boolean },
      { contentType: 'law' | 'history' | 'it'; contentId: string; lastPosition?: { articleId?: string; scrollRatio?: number; label?: string }; completedItem?: string; totalItems?: number }
    >({
      query: (body) => ({ url: '/user/reading-progress', method: 'PUT', body })
    }),
    activity: b.mutation<{ ok: boolean }, { studySeconds?: number; articlesRead?: number }>({
      query: (body) => ({ url: '/user/activity', method: 'POST', body })
    }),
    bookmarks: b.query<{ items: Bookmark[] }, { contentType?: string; contentId?: string } | void>({
      query: (params) => ({ url: '/user/bookmarks', params: params ?? undefined }),
      providesTags: ['Bookmarks']
    }),
    addBookmark: b.mutation<{ bookmark: Bookmark }, Omit<Bookmark, '_id' | 'createdAt'>>({
      query: (body) => ({ url: '/user/bookmarks', method: 'POST', body }),
      invalidatesTags: ['Bookmarks', 'Dashboard']
    }),
    removeBookmark: b.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/user/bookmarks/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Bookmarks', 'Dashboard']
    }),
    notes: b.query<Paged<Note>, { contentId?: string; q?: string; page?: number; limit?: number } | void>({
      query: (params) => ({ url: '/user/notes', params: params ?? undefined }),
      providesTags: ['Notes']
    }),
    addNote: b.mutation<{ note: Note }, Omit<Note, '_id' | 'createdAt' | 'updatedAt'>>({
      query: (body) => ({ url: '/user/notes', method: 'POST', body }),
      invalidatesTags: ['Notes', 'Dashboard']
    }),
    updateNote: b.mutation<{ note: Note }, { id: string; noteText?: string; highlightColor?: Note['highlightColor']; title?: string }>({
      query: ({ id, ...body }) => ({ url: `/user/notes/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Notes']
    }),
    deleteNote: b.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/user/notes/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Notes', 'Dashboard']
    }),
    mistakes: b.query<Paged<Mistake>, { resolved?: boolean; page?: number; limit?: number } | void>({
      query: (params) => ({ url: '/user/mistakes', params: params ? { ...params, resolved: params.resolved ? 'true' : 'false' } : undefined }),
      providesTags: ['Mistakes']
    }),
    studyPlans: b.query<{ items: StudyPlan[] }, void>({ query: () => '/user/study-plans', providesTags: ['Plans'] }),
    createStudyPlan: b.mutation<{ plan: StudyPlan }, 7 | 14 | 30>({
      query: (days) => ({ url: '/user/study-plans', method: 'POST', body: { days } }),
      invalidatesTags: ['Plans']
    }),
    setStudyTask: b.mutation<{ plan: StudyPlan }, { id: string; day: number; key: string; done: boolean }>({
      query: ({ id, ...body }) => ({ url: `/user/study-plans/${id}/tasks`, method: 'PATCH', body }),
      invalidatesTags: ['Plans', 'Dashboard']
    }),
    cancelStudyPlan: b.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/user/study-plans/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Plans']
    }),
    notifications: b.query<{ items: AppNotification[]; unread: number }, void>({ query: () => '/user/notifications', providesTags: ['Notifications'] }),
    readNotification: b.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/user/notifications/${id}/read`, method: 'POST' }),
      invalidatesTags: ['Notifications']
    }),
    readAllNotifications: b.mutation<{ ok: boolean }, void>({
      query: () => ({ url: '/user/notifications/read-all', method: 'POST' }),
      invalidatesTags: ['Notifications']
    })
  })
});

export const {
  useRegisterMutation,
  useLoginMutation,
  useMeQuery,
  useUpdateMeMutation,
  useChangePasswordMutation,
  useLawsQuery,
  useLawQuery,
  useLawArticlesQuery,
  useLawArticleQuery,
  useLawSearchQuery,
  useLawVersionsQuery,
  useLawVersionArticlesQuery,
  useLawConceptsQuery,
  useLawQuestionsQuery,
  useLazyLawQuestionAnswerQuery,
  useHistoryTopicsQuery,
  useHistoryTopicQuery,
  useHistoryEventQuery,
  useTimelineQuery,
  useGlossaryQuery,
  useItChaptersQuery,
  useItChapterQuery,
  useItShortcutsQuery,
  useItExcelQuery,
  useItExtensionsQuery,
  useItGlossaryQuery,
  useSearchQuery,
  useSuggestQuery,
  useFlashcardsQuery,
  useFlashcardStatsQuery,
  useReviewFlashcardMutation,
  useCreatePersonalCardMutation,
  useDeletePersonalCardMutation,
  useStartGameMutation,
  useAnswerGameMutation,
  useFinishGameMutation,
  useGameHistoryQuery,
  useExamTemplatesQuery,
  useExamAvailabilityQuery,
  useStartExamMutation,
  useActiveExamQuery,
  useExamAttemptsQuery,
  useExamAttemptQuery,
  useSaveExamAnswerMutation,
  useSubmitExamMutation,
  useDashboardQuery,
  useProgressQuery,
  useRecommendationsQuery,
  useSaveReadingProgressMutation,
  useActivityMutation,
  useBookmarksQuery,
  useAddBookmarkMutation,
  useRemoveBookmarkMutation,
  useNotesQuery,
  useAddNoteMutation,
  useUpdateNoteMutation,
  useDeleteNoteMutation,
  useMistakesQuery,
  useStudyPlansQuery,
  useCreateStudyPlanMutation,
  useSetStudyTaskMutation,
  useCancelStudyPlanMutation,
  useNotificationsQuery,
  useReadNotificationMutation,
  useReadAllNotificationsMutation
} = api;
