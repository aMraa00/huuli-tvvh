import { Types } from 'mongoose';
import { Law, LawArticle, LawVersion, Question, Flashcard, Glossary, Notification, ContentUpdate } from '../models/index.js';
import type { ParsedLaw } from './legalinfoParser.js';
import { diffArticles, type ArticleDiff } from './legalinfoParser.js';
import { normalizeText, slugify } from '../utils/text.js';
import { articleLabel } from '../utils/mn.js';
import { audit, type Actor } from './audit.js';

export interface LawRegistryEntry {
  slug: string;
  order: number;
  category: string;
  sourceUrl: string;
  sourceLawId: string;
  requestedLabel?: string;
  expectedOfficialName: string;
  title: string;
  shortName: string;
  labelMismatchNote?: string;
}

export function articleSearchText(a: { articleNumber: string; articleTitle: string; officialText: string; chapterTitle?: string }) {
  return normalizeText(`${a.articleNumber} дүгээр зүйл ${a.articleNumber} дугаар зүйл ${a.articleTitle} ${a.chapterTitle ?? ''} ${a.officialText}`);
}

function describe(reg: LawRegistryEntry, parsed: ParsedLaw): string {
  const first = parsed.articles[0];
  const purpose =
    first && /(зорилт|зорилго)/i.test(first.articleTitle)
      ? first.clauses.find((c) => c.kind !== 'amendment_note')?.text ?? ''
      : '';
  const base = `${reg.title}${parsed.enactedDateLabel ? ` — ${parsed.enactedDateLabel} батлагдсан` : ''}.`;
  return purpose ? `${base} Хуулийн ${first.articleNumber} дүгээр зүйлд: "${purpose}"` : base;
}

export interface ImportResult {
  status: 'created' | 'no_change';
  lawId: string;
  versionId: string;
  versionNumber: number;
  diff?: ArticleDiff;
}

/**
 * Татаж задалсан хуулийг шинэ хувилбар болгон хадгална. Агуулга өөрчлөгдөөгүй бол юу ч хийхгүй.
 * autoPublish=false үед хувилбар pending_review төлөвтэй үүсэж, Admin баталгаажуулах хүртэл хэрэглэгчид харагдахгүй.
 */
export async function importParsedLaw(
  reg: LawRegistryEntry,
  parsed: ParsedLaw,
  opts: { origin: 'legalinfo_fetch' | 'admin_import' | 'manual'; autoPublish: boolean; actor?: Actor; fetchedAt?: Date }
): Promise<ImportResult> {
  if (parsed.officialName.toLocaleUpperCase('mn') !== reg.expectedOfficialName.toLocaleUpperCase('mn')) {
    throw new Error(
      `Хуулийн нэр таарахгүй байна: эх сурвалж "${parsed.officialName}", бүртгэл "${reg.expectedOfficialName}". Холбоос буруу эсвэл хууль өөрчлөгдсөн байж болзошгүй.`
    );
  }

  let law = await Law.findOne({ slug: reg.slug });
  if (!law) {
    law = await Law.create({
      title: reg.title,
      slug: reg.slug,
      officialName: parsed.officialName,
      shortName: reg.shortName,
      category: reg.category,
      actType: parsed.actType || 'Монгол Улсын хууль',
      description: describe(reg, parsed),
      sourceUrl: reg.sourceUrl,
      sourceLawId: reg.sourceLawId,
      status: 'pending_review',
      order: reg.order,
      searchText: normalizeText(`${reg.title} ${reg.shortName} ${parsed.officialName}`)
    });
  }

  const latest = await LawVersion.findOne({ lawId: law._id }).sort({ versionNumber: -1 });
  if (latest && latest.contentHash === parsed.contentHash) {
    return { status: 'no_change', lawId: String(law._id), versionId: String(latest._id), versionNumber: latest.versionNumber };
  }

  let diff: ArticleDiff | undefined;
  if (law.currentVersionId) {
    const prev = await LawArticle.find({ versionId: law.currentVersionId }).select('articleNumber articleTitle officialText').lean();
    diff = diffArticles(prev, parsed.articles);
  }

  const version = await LawVersion.create({
    lawId: law._id,
    versionNumber: (latest?.versionNumber ?? 0) + 1,
    enactedDate: parsed.enactedDate ? new Date(parsed.enactedDate) : undefined,
    effectiveDate: parsed.effectiveDate ? new Date(parsed.effectiveDate) : undefined,
    amendmentDate: parsed.lastAmendmentDate ? new Date(parsed.lastAmendmentDate) : undefined,
    sourceUrl: reg.sourceUrl,
    contentHash: parsed.contentHash,
    verificationStatus: 'pending_review',
    origin: opts.origin,
    fetchedAt: opts.fetchedAt ?? new Date(),
    articleCount: parsed.articleCount,
    chapterCount: parsed.chapterCount,
    amendmentNotes: parsed.amendmentNotes,
    preamble: parsed.preamble,
    closing: parsed.closing,
    editionNote: parsed.editionNote,
    effectiveDateNote: parsed.effectiveDateNote,
    notes: parsed.legalStatusNote
  });

  await LawArticle.insertMany(
    parsed.articles.map((a) => ({
      lawId: law!._id,
      versionId: version._id,
      chapterNumber: a.chapterNumber,
      chapterTitle: a.chapterTitle,
      chapterNote: a.chapterNote ?? '',
      partTitle: a.partTitle,
      subChapterTitle: a.subChapterTitle,
      articleNumber: a.articleNumber,
      articleTitle: a.articleTitle,
      repealed: !!a.repealed,
      officialText: a.officialText,
      clauses: a.clauses,
      terms: a.terms,
      keywords: a.terms.map((t) => t.term),
      order: a.order,
      contentHash: a.contentHash,
      sourceReference: { url: reg.sourceUrl, nodeId: a.nodeId, retrievedAt: opts.fetchedAt ?? new Date() },
      searchText: articleSearchText(a)
    }))
  );

  law.set({
    legalStatus: parsed.legalStatus,
    legalStatusNote: parsed.legalStatusNote,
    lastCheckedAt: new Date(),
    lastCheckStatus: latest ? 'changed' : 'ok'
  });
  await law.save();

  if (opts.actor) {
    await audit(opts.actor, 'law.version.create', 'LawVersion', String(version._id), `${reg.title} — ${version.versionNumber}-р хувилбар үүсгэв`, undefined, {
      contentHash: parsed.contentHash,
      articleCount: parsed.articleCount
    });
  }

  if (opts.autoPublish) await publishLawVersion(String(version._id), opts.actor, { notifyUsers: false });

  return { status: 'created', lawId: String(law._id), versionId: String(version._id), versionNumber: version.versionNumber, diff };
}

/**
 * Хувилбарыг нийтлэх: өмнөх хувилбарыг устгахгүй ("superseded"), өөрчлөгдсөн зүйлтэй холбоотой
 * асуулт, картыг дахин шалгах төлөвт шилжүүлж, өөрчлөгдөөгүйг шинэ хувилбар руу холбоно.
 */
export async function publishLawVersion(versionId: string, actor?: Actor, opts: { notifyUsers?: boolean } = {}) {
  const version = await LawVersion.findById(versionId);
  if (!version) throw new Error('Хувилбар олдсонгүй');
  const law = await Law.findById(version.lawId);
  if (!law) throw new Error('Хууль олдсонгүй');

  const previousVersionId = law.currentVersionId;
  const newArticles = await LawArticle.find({ versionId: version._id }).select('articleNumber articleTitle officialText contentHash chapterNumber').lean();
  let affectedQuestions = 0;
  let affectedFlashcards = 0;

  if (previousVersionId && String(previousVersionId) !== String(version._id)) {
    const oldArticles = await LawArticle.find({ versionId: previousVersionId }).select('articleNumber contentHash').lean();
    const newByNumber = new Map(newArticles.map((a) => [a.articleNumber, a]));
    for (const old of oldArticles) {
      const next = newByNumber.get(old.articleNumber);
      const filter = { lawVersionId: previousVersionId, 'sourceReference.articleId': old._id };
      if (next && next.contentHash === old.contentHash) {
        const remap = { lawVersionId: version._id, 'sourceReference.lawVersionId': version._id, 'sourceReference.articleId': next._id };
        await Question.updateMany(filter, { $set: remap });
        await Flashcard.updateMany(filter, { $set: remap });
      } else {
        const flag = { status: 'pending_review', verificationStatus: 'needs_review', verificationNote: `Хуулийн ${old.articleNumber} дүгээр зүйл ${version.versionNumber}-р хувилбарт өөрчлөгдсөн/хасагдсан` };
        affectedQuestions += (await Question.updateMany(filter, { $set: flag })).modifiedCount;
        affectedFlashcards += (await Flashcard.updateMany(filter, { $set: { status: 'pending_review', verificationStatus: 'needs_review' } })).modifiedCount;
      }
    }
    await LawVersion.updateOne({ _id: previousVersionId }, { $set: { verificationStatus: 'superseded' } });
  }

  version.verificationStatus = 'verified';
  version.publishedAt = new Date();
  if (actor?.id) version.verifiedBy = new Types.ObjectId(actor.id);
  await version.save();

  const chapters = new Set(newArticles.map((a) => a.chapterNumber).filter(Boolean));
  law.set({
    currentVersionId: version._id,
    status: 'published',
    verifiedAt: new Date(),
    enactedDate: version.enactedDate,
    effectiveDate: version.effectiveDate,
    lastAmendmentDate: version.amendmentDate,
    articleCount: newArticles.length,
    chapterCount: chapters.size
  });
  await law.save();

  await rebuildGlossaryForLaw(String(law._id), String(version._id));

  await ContentUpdate.updateMany(
    { newVersionId: version._id, status: 'change_detected' },
    { $set: { status: 'approved', reviewedAt: new Date(), reviewedBy: actor?.id, affectedQuestions, affectedFlashcards } }
  );

  if (opts.notifyUsers !== false && previousVersionId) {
    await Notification.create({
      audience: 'all',
      type: 'law_update',
      title: `${law.title} шинэчлэгдлээ`,
      message: `${law.title}-ийн ${version.versionNumber}-р хувилбарыг нийтэллээ. Өөрчлөгдсөн зүйлүүдийг дахин уншина уу.`,
      link: `/laws/${law.slug}`
    });
  }
  if (actor) {
    await audit(actor, 'law.version.publish', 'LawVersion', String(version._id), `${law.title} — ${version.versionNumber}-р хувилбарыг нийтлэв`, undefined, {
      affectedQuestions,
      affectedFlashcards
    });
  }
  return { law, version, affectedQuestions, affectedFlashcards };
}

export async function rebuildGlossaryForLaw(lawId: string, versionId: string) {
  const law = await Law.findById(lawId);
  if (!law) return 0;
  const articles = await LawArticle.find({ versionId, 'terms.0': { $exists: true } }).lean();
  await Glossary.updateMany({ lawId: law._id }, { $set: { status: 'archived' } });
  let count = 0;
  for (const a of articles) {
    for (const t of a.terms ?? []) {
      if (!t.term || !t.definition) continue;
      const slug = slugify(t.term) || normalizeText(t.term);
      await Glossary.updateOne(
        { slug, lawId: law._id },
        {
          $set: {
            term: t.term,
            definition: t.definition,
            category: 'law',
            lawVersionId: versionId,
            articleId: a._id,
            articleNumber: a.articleNumber,
            clauseNumber: t.clauseNumber,
            sourceTitle: `${law.title}, ${articleLabel(a.articleNumber)}ийн ${t.clauseNumber}`,
            sourceUrl: law.sourceUrl,
            status: 'published',
            verificationStatus: 'auto_derived',
            searchText: normalizeText(`${t.term} ${t.definition}`)
          }
        },
        { upsert: true }
      );
      count++;
    }
  }
  return count;
}
