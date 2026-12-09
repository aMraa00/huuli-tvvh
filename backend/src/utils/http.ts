import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { Types } from 'mongoose';

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
  }
}

export const badRequest = (msg = 'Хүсэлт буруу байна', details?: unknown) => new HttpError(400, msg, details);
export const unauthorized = (msg = 'Нэвтрэх шаардлагатай') => new HttpError(401, msg);
export const forbidden = (msg = 'Танд энэ үйлдлийг хийх эрх байхгүй') => new HttpError(403, msg);
export const notFound = (msg = 'Мэдээлэл олдсонгүй') => new HttpError(404, msg);
export const conflict = (msg = 'Давхардсан мэдээлэл') => new HttpError(409, msg);

export function asyncHandler<T extends Request = Request>(
  fn: (req: T, res: Response, next: NextFunction) => Promise<unknown>
): RequestHandler {
  return (req, res, next) => {
    fn(req as T, res, next).catch(next);
  };
}

export function toObjectId(id: unknown, label = 'ID'): Types.ObjectId {
  if (typeof id !== 'string' || !Types.ObjectId.isValid(id)) throw badRequest(`${label} буруу байна`);
  return new Types.ObjectId(id);
}

export function isObjectId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-f0-9]{24}$/i.test(id);
}

export interface Pagination {
  page: number;
  limit: number;
  skip: number;
}

export function getPagination(query: Record<string, unknown>, defLimit = 20, maxLimit = 100): Pagination {
  const page = Math.max(1, Number.parseInt(String(query.page ?? '1'), 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number.parseInt(String(query.limit ?? defLimit), 10) || defLimit));
  return { page, limit, skip: (page - 1) * limit };
}

export function paged<T>(items: T[], total: number, p: Pagination) {
  return { items, total, page: p.page, limit: p.limit, pages: Math.max(1, Math.ceil(total / p.limit)) };
}
