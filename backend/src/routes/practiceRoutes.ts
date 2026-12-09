import { Router, type Request } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler, getPagination, paged, toObjectId } from '../utils/http.js';
import {
  answerSchema,
  availabilitySchema,
  examStartSchema,
  gameAnswerSchema,
  gameFinishSchema,
  gameStartSchema,
  gameSyncSchema,
  personalCardSchema,
  reviewSchema,
  reviewSyncSchema
} from '../validators/index.js';
import * as games from '../services/gameService.js';
import * as cards from '../services/flashcardService.js';
import * as exams from '../services/examService.js';
import { ExamTemplate } from '../models/index.js';
import { renderExamPdf } from '../services/pdfService.js';

const actor = (req: Request) => ({ userId: req.user?.id, guestKey: req.guestKey });

// ------------------------------------------------------------------ games
export const gameRoutes = Router();

gameRoutes.post(
  '/sessions',
  validate(gameStartSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json(await games.startGame(req.body, actor(req)));
  })
);
gameRoutes.post(
  '/sessions/sync',
  requireAuth,
  validate(gameSyncSchema),
  asyncHandler(async (req, res) => {
    res.json(await games.syncOfflineGame(req.body, req.user!.id));
  })
);
gameRoutes.post(
  '/sessions/:id/answer',
  validate(gameAnswerSchema),
  asyncHandler(async (req, res) => {
    res.json(await games.answerGame(req.params.id, req.body.key, req.body.value, !!req.body.hintUsed, actor(req)));
  })
);
gameRoutes.post(
  '/sessions/:id/finish',
  validate(gameFinishSchema),
  asyncHandler(async (req, res) => {
    res.json(await games.finishGame(req.params.id, req.body.durationSec, actor(req)));
  })
);
gameRoutes.get(
  '/history',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ items: await games.listGames(req.user!.id) });
  })
);

// ------------------------------------------------------------------ flashcards
export const flashcardRoutes = Router();

flashcardRoutes.get(
  '/',
  asyncHandler(async (req, res) => {
    const mode = ['due', 'new', 'all', 'mine'].includes(String(req.query.mode)) ? (String(req.query.mode) as 'due') : 'due';
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    res.json(
      await cards.getDeck(req.user?.id, {
        mode,
        limit,
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        topicId: typeof req.query.topicId === 'string' ? req.query.topicId : undefined
      })
    );
  })
);
flashcardRoutes.get(
  '/stats',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await cards.dueCount(req.user!.id));
  })
);
flashcardRoutes.post(
  '/sync',
  requireAuth,
  validate(reviewSyncSchema),
  asyncHandler(async (req, res) => {
    res.json(await cards.syncReviews(req.user!.id, req.body.reviews));
  })
);
flashcardRoutes.post(
  '/personal',
  requireAuth,
  validate(personalCardSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json({ card: await cards.createFromClause(req.user!.id, req.body) });
  })
);
flashcardRoutes.delete(
  '/personal/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    await cards.deletePersonal(req.user!.id, String(toObjectId(req.params.id)));
    res.json({ ok: true });
  })
);
flashcardRoutes.post(
  '/:id/review',
  requireAuth,
  validate(reviewSchema),
  asyncHandler(async (req, res) => {
    res.json({ progress: await cards.review(req.user!.id, String(toObjectId(req.params.id)), req.body.rating) });
  })
);

// ------------------------------------------------------------------ exams
export const examRoutes = Router();

examRoutes.get(
  '/templates',
  asyncHandler(async (_req, res) => {
    const items = await ExamTemplate.find({ isActive: true }).sort({ order: 1 }).lean();
    res.json({ items });
  })
);
examRoutes.get(
  '/availability',
  validate(availabilitySchema, 'query'),
  asyncHandler(async (req, res) => {
    res.json(await exams.availability(req.query as never, actor(req)));
  })
);
examRoutes.post(
  '/start',
  validate(examStartSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json(await exams.startExam(req.body, actor(req)));
  })
);
examRoutes.get(
  '/active',
  asyncHandler(async (req, res) => {
    res.json({ attempt: await exams.activeAttempt(actor(req)) });
  })
);
examRoutes.get(
  '/attempts',
  requireAuth,
  asyncHandler(async (req, res) => {
    const p = getPagination(req.query);
    const { items, total } = await exams.listAttempts(req.user!.id, p);
    res.json(paged(items, total, p));
  })
);
examRoutes.get(
  '/attempts/:id',
  asyncHandler(async (req, res) => {
    res.json(await exams.getAttempt(req.params.id, actor(req)));
  })
);
examRoutes.put(
  '/attempts/:id/answers/:index',
  validate(answerSchema),
  asyncHandler(async (req, res) => {
    res.json(await exams.saveAnswer(req.params.id, Number(req.params.index), req.body.value, actor(req)));
  })
);
examRoutes.post(
  '/attempts/:id/submit',
  asyncHandler(async (req, res) => {
    res.json(await exams.submitExam(req.params.id, actor(req)));
  })
);
examRoutes.get(
  '/attempts/:id/pdf',
  asyncHandler(async (req, res) => {
    const attempt = await exams.getFullResult(req.params.id, actor(req));
    const pdf = await renderExamPdf(attempt);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="exam-result-${attempt._id}.pdf"`);
    res.send(pdf);
  })
);
