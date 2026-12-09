import Dexie, { type Table } from 'dexie';

export interface PackRow {
  key: string;
  data: unknown;
  savedAt: string;
}

export type OutboxKind = 'flashcard_review' | 'note_upsert' | 'note_delete' | 'timeline_game' | 'activity';

export interface OutboxRow {
  id?: number;
  kind: OutboxKind;
  payload: Record<string, unknown>;
  createdAt: string;
  attempts: number;
  lastError?: string;
}

export interface LocalNote {
  clientId: string;
  serverId?: string;
  contentType: 'law' | 'history_topic' | 'history_event';
  contentId: string;
  articleId?: string | null;
  title: string;
  link: string;
  selectedText: string;
  noteText: string;
  highlightColor: 'none' | 'yellow' | 'green' | 'blue' | 'pink';
  updatedAt: string;
  deleted?: boolean;
  pending?: boolean;
}

class OfflineDB extends Dexie {
  pack!: Table<PackRow, string>;
  outbox!: Table<OutboxRow, number>;
  notes!: Table<LocalNote, string>;

  constructor() {
    super('state-academy');
    this.version(1).stores({
      pack: 'key',
      outbox: '++id, kind, createdAt',
      notes: 'clientId, contentId, articleId, updatedAt'
    });
  }
}

export const db = new OfflineDB();

export async function putPack(key: string, data: unknown) {
  await db.pack.put({ key, data, savedAt: new Date().toISOString() });
}

export async function getPack<T>(key: string): Promise<T | undefined> {
  return (await db.pack.get(key))?.data as T | undefined;
}

export async function enqueue(kind: OutboxKind, payload: Record<string, unknown>) {
  await db.outbox.add({ kind, payload, createdAt: new Date().toISOString(), attempts: 0 });
  window.dispatchEvent(new CustomEvent('sa:outbox'));
}

export async function outboxCount() {
  return db.outbox.count();
}
