import { Router } from 'express';
import * as c from '../controllers/lawController.js';
import { asyncHandler } from '../utils/http.js';

export const lawRoutes = Router();

lawRoutes.get('/', asyncHandler(c.listLaws));
lawRoutes.get('/:slug', asyncHandler(c.getLaw));
lawRoutes.get('/:slug/articles', asyncHandler(c.getArticles));
lawRoutes.get('/:slug/articles/:articleId', asyncHandler(c.getArticle));
lawRoutes.get('/:slug/search', asyncHandler(c.searchInLaw));
lawRoutes.get('/:slug/versions', asyncHandler(c.getVersions));
lawRoutes.get('/:slug/versions/:versionId/articles', asyncHandler(c.getVersionArticles));
lawRoutes.get('/:slug/concepts', asyncHandler(c.getConcepts));
lawRoutes.get('/:slug/questions', asyncHandler(c.getLawQuestions));
lawRoutes.get('/:slug/questions/:questionId/answer', asyncHandler(c.getLawQuestionAnswer));
