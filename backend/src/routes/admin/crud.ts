import { Router, type Request } from 'express';
import type { Model } from 'mongoose';
import { z, type ZodTypeAny } from 'zod';
import { validate } from '../../middleware/validate.js';
import { asyncHandler, getPagination, notFound, paged, toObjectId } from '../../utils/http.js';
import { escapeRegex } from '../../utils/text.js';
import { actorFromReq, audit } from '../../services/audit.js';

export interface CrudOptions {
  name: string;
  model: Model<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  createSchema: ZodTypeAny;
  updateSchema: ZodTypeAny;
  searchFields: string[];
  filterFields?: string[];
  sort?: Record<string, 1 | -1>;
  listSelect?: string;
  /** Хадгалахаас өмнө өгөгдлийг баяжуулах (searchText гэх мэт). */
  prepare?: (data: Record<string, unknown>, req: Request, existing?: Record<string, unknown>) => Promise<Record<string, unknown>> | Record<string, unknown>;
  /** Устгахын оронд archived болгоно. */
  softDelete?: boolean;
  populate?: string;
}

export function crudRouter(o: CrudOptions) {
  const r = Router();

  r.get(
    '/',
    asyncHandler(async (req, res) => {
      const p = getPagination(req.query, 25, 200);
      const filter: Record<string, unknown> = {};
      for (const f of o.filterFields ?? []) {
        const v = req.query[f];
        if (typeof v === 'string' && v !== '') filter[f] = v === 'true' ? true : v === 'false' ? false : v;
      }
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (q) filter.$or = o.searchFields.map((f) => ({ [f]: { $regex: escapeRegex(q), $options: 'i' } }));
      let query = o.model.find(filter).sort(o.sort ?? { updatedAt: -1 }).skip(p.skip).limit(p.limit);
      if (o.listSelect) query = query.select(o.listSelect);
      if (o.populate) query = query.populate(o.populate);
      const [items, total] = await Promise.all([query.lean(), o.model.countDocuments(filter)]);
      res.json(paged(items, total, p));
    })
  );

  r.get(
    '/:id',
    asyncHandler(async (req, res) => {
      const doc = await o.model.findById(toObjectId(req.params.id)).lean();
      if (!doc) throw notFound();
      res.json({ item: doc });
    })
  );

  r.post(
    '/',
    validate(o.createSchema),
    asyncHandler(async (req, res) => {
      const data = o.prepare ? await o.prepare(req.body, req) : req.body;
      const doc = await o.model.create(data);
      await audit(actorFromReq(req), `${o.name}.create`, o.name, String(doc._id), `${o.name} үүсгэв`, undefined, doc.toObject());
      res.status(201).json({ item: doc });
    })
  );

  r.patch(
    '/:id',
    validate(o.updateSchema),
    asyncHandler(async (req, res) => {
      const doc = await o.model.findById(toObjectId(req.params.id));
      if (!doc) throw notFound();
      const before = doc.toObject();
      const data = o.prepare ? await o.prepare(req.body, req, before) : req.body;
      doc.set(data);
      await doc.save();
      await audit(actorFromReq(req), `${o.name}.update`, o.name, String(doc._id), `${o.name} засав`, before, doc.toObject());
      res.json({ item: doc });
    })
  );

  r.delete(
    '/:id',
    asyncHandler(async (req, res) => {
      const doc = await o.model.findById(toObjectId(req.params.id));
      if (!doc) throw notFound();
      const before = doc.toObject();
      if (o.softDelete) {
        doc.set('status', 'archived');
        await doc.save();
      } else {
        await doc.deleteOne();
      }
      await audit(actorFromReq(req), `${o.name}.${o.softDelete ? 'archive' : 'delete'}`, o.name, String(doc._id), `${o.name} ${o.softDelete ? 'архивлав' : 'устгав'}`, before);
      res.json({ ok: true });
    })
  );

  /** Олноор төлөв өөрчлөх (баталгаажуулах, нийтлэх, архивлах). */
  r.post(
    '/bulk-status',
    validate(
      z.object({
        ids: z.array(z.string().regex(/^[a-f0-9]{24}$/i)).min(1).max(500),
        status: z.enum(['draft', 'pending_review', 'verified', 'published', 'archived']).optional(),
        verificationStatus: z.enum(['unverified', 'auto_derived', 'pending_review', 'verified', 'needs_review', 'rejected']).optional()
      })
    ),
    asyncHandler(async (req, res) => {
      const set: Record<string, unknown> = {};
      if (req.body.status) set.status = req.body.status;
      if (req.body.verificationStatus) set.verificationStatus = req.body.verificationStatus;
      // Баталгаажаагүй агуулгыг нийтлэхгүй.
      const filter: Record<string, unknown> = { _id: { $in: req.body.ids } };
      const willBeVerified = ['verified', 'auto_derived'].includes(req.body.verificationStatus ?? '');
      if (req.body.status === 'published' && !willBeVerified) filter.verificationStatus = { $in: ['verified', 'auto_derived'] };
      const r2 = await o.model.updateMany(filter, { $set: set });
      await audit(actorFromReq(req), `${o.name}.bulk_status`, o.name, undefined, `${r2.modifiedCount} ${o.name}-ийн төлөв: ${JSON.stringify(set)}`, undefined, { ids: req.body.ids, set });
      res.json({ modified: r2.modifiedCount, skipped: req.body.ids.length - r2.matchedCount });
    })
  );

  return r;
}
