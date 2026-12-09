/**
 * Өгөгдлийн сангүйгээр data/ доторх файлаас асуулт, карт хэдэн ширхэг үүсэхийг урьдчилан харуулна.
 * Ашиглах: npx tsx scripts/previewContent.ts [--samples]
 */
import fs from 'node:fs';
import path from 'node:path';
import { Types } from 'mongoose';
import { DATA_DIR, loadRegistry } from './importLaws.js';
import { buildHistoryContent, buildLawContent } from '../src/services/contentGenerator.js';
import { normalizeText } from '../src/utils/text.js';

const showSamples = process.argv.includes('--samples');
const registry = await loadRegistry();
const laws = registry.laws.map((reg) => {
  const file = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'laws', `${reg.slug}.json`), 'utf8'));
  return { reg, parsed: file.law, id: new Types.ObjectId() };
});
const allNames = laws.map((l) => ({ id: String(l.id), name: l.reg.title }));
const totals: Record<string, number> = {};
let flashcards = 0;
let matchingPairs = 0;
const samples: unknown[] = [];

for (const l of laws) {
  const others = new Set(
    laws
      .filter((o) => o !== l)
      .flatMap((o) => o.parsed.articles.map((a: { articleTitle: string }) => normalizeText(a.articleTitle)))
      .filter(Boolean)
  );
  const { questions, flashcards: fcs } = buildLawContent(
    {
      law: { _id: l.id, title: l.reg.title, shortName: l.reg.shortName, officialName: l.parsed.officialName, slug: l.reg.slug, sourceUrl: l.reg.sourceUrl },
      versionId: new Types.ObjectId(),
      articles: l.parsed.articles
        .filter((a: { repealed?: boolean; chapterNote?: string }) => !a.repealed && !/хүчингүй болсонд тооц/u.test(a.chapterNote ?? ''))
        .map((a: Record<string, unknown>) => ({
          ...a,
          _id: new Types.ObjectId(),
          clauses: (a.clauses as { struck?: boolean }[]).filter((c) => !c.struck)
        }))
    },
    allNames,
    others
  );
  const byType: Record<string, number> = {};
  for (const q of questions) {
    byType[q.questionType] = (byType[q.questionType] ?? 0) + 1;
    totals[`law:${q.questionType}`] = (totals[`law:${q.questionType}`] ?? 0) + 1;
    if (q.questionType === 'matching') matchingPairs += q.pairs?.length ?? 0;
  }
  flashcards += fcs.length;
  console.log(`${l.reg.title}: ${questions.length} асуулт ${JSON.stringify(byType)}, ${fcs.length} карт`);
  if (showSamples) samples.push(...questions.filter((_, i) => i % 97 === 0).slice(0, 4), fcs[0]);
}

const topicsFile = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'history', 'topics.json'), 'utf8'));
const topics = topicsFile.topics.map((t: Record<string, unknown>) => ({ ...t, _id: new Types.ObjectId(), category: t.category ?? 'history' }));
const events = topics.flatMap((t: { _id: Types.ObjectId; category: string; events: Record<string, unknown>[] }) =>
  t.events.map((e) => ({
    ...e,
    _id: new Types.ObjectId(),
    topicId: t._id,
    category: t.category,
    eventDate: e.eventDate ? new Date(String(e.eventDate)) : null,
    people: e.people ?? [],
    memorizeDates: e.memorizeDates ?? [],
    sources: ((e.sources as string[]) ?? []).map((k) => ({ title: k }))
  }))
);
const hist = buildHistoryContent(topics, events);
const hb: Record<string, number> = {};
for (const q of hist.questions) {
  hb[q.questionType] = (hb[q.questionType] ?? 0) + 1;
  totals[`${q.category}:${q.questionType}`] = (totals[`${q.category}:${q.questionType}`] ?? 0) + 1;
  if (q.questionType === 'matching') matchingPairs += q.pairs?.length ?? 0;
}
flashcards += hist.flashcards.length;
console.log(`Түүх (${events.length} үйл явдал): ${hist.questions.length} асуулт ${JSON.stringify(hb)}, ${hist.flashcards.length} карт`);
console.log('Нийт:', JSON.stringify(totals), `карт=${flashcards}`, `хослуулах хос=${matchingPairs}`);
if (showSamples) {
  samples.push(...hist.questions.filter((_, i) => i % 41 === 0).slice(0, 5));
  fs.writeFileSync(path.join(process.env.TEMP ?? '.', 'content-samples.json'), JSON.stringify(samples, null, 2), 'utf8');
}
