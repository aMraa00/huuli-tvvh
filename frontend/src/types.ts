export type Category = 'law' | 'history' | 'intelligence_history' | 'it';
export type Provenance = 'official_public_sample' | 'historical_public_sample' | 'source_based_practice' | 'original_practice';
export interface QuestionMedia {
  table?: string[][];
  icon?: string;
}
export type Difficulty = 'easy' | 'medium' | 'hard';
export type QuestionType = 'single_choice' | 'multiple_choice' | 'true_false' | 'fill_blank' | 'ordering' | 'matching' | 'short_answer';
export type AnswerValue = string | boolean | string[] | Record<string, string> | null;

export interface User {
  _id: string;
  id?: string;
  fullName: string;
  email: string;
  avatar: string;
  role: 'student' | 'admin';
  isActive: boolean;
  dailyGoal: { minutes: number; cards: number };
  totalXP: number;
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string | null;
  preferences: { readerTheme: 'light' | 'dark' | 'sepia'; fontSize: number; lineHeight: number; sound: boolean; animations: boolean; ttsRate: number };
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  csrfToken?: string;
  user: User;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages?: number;
}

export interface ReadingProgress {
  progressPercentage: number;
  completedItems?: string[];
  lastPosition?: { articleId?: string; scrollRatio?: number; label?: string };
  lastReadAt?: string;
}

export interface Law {
  _id: string;
  title: string;
  slug: string;
  officialName: string;
  shortName?: string;
  category: string;
  actType: string;
  description: string;
  sourceUrl: string;
  currentVersionId: string;
  legalStatus: 'in_force' | 'repealed' | 'unknown';
  legalStatusNote?: string;
  enactedDate?: string;
  effectiveDate?: string;
  effectiveNote?: string;
  lastAmendmentDate?: string;
  chapterCount: number;
  articleCount: number;
  verifiedAt?: string;
  lastCheckedAt?: string;
  lastCheckStatus?: 'ok' | 'changed' | 'failed' | 'never';
  requestedLabel?: string;
  labelMismatchNote?: string;
  progress?: ReadingProgress | null;
}

export interface LawVersion {
  _id: string;
  versionNumber: number;
  enactedDate?: string;
  effectiveDate?: string;
  amendmentDate?: string;
  sourceUrl: string;
  verificationStatus?: string;
  fetchedAt?: string;
  publishedAt?: string;
  articleCount?: number;
  amendmentNotes?: string[];
  preamble?: string[];
  closing?: string[];
  editionNote?: string;
  effectiveDateNote?: string;
}

export interface TocItem {
  _id: string;
  chapterNumber: string;
  chapterTitle: string;
  chapterNote?: string;
  partTitle?: string;
  subChapterTitle?: string;
  articleNumber: string;
  articleTitle: string;
  repealed?: boolean;
  order: number;
}

export interface Clause {
  _id: string;
  number: string;
  text: string;
  kind: 'clause' | 'subclause' | 'paragraph' | 'amendment_note';
  level: number;
  struck?: boolean;
}

export interface Article extends TocItem {
  lawId: string;
  versionId: string;
  officialText: string;
  clauses: Clause[];
  simplifiedExplanation?: string;
  simplifiedStatus?: string;
  keywords: string[];
  terms: { term: string; definition: string; clauseNumber: string }[];
  sourceReference?: { url?: string; nodeId?: string; retrievedAt?: string };
}

export interface Citation {
  sourceId?: string;
  title: string;
  author?: string;
  publisher?: string;
  publicationYear?: number;
  pageNumber?: string;
  url?: string;
  sourceType?: string;
  accessedAt?: string;
  supports?: string;
}

export interface HistoryTopic {
  _id: string;
  title: string;
  slug: string;
  category: 'history' | 'intelligence_history';
  program: 'core' | 'additional';
  period: string;
  startYear?: number;
  endYear?: number;
  summary: string;
  sections?: { key?: string; heading: string; body: string; citations: Citation[] }[];
  keywords: string[];
  sources?: Citation[];
  eventCount?: number;
  verificationStatus?: string;
  /** Жагсаалтад хувиар (number), дэлгэрэнгүйд тусдаа progress объект ирнэ */
  progress?: number | null;
}

export interface HistoryEvent {
  _id: string;
  topicId: string;
  title: string;
  slug: string;
  category: 'history' | 'intelligence_history';
  program: 'core' | 'additional';
  year: number;
  eventDate?: string;
  dateLabel: string;
  datePrecision?: string;
  calendarNote?: string;
  location: string;
  summary: string;
  content?: string;
  causes?: string[];
  outcomes?: string[];
  significance?: string;
  people: { name: string; role?: string }[];
  images?: { url: string; caption?: string; credit?: string; license?: string }[];
  keywords: string[];
  memorizeDates: { label: string; date: string }[];
  sources?: Citation[];
}

export interface GlossaryItem {
  _id: string;
  term: string;
  slug: string;
  definition: string;
  category: string;
  lawId?: { _id: string; title: string; slug: string } | string;
  articleId?: string;
  articleNumber?: string;
  clauseNumber?: string;
  sourceTitle?: string;
  sourceUrl?: string;
}

export interface SourceReference {
  title?: string;
  url?: string;
  lawId?: string;
  articleId?: string;
  articleNumber?: string;
  clauseNumber?: string;
  eventId?: string;
  topicId?: string;
  author?: string;
  publisher?: string;
  publicationYear?: number;
  pageNumber?: string;
}

export interface ExamQuestion {
  index: number;
  questionId: string;
  questionType: QuestionType;
  questionText: string;
  category: Category;
  topicLabel: string;
  difficulty: Difficulty;
  options: { id: string; text: string }[];
  left?: { id: string; text: string }[];
  right?: { id: string; text: string }[];
  blankContext?: { before?: string; after?: string };
  hint?: string;
  answer?: AnswerValue;
  isCorrect?: boolean;
  correctAnswer?: AnswerValue;
  acceptedAnswers?: string[];
  explanation?: string;
  sourceReference?: SourceReference;
  pairs?: { id: string; left: string; right: string }[];
  provenance?: Provenance;
  skill?: string;
  media?: QuestionMedia;
}

export interface ExamAttempt {
  id: string;
  title: string;
  mode: 'practice' | 'exam';
  status: 'in_progress' | 'submitted' | 'expired';
  config: { questionCount: number; duration: number; categories?: string[]; requestedCount: number; actualCount: number; shortages: { label: string; requested: number; available: number }[] };
  startedAt: string;
  serverNow: string;
  remainingSec: number | null;
  timeLimitSec: number;
  questionCount: number;
  answeredCount: number;
  questions: ExamQuestion[];
  score?: number;
  maxScore?: number;
  percentage?: number;
  correctCount?: number;
  incorrectCount?: number;
  unansweredCount?: number;
  passingScore: number;
  passed?: boolean;
  durationSec?: number;
  topicBreakdown?: { label: string; category: string; topicId?: string; total: number; correct: number }[];
  earnedXP?: number;
  submittedAt?: string;
  autoSubmitted?: boolean;
}

export interface ExamTemplate {
  _id: string;
  slug: string;
  title: string;
  description: string;
  examType: string;
  categories: Category[];
  topicIds: string[];
  questionCount: number;
  duration: number;
  passingScore: number;
  difficulty: string;
  questionTypes: QuestionType[];
  questionDistribution: { label: string; category?: Category; topicIds: string[]; count: number }[];
  defaultMode: 'practice' | 'exam';
  isOfficialStandard: boolean;
  isActive: boolean;
  order: number;
}

export interface Flashcard {
  _id: string;
  category: Category;
  topicType: 'law' | 'history_topic' | 'it_chapter';
  topicId: string;
  topicLabel: string;
  front: string;
  back: string;
  explanation?: string;
  difficulty: Difficulty;
  sourceReference?: SourceReference;
  createdFromUserId?: string;
  progress?: { nextReviewAt: string; masteryLevel: number; repetitionCount: number; step: number; lastRating?: string } | null;
}

export interface GameResult {
  id: string;
  gameType: string;
  category: string;
  difficulty: string;
  status: 'active' | 'finished';
  score: number;
  accuracy: number;
  correctCount: number;
  incorrectCount: number;
  bestStreak: number;
  hintsUsed: number;
  duration: number;
  earnedXP: number;
  finishedAt?: string;
  itemCount: number;
  duplicate?: boolean;
  missed?: {
    _id: string;
    questionText?: string;
    questionType?: string;
    correctAnswer?: AnswerValue;
    explanation?: string;
    blankContext?: { before?: string; after?: string };
    pairs?: { id: string; left: string; right: string }[];
    sourceReference?: SourceReference;
    topicLabel?: string;
    topicId?: string;
    title?: string;
    dateLabel?: string;
    options?: { id: string; text: string }[];
    skill?: string;
    media?: QuestionMedia;
  }[];
}

// ---------------------------------------------------------------- IT Academy
export interface ItSourceRef {
  title: string;
  url: string;
  publisher: string;
  accessedAt?: string;
}

export interface ItChapterSummary {
  _id: string;
  slug: string;
  number: number;
  title: string;
  icon: string;
  summary: string;
  objectives: string[];
  targetQuestionCount: number;
  versionNote?: string;
  questionCount: number;
  progress: { progressPercentage: number; completedItems?: string[]; lastReadAt?: string } | null;
}

export interface ItChapter extends Omit<ItChapterSummary, 'questionCount' | 'progress'> {
  sections: { key: string; heading: string; body: string }[];
  terms: { abbr?: string; en: string; mn: string; def: string }[];
  tables: { title: string; headers: string[]; rows: string[][] }[];
  steps: { title: string; items: string[] }[];
  examples: string[];
  mistakes: string[];
  memorize: string[];
  formulas?: { name: string; syntax: string; example: string; note?: string }[];
  examSummary: string[];
  conclusion: string;
  shortcutApps?: string[];
  labLinks?: { to: string; label: string }[];
  lawSlugs?: string[];
  sources: ItSourceRef[];
}

export interface ItChapterDetail {
  chapter: ItChapter;
  prev: { slug: string; number: number; title: string } | null;
  next: { slug: string; number: number; title: string } | null;
  questionCount: number;
  flashcardCount: number;
  laws: { _id: string; slug: string; title: string; shortName?: string }[];
  progress: ReadingProgress | null;
}

export interface ItShortcut {
  id: string;
  app: 'windows' | 'word' | 'excel' | 'powerpoint' | 'browser';
  keys: string;
  action: string;
  mn: string;
  example?: string;
  note?: string;
}

export interface ExcelFunctionRef {
  name: string;
  group: string;
  syntax: string;
  purpose: string;
  args: { name: string; mn: string }[];
  example: { table: (string | number)[][]; formula: string; result: string; explain?: string };
  errors: string[];
  version: string;
  volatile?: boolean;
}

export interface FileExtensionRef {
  ext: string;
  category: string;
  name: string;
  mn: string;
  apps: string;
  risk?: string;
}

export interface ItGlossaryEntry {
  abbr?: string;
  en: string;
  mn: string;
  def: string;
  chapters: { slug: string; number: number; title: string }[];
}

export interface Dashboard {
  user: { fullName: string; totalXP: number; currentStreak: number; longestStreak: number; dailyGoal: { minutes: number; cards: number } };
  today: { studyMinutes: number; completedCards: number; completedExams: number; completedGames: number; earnedXP: number };
  week: { studyMinutes: number; completedCards: number; accuracy: number | null; earnedXP: number; activeDays: number };
  dueCards: number;
  openMistakes: number;
  bookmarks: number;
  notes: number;
  continueReading: { type: string; title: string; link: string; progress: number; label: string }[];
  lastExam: { _id: string; title: string; percentage: number; passed: boolean; submittedAt: string } | null;
  activeExam: { _id?: string; id?: string; title: string; remainingSec?: number | null } | null;
  hasAnyActivity: boolean;
}

export interface ProgressReport {
  rangeDays: number;
  daily: { date: string; studyMinutes: number; completedCards: number; correctAnswers: number; totalAnswers: number; earnedXP: number }[];
  heatmap: { date: string; minutes: number; cards: number; answers: number }[];
  examTrend: { id: string; title: string; percentage: number; passed: boolean; date: string; mode: string }[];
  games: { gameType: string; count: number; avgAccuracy: number; bestScore: number; totalXP: number }[];
  topicAccuracy: { label: string; category: string; total: number; correct: number; accuracy: number }[];
  lawLevels: { id: string; title: string; slug: string; progress: number }[];
  historyLevels: { id: string; title: string; slug: string; program: string; progress: number }[];
  mostMissed: { id: string; wrongCount: number; lastWrongAt: string; question: { _id: string; questionText: string; topicLabel: string; sourceReference?: SourceReference } | null }[];
}

export interface Recommendation {
  type: string;
  title: string;
  reason: string;
  link: string;
  priority: number;
}

export interface StudyPlan {
  _id: string;
  days: 7 | 14 | 30;
  startDate: string;
  status: 'active' | 'completed' | 'cancelled';
  items: { day: number; date: string; tasks: { key: string; type: string; label: string; link: string; done: boolean }[] }[];
}

export interface Mistake {
  _id: string;
  questionId: {
    _id: string;
    questionText: string;
    questionType: QuestionType;
    options?: { id: string; text: string }[];
    correctAnswer?: AnswerValue;
    acceptedAnswers?: string[];
    blankContext?: { before?: string; after?: string };
    explanation?: string;
    sourceReference?: SourceReference;
    topicLabel?: string;
    pairs?: { id: string; left: string; right: string }[];
  } | null;
  category: string;
  topicLabel: string;
  wrongCount: number;
  correctStreak: number;
  lastWrongAt: string;
  lastSource: 'exam' | 'game';
  resolved: boolean;
  locked?: boolean;
}

export interface Bookmark {
  _id: string;
  contentType: 'law' | 'article' | 'history_topic' | 'history_event' | 'glossary' | 'it_chapter';
  contentId: string;
  articleId?: string | null;
  title: string;
  subtitle: string;
  link: string;
  createdAt: string;
}

export interface Note {
  _id: string;
  clientId?: string;
  contentType: 'law' | 'history_topic' | 'history_event' | 'it_chapter';
  contentId: string;
  articleId?: string | null;
  title: string;
  link: string;
  selectedText: string;
  noteText: string;
  highlightColor: 'none' | 'yellow' | 'green' | 'blue' | 'pink';
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  _id: string;
  audience: string;
  type: string;
  title: string;
  message: string;
  link: string;
  createdAt: string;
  read?: boolean;
}

export interface SearchResults {
  q: string;
  total: number;
  results: {
    laws: { id: string; title: string; slug: string; link: string; snippet?: string }[];
    articles: { id: string; lawTitle: string; articleNumber: string; articleTitle: string; snippet: string; link: string }[];
    historyTopics: { id: string; title: string; snippet?: string; link: string }[];
    historyEvents: { id: string; title: string; dateLabel?: string; snippet?: string; link: string }[];
    glossary: { id: string; term: string; definition: string; source: string; link: string }[];
    questions?: { id: string; questionText: string; topicLabel?: string; link: string }[];
  };
}
