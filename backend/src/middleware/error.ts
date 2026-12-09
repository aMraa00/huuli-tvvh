import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import multer from 'multer';
import { HttpError } from '../utils/http.js';
import { formatZod } from './validate.js';
import { env } from '../config/env.js';

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({ error: { message: `Хаяг олдсонгүй: ${req.method} ${req.path}` } });
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: { message: err.message, details: err.details } });
  }
  if (err instanceof ZodError) {
    return res.status(400).json({ error: { message: 'Оруулсан мэдээлэл буруу байна', details: formatZod(err) } });
  }
  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ path: e.path, message: e.message }));
    return res.status(400).json({ error: { message: 'Өгөгдөл шалгалтад тэнцсэнгүй', details } });
  }
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ error: { message: `Буруу утга: ${err.path}` } });
  }
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: { message: `Файл хүлээн авахад алдаа гарлаа: ${err.message}` } });
  }
  const anyErr = err as { code?: number; type?: string; status?: number; message?: string };
  if (anyErr?.code === 11000) {
    return res.status(409).json({ error: { message: 'Ийм мэдээлэл аль хэдийн бүртгэгдсэн байна' } });
  }
  if (anyErr?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { message: 'JSON формат буруу байна' } });
  }
  if (anyErr?.type === 'entity.too.large') {
    return res.status(413).json({ error: { message: 'Хүсэлтийн хэмжээ хэт их байна' } });
  }
  if (!env.isTest) console.error(err);
  res.status(500).json({ error: { message: 'Серверийн алдаа гарлаа', ...(env.isProd ? {} : { debug: anyErr?.message }) } });
}
