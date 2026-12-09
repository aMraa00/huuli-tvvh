import { Router } from 'express';
import * as c from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { authLimiter, requireCsrf } from '../middleware/security.js';
import { validate } from '../middleware/validate.js';
import { changePasswordSchema, loginSchema, profileSchema, registerSchema } from '../validators/index.js';
import { asyncHandler } from '../utils/http.js';

export const authRoutes = Router();

authRoutes.post('/register', authLimiter, validate(registerSchema), asyncHandler(c.register));
authRoutes.post('/login', authLimiter, validate(loginSchema), asyncHandler(c.login));
authRoutes.post('/refresh', authLimiter, requireCsrf, asyncHandler(c.refresh));
authRoutes.post('/logout', requireCsrf, asyncHandler(c.logout));
authRoutes.get('/me', requireAuth, asyncHandler(c.me));
authRoutes.patch('/me', requireAuth, validate(profileSchema), asyncHandler(c.updateMe));
authRoutes.post('/change-password', requireAuth, authLimiter, validate(changePasswordSchema), asyncHandler(c.changePassword));
