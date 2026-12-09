import { Router } from 'express';
import * as c from '../controllers/historyController.js';
import { asyncHandler } from '../utils/http.js';

export const historyRoutes = Router();

historyRoutes.get('/topics', asyncHandler(c.listTopics));
historyRoutes.get('/topics/:slug', asyncHandler(c.getTopic));
historyRoutes.get('/events/:slug', asyncHandler(c.getEvent));
historyRoutes.get('/timeline', asyncHandler(c.timeline));

export const glossaryRoutes = Router();
glossaryRoutes.get('/', asyncHandler(c.glossary));
