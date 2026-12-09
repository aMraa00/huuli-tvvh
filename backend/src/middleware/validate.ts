import type { NextFunction, Request, Response } from 'express';
import { ZodError, type ZodTypeAny, type z } from 'zod';
import { badRequest } from '../utils/http.js';

type Part = 'body' | 'query' | 'params';

/** Zod схемээр шалгаж, цэвэрлэсэн утгыг req[part]-д буцааж ононо. */
export function validate<S extends ZodTypeAny>(schema: S, part: Part = 'body') {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[part]);
    if (!result.success) return next(badRequest('Оруулсан мэдээлэл буруу байна', formatZod(result.error)));
    if (part === 'query') {
      for (const k of Object.keys(req.query)) delete req.query[k];
      Object.assign(req.query, result.data);
    } else {
      (req as unknown as Record<Part, unknown>)[part] = result.data as z.infer<S>;
    }
    next();
  };
}

export function formatZod(err: ZodError) {
  return err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
}
