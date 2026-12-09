import { ContentUpdate, Law, LawVersion, Notification } from '../models/index.js';
import { fetchLegalinfoHtml } from './legalinfoFetcher.js';
import { parseLegalinfoHtml } from './legalinfoParser.js';
import { importParsedLaw, type LawRegistryEntry } from './lawService.js';
import type { Actor } from './audit.js';

export interface CheckResult {
  lawId: string;
  title: string;
  status: 'no_change' | 'change_detected' | 'fetch_failed' | 'pending_exists';
  message: string;
  contentUpdateId?: string;
}

export function registryFromLaw(law: { slug: string; order?: number | null; category?: string | null; sourceUrl: string; sourceLawId?: string | null; officialName?: string | null; title: string; shortName?: string | null }): LawRegistryEntry {
  return {
    slug: law.slug,
    order: law.order ?? 0,
    category: law.category ?? 'other',
    sourceUrl: law.sourceUrl,
    sourceLawId: law.sourceLawId ?? '',
    expectedOfficialName: law.officialName ?? law.title,
    title: law.title,
    shortName: law.shortName ?? law.title
  };
}

/**
 * Нэг хуулийг эх сурвалжтай тулгана. Өөрчлөлт илэрвэл шинэ хувилбарыг pending_review төлөвтэй үүсгэж,
 * админд мэдэгдэнэ. Эх сурвалжид холбогдож чадаагүй бол юу ч өөрчлөхгүй, зөвхөн алдааг тэмдэглэнэ.
 */
export async function checkLaw(lawId: string, trigger: 'cron' | 'manual', actor?: Actor): Promise<CheckResult> {
  const law = await Law.findById(lawId);
  if (!law) throw new Error('Хууль олдсонгүй');
  const base = { lawId: String(law._id), title: law.title };
  const current = law.currentVersionId ? await LawVersion.findById(law.currentVersionId).lean() : null;

  let parsed;
  try {
    const html = await fetchLegalinfoHtml(law.sourceUrl);
    parsed = parseLegalinfoHtml(html);
  } catch (err) {
    const message = (err as Error).message;
    await ContentUpdate.create({ lawId: law._id, status: 'fetch_failed', trigger, previousVersionId: current?._id, previousHash: current?.contentHash, error: message });
    law.set({ lastCheckedAt: new Date(), lastCheckStatus: 'failed' });
    await law.save();
    return { ...base, status: 'fetch_failed', message: `Эх сурвалжид холбогдож чадсангүй: ${message}` };
  }

  if (current && current.contentHash === parsed.contentHash) {
    await ContentUpdate.create({ lawId: law._id, status: 'no_change', trigger, previousVersionId: current._id, previousHash: current.contentHash, newHash: parsed.contentHash });
    law.set({ lastCheckedAt: new Date(), lastCheckStatus: 'ok' });
    await law.save();
    return { ...base, status: 'no_change', message: 'Өөрчлөлт илрээгүй' };
  }

  let result;
  try {
    result = await importParsedLaw(registryFromLaw(law), parsed, { origin: 'legalinfo_fetch', autoPublish: false, actor, fetchedAt: new Date() });
  } catch (err) {
    const message = (err as Error).message;
    await ContentUpdate.create({ lawId: law._id, status: 'fetch_failed', trigger, previousVersionId: current?._id, error: message });
    law.set({ lastCheckedAt: new Date(), lastCheckStatus: 'failed' });
    await law.save();
    return { ...base, status: 'fetch_failed', message };
  }

  if (result.status === 'no_change') {
    law.set({ lastCheckedAt: new Date(), lastCheckStatus: 'changed' });
    await law.save();
    return { ...base, status: 'pending_exists', message: 'Өөрчлөлттэй хувилбар аль хэдийн хянагдахаар хүлээгдэж байна' };
  }

  const update = await ContentUpdate.create({
    lawId: law._id,
    status: 'change_detected',
    trigger,
    previousVersionId: current?._id,
    newVersionId: result.versionId,
    previousHash: current?.contentHash,
    newHash: parsed.contentHash,
    diff: result.diff ?? { added: [], removed: [], changed: [] }
  });
  const d = result.diff;
  await Notification.create({
    audience: 'admins',
    type: 'law_update',
    title: `${law.title}: өөрчлөлт илэрлээ`,
    message: d
      ? `Нэмэгдсэн ${d.added.length}, хасагдсан ${d.removed.length}, өөрчлөгдсөн ${d.changed.length} зүйл. Хянаж баталгаажуулна уу.`
      : 'Шинэ хувилбар үүслээ. Хянаж баталгаажуулна уу.',
    link: `/admin?tab=updates&id=${update._id}`
  });
  return { ...base, status: 'change_detected', message: 'Өөрчлөлт илэрч, шинэ хувилбар хянагдахаар хүлээгдэж байна', contentUpdateId: String(update._id) };
}

export async function checkAllLaws(trigger: 'cron' | 'manual', actor?: Actor) {
  const laws = await Law.find({ status: { $ne: 'archived' }, sourceUrl: /legalinfo\.mn/ }).select('_id').lean();
  const results: CheckResult[] = [];
  for (const l of laws) {
    results.push(await checkLaw(String(l._id), trigger, actor));
    await new Promise((r) => setTimeout(r, 3000));
  }
  return results;
}
