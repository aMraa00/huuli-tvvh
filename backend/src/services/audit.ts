import type { Request } from 'express';
import { AuditLog } from '../models/index.js';

export interface Actor {
  id?: string;
  email?: string;
  ip?: string;
}

export function actorFromReq(req: Request): Actor {
  return { id: req.user?.id, email: req.user?.email, ip: req.ip };
}

function shrink(value: unknown): unknown {
  if (value === undefined || value === null) return value;
  const json = JSON.stringify(value);
  if (json.length <= 20000) return JSON.parse(json);
  return { truncated: true, preview: json.slice(0, 20000) };
}

export async function audit(
  actor: Actor,
  action: string,
  entityType: string,
  entityId: string | undefined,
  summary: string,
  before?: unknown,
  after?: unknown
): Promise<void> {
  await AuditLog.create({
    actorId: actor.id,
    actorEmail: actor.email,
    action,
    entityType,
    entityId,
    summary,
    before: shrink(before),
    after: shrink(after),
    ip: actor.ip
  });
}
