import { Router } from 'express';
import { authRoutes } from './authRoutes.js';
import { lawRoutes } from './lawRoutes.js';
import { glossaryRoutes, historyRoutes } from './historyRoutes.js';
import { examRoutes, flashcardRoutes, gameRoutes } from './practiceRoutes.js';
import { userRoutes } from './userRoutes.js';
import { itRoutes } from './itRoutes.js';
import { searchRoutes } from './searchRoutes.js';
import { offlineRoutes } from './offlineRoutes.js';
import { ttsRoutes } from './ttsRoutes.js';
import { adminRoutes } from './admin/index.js';

export const apiRouter = Router();

apiRouter.use('/auth', authRoutes);
apiRouter.use('/laws', lawRoutes);
apiRouter.use('/history', historyRoutes);
apiRouter.use('/glossary', glossaryRoutes);
apiRouter.use('/it', itRoutes);
apiRouter.use('/games', gameRoutes);
apiRouter.use('/flashcards', flashcardRoutes);
apiRouter.use('/exams', examRoutes);
apiRouter.use('/user', userRoutes);
apiRouter.use('/search', searchRoutes);
apiRouter.use('/offline', offlineRoutes);
apiRouter.use('/tts', ttsRoutes);
apiRouter.use('/admin', adminRoutes);
