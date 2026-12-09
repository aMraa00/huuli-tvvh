import { API_BASE } from './config';
import { db, putPack, getPack, type OutboxRow } from './offlineDb';
import { PACK_KEYS } from './offlineResolver';

export interface PackMeta {
  generatedAt: string;
  savedAt: string;
  counts: Record<string, number>;
}

/** Нийтийн агуулгыг (хууль, түүх, нэр томьёо, карт) IndexedDB-д татаж хадгална. */
export async function downloadOfflinePack(): Promise<PackMeta> {
  const res = await fetch(`${API_BASE}/offline/pack?parts=${PACK_KEYS.join(',')}`, { credentials: 'include' });
  if (!res.ok) throw new Error('Офлайн багц татаж чадсангүй');
  const data = (await res.json()) as Record<string, unknown> & { generatedAt: string };
  const counts: Record<string, number> = {};
  for (const key of PACK_KEYS) {
    const part = data[key];
    if (part === undefined) continue;
    await putPack(key, part);
    if (Array.isArray(part)) counts[key] = part.length;
    else if (part && typeof part === 'object' && 'events' in part) counts[key] = ((part as { events: unknown[] }).events ?? []).length;
  }
  const meta: PackMeta = { generatedAt: data.generatedAt, savedAt: new Date().toISOString(), counts };
  await putPack('meta', meta);
  return meta;
}

export const getPackMeta = () => getPack<PackMeta>('meta');

export async function clearOfflinePack() {
  await db.pack.clear();
}

async function post(path: string, token: string, body: unknown) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      msg = ((await res.json()) as { error?: { message?: string } }).error?.message ?? msg;
    } catch {
      /* ignore */
    }
    const err = new Error(msg) as Error & { status: number };
    err.status = res.status;
    throw err;
  }
  return res.json();
}

let running = false;

/**
 * Офлайн үед хуримтлагдсан үйлдлийг сервер рүү илгээнэ. Оноо, SRS хуваарийг сервер
 * дахин тооцно — клиентийн тооцоонд итгэхгүй. 4xx алдаатай мөрийг (буруу өгөгдөл) хаяж,
 * сүлжээний алдаатай мөрийг дараагийн оролдлогод үлдээнэ.
 */
export async function syncOutbox(token: string | null): Promise<{ sent: number; failed: number; remaining: number }> {
  if (!token || running || !navigator.onLine) return { sent: 0, failed: 0, remaining: await db.outbox.count() };
  running = true;
  let sent = 0;
  let failed = 0;
  try {
    const rows = await db.outbox.orderBy('id').toArray();
    const byKind = (k: OutboxRow['kind']) => rows.filter((r) => r.kind === k);

    const handle = async (group: OutboxRow[], fn: () => Promise<unknown>) => {
      if (!group.length) return;
      try {
        await fn();
        await db.outbox.bulkDelete(group.map((r) => r.id!));
        sent += group.length;
      } catch (e) {
        const status = (e as { status?: number }).status ?? 0;
        if (status >= 400 && status < 500 && status !== 401 && status !== 429) {
          await db.outbox.bulkDelete(group.map((r) => r.id!));
        } else {
          await Promise.all(group.map((r) => db.outbox.update(r.id!, { attempts: r.attempts + 1, lastError: (e as Error).message })));
        }
        failed += group.length;
      }
    };

    const reviews = byKind('flashcard_review');
    await handle(reviews, () => post('/flashcards/sync', token, { reviews: reviews.map((r) => r.payload) }));

    const upserts = byKind('note_upsert');
    const deletes = byKind('note_delete');
    if (upserts.length || deletes.length) {
      await handle([...upserts, ...deletes], async () => {
        const deleted = new Set(deletes.map((d) => String(d.payload.clientId)));
        const latest = new Map<string, Record<string, unknown>>();
        for (const u of upserts) if (!deleted.has(String(u.payload.clientId))) latest.set(String(u.payload.clientId), u.payload);
        const result = (await post('/user/notes/sync', token, { upserts: [...latest.values()], deletes: [...deleted] })) as { items: { _id: string; clientId?: string }[] };
        for (const n of result.items) if (n.clientId) await db.notes.update(n.clientId, { serverId: n._id, pending: false });
        if (deleted.size) await db.notes.bulkDelete([...deleted]);
      });
    }

    for (const g of byKind('timeline_game')) await handle([g], () => post('/games/sessions/sync', token, g.payload));

    const activity = byKind('activity');
    if (activity.length) {
      const seconds = activity.reduce((s, a) => s + Number(a.payload.studySeconds ?? 0), 0);
      await handle(activity, async () => {
        for (let left = seconds; left > 0; left -= 1800) await post('/user/activity', token, { studySeconds: Math.min(1800, left) });
      });
    }
  } finally {
    running = false;
  }
  const remaining = await db.outbox.count();
  window.dispatchEvent(new CustomEvent('sa:outbox'));
  return { sent, failed, remaining };
}
