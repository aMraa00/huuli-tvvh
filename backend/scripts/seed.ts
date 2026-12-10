/**
 * Анхны өгөгдөл оруулах (давтан ажиллуулж болно — upsert хийнэ).
 *   npm run seed                — эх сурвалж, хууль, түүх, үүсгэсэн асуулт/карт, шалгалтын загвар
 *   npm run seed -- --skip-laws — хуулийг дахин импортлохгүй
 *
 * Хиймэл (mock) өгөгдөл оруулахгүй. Тестийн mock өгөгдөл зөвхөн src/tests дотор, isMock=true тэмдэгтэй үүснэ.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Types } from 'mongoose';
import { env } from '../src/config/env.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { ExamTemplate, HistoryEvent, HistoryTopic, Law, LawVersion, Source, User } from '../src/models/index.js';
import { importParsedLaw, publishLawVersion, type LawRegistryEntry } from '../src/services/lawService.js';
import { generateAll } from '../src/services/contentGenerator.js';
import { seedIt } from '../src/it/seedIt.js';
import { ensureExtraExamTemplates } from '../src/services/lawExamTemplates.js';
import { hashPassword } from '../src/services/authService.js';
import { normalizeText } from '../src/utils/text.js';
import { DATA_DIR, loadRegistry } from './importLaws.js';
import type { ParsedLaw } from '../src/services/legalinfoParser.js';

const args = process.argv.slice(2);
const SEED_ACTOR = { email: 'seed-script' };

interface SourceEntry {
  key: string;
  title: string;
  author?: string;
  publisher?: string;
  publicationYear?: number;
  pageNumber?: string;
  url?: string;
  sourceType?: string;
  verificationStatus?: string;
  notes?: string;
}

async function seedSources() {
  const file = JSON.parse(await fs.readFile(path.join(DATA_DIR, 'sources/sources.json'), 'utf8')) as { accessedAt: string; sources: SourceEntry[] };
  const byKey = new Map<string, { _id: Types.ObjectId } & SourceEntry & { accessedAt: Date }>();
  for (const s of file.sources) {
    const accessedAt = new Date(file.accessedAt);
    const doc = await Source.findOneAndUpdate(
      { title: s.title, url: s.url ?? '' },
      {
        $set: {
          title: s.title,
          author: s.author ?? '',
          publisher: s.publisher ?? '',
          publicationYear: s.publicationYear,
          pageNumber: s.pageNumber ?? '',
          url: s.url ?? '',
          sourceType: s.sourceType ?? 'other',
          accessedAt,
          verificationStatus: s.verificationStatus ?? 'verified',
          verifiedAt: s.verificationStatus === 'verified' || !s.verificationStatus ? accessedAt : undefined,
          notes: s.notes ?? ''
        }
      },
      { upsert: true, new: true }
    );
    byKey.set(s.key, { ...s, _id: doc._id, accessedAt });
  }
  console.log(`✓ Эх сурвалж: ${byKey.size}`);
  return byKey;
}

async function seedLaws() {
  const registry = await loadRegistry();
  for (const reg of registry.laws as LawRegistryEntry[]) {
    let file: { fetchedAt: string; law: ParsedLaw };
    try {
      file = JSON.parse(await fs.readFile(path.join(DATA_DIR, `laws/${reg.slug}.json`), 'utf8'));
    } catch {
      console.log(`✗ ${reg.title}: data/laws/${reg.slug}.json алга. Эхлээд "npm run import:laws" ажиллуулна уу.`);
      continue;
    }
    const res = await importParsedLaw(reg, file.law, { origin: 'legalinfo_fetch', autoPublish: true, actor: SEED_ACTOR, fetchedAt: new Date(file.fetchedAt) });
    const law = await Law.findById(res.lawId);
    if (res.status === 'no_change' && law && String(law.currentVersionId) !== res.versionId) {
      const v = await LawVersion.findById(res.versionId);
      if (v && v.verificationStatus === 'pending_review') await publishLawVersion(res.versionId, SEED_ACTOR, { notifyUsers: false });
    }
    if (law) {
      law.set({ shortName: reg.shortName, order: reg.order, labelMismatchNote: reg.labelMismatchNote ?? '', requestedLabel: reg.requestedLabel ?? '' });
      await law.save();
    }
    console.log(`✓ ${reg.title}: ${res.status === 'no_change' ? 'өөрчлөлтгүй' : `${res.versionNumber}-р хувилбар нийтлэгдлээ`} (${file.law.articleCount} зүйл)`);
  }
}

type Cited = { sources?: string[] };
function cite(keys: string[] | undefined, sources: Awaited<ReturnType<typeof seedSources>>, supports?: string) {
  return (keys ?? [])
    .map((k) => {
      const s = sources.get(k);
      if (!s) throw new Error(`Эх сурвалжийн түлхүүр олдсонгүй: ${k}`);
      return {
        sourceId: s._id,
        title: s.title,
        author: s.author,
        publisher: s.publisher,
        publicationYear: s.publicationYear,
        pageNumber: s.pageNumber,
        url: s.url,
        sourceType: s.sourceType,
        accessedAt: s.accessedAt,
        supports
      };
    });
}

async function seedHistory(sources: Awaited<ReturnType<typeof seedSources>>) {
  const file = JSON.parse(await fs.readFile(path.join(DATA_DIR, 'history/topics.json'), 'utf8')) as {
    topics: (Record<string, unknown> & Cited & { slug: string; title: string; sections: (Record<string, unknown> & Cited)[]; events: (Record<string, unknown> & Cited & { slug: string })[] })[];
  };
  let eventCount = 0;
  for (const [ti, t] of file.topics.entries()) {
    const { events, sections, sources: topicSources, ...rest } = t;
    const topic = await HistoryTopic.findOneAndUpdate(
      { slug: t.slug },
      {
        $set: {
          ...rest,
          order: (rest.order as number) ?? ti,
          sections: sections.map((s) => ({ key: s.key, heading: s.heading, body: s.body, citations: cite(s.sources, sources, String(s.heading)) })),
          sources: cite(topicSources, sources),
          verificationStatus: 'verified',
          status: 'published',
          searchText: normalizeText(`${t.title} ${rest.period ?? ''} ${rest.summary ?? ''} ${((rest.keywords as string[]) ?? []).join(' ')}`)
        }
      },
      { upsert: true, new: true }
    );
    for (const [ei, e] of events.entries()) {
      if (!e.sources?.length) throw new Error(`Эх сурвалжгүй үйл явдал: ${e.slug}`);
      await HistoryEvent.findOneAndUpdate(
        { slug: e.slug },
        {
          $set: {
            ...e,
            topicId: topic._id,
            category: topic.category,
            program: topic.program,
            eventDate: e.eventDate ? new Date(String(e.eventDate)) : undefined,
            order: ei,
            sources: cite(e.sources, sources),
            verificationStatus: 'verified',
            status: 'published',
            searchText: normalizeText(
              `${e.title} ${e.dateLabel} ${e.year} ${e.location ?? ''} ${e.summary} ${((e.people as { name: string }[]) ?? []).map((p) => p.name).join(' ')} ${((e.keywords as string[]) ?? []).join(' ')}`
            )
          }
        },
        { upsert: true }
      );
      eventCount++;
    }
  }
  console.log(`✓ Түүх: ${file.topics.length} сэдэв, ${eventCount} үйл явдал`);
}

async function seedTemplates() {
  const laws = await Law.find({ status: 'published' }).sort({ order: 1 }).lean();
  const bySlug = new Map(laws.map((l) => [l.slug, l]));
  const ids = (...slugs: string[]) => slugs.map((s) => bySlug.get(s)?._id).filter((x): x is Types.ObjectId => !!x);
  const templates: Record<string, unknown>[] = [
    {
      slug: 'benchmark-100',
      title: 'Жишиг шалгалт (100 асуулт, 90 минут)',
      description:
        'Энэ нь албан ёсны стандарт БИШ. Систем дэх жишиг загвар: хууль 60, Монголын түүх 25, тагнуулын байгууллагын түүх 15, тэнцэх босго 80%. Админ өөрчилж болно.',
      examType: 'benchmark',
      questionCount: 100,
      duration: 90,
      passingScore: 80,
      difficulty: 'mixed',
      questionDistribution: [
        { label: 'Хууль', category: 'law', count: 60 },
        { label: 'Монголын түүх', category: 'history', count: 25 },
        { label: 'Тагнуулын байгууллагын түүх', category: 'intelligence_history', count: 15 }
      ],
      defaultMode: 'exam',
      isOfficialStandard: false,
      order: 0
    },
    {
      slug: 'undsen-khuul',
      title: 'Үндсэн хуулийн шалгалт',
      examType: 'law',
      categories: ['law'],
      topicIds: ids('undsen-khuul'),
      questionCount: 30,
      duration: 30,
      order: 1
    },
    {
      slug: 'toriin-alba',
      title: 'Төрийн албаны шалгалт',
      description: 'Төрийн албаны тухай болон Төрийн албан хаагчийн ёс зүйн тухай хууль.',
      examType: 'law',
      categories: ['law'],
      topicIds: ids('toriin-albany-tukhai', 'toriin-alban-khaagchiin-yos-zuin-tukhai'),
      questionCount: 30,
      duration: 30,
      order: 2
    },
    { slug: 'tagnuulyn-khuul', title: 'Тагнуулын байгууллагын тухай хуулийн шалгалт', examType: 'law', categories: ['law'], topicIds: ids('tagnuulyn-baiguullagyn-tukhai'), questionCount: 20, duration: 20, order: 3 },
    { slug: 'guitsetgekh-ajil', title: 'Гүйцэтгэх ажлын тухай хуулийн шалгалт', examType: 'law', categories: ['law'], topicIds: ids('guitsetgekh-ajlyn-tukhai'), questionCount: 20, duration: 20, order: 4 },
    { slug: 'nuutsyn-khuul', title: 'Төрийн болон албаны нууцын тухай хуулийн шалгалт', examType: 'law', categories: ['law'], topicIds: ids('toriin-bolon-albany-nuutsyn-tukhai'), questionCount: 20, duration: 20, order: 5 },
    { slug: 'mongol-tuukh', title: 'Монголын түүхийн шалгалт', examType: 'history', categories: ['history'], questionCount: 25, duration: 25, order: 6 },
    { slug: 'tagnuulyn-tuukh', title: 'Тагнуулын байгууллагын түүхийн шалгалт', examType: 'intelligence_history', categories: ['intelligence_history'], questionCount: 15, duration: 15, order: 7 },
    { slug: 'kholimog', title: 'Холимог шалгалт', examType: 'mixed', categories: ['law', 'history', 'intelligence_history'], questionCount: 30, duration: 30, order: 8 },
    { slug: 'daily', title: 'Өдрийн богино шалгалт', description: '10 асуулт, хугацаагүй, хариу шууд харагдана.', examType: 'daily', questionCount: 10, duration: 0, defaultMode: 'practice', order: 9 },
    { slug: 'mistakes', title: 'Алдсан асуултын давтлага', description: 'Өмнө нь алдсан асуултуудаас.', examType: 'mistakes', questionCount: 20, duration: 0, defaultMode: 'practice', order: 10 }
  ];
  for (const t of templates) {
    // Админ зассан загварыг дарж бичихгүй: зөвхөн байхгүй үед үүсгэнэ.
    await ExamTemplate.updateOne({ slug: t.slug }, { $setOnInsert: { passingScore: 80, difficulty: 'mixed', defaultMode: 'exam', isActive: true, ...t } }, { upsert: true });
  }
  const extra = await ensureExtraExamTemplates();
  console.log(`✓ Шалгалтын загвар: ${templates.length + extra}`);
}

async function seedAdmin() {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    console.log('ℹ ADMIN_EMAIL, ADMIN_PASSWORD тохируулаагүй тул админ хэрэглэгч үүсгэсэнгүй.');
    return;
  }
  const email = env.ADMIN_EMAIL.toLowerCase();
  const existing = await User.findOne({ email });
  if (existing) {
    if (existing.role !== 'admin') {
      existing.role = 'admin';
      await existing.save();
    }
    console.log(`✓ Админ: ${email} (өмнө нь бүртгэлтэй)`);
    return;
  }
  await User.create({ fullName: env.ADMIN_NAME, email, passwordHash: await hashPassword(env.ADMIN_PASSWORD), role: 'admin' });
  console.log(`✓ Админ үүсгэлээ: ${email}`);
}

/** Бүх агуулгыг оруулна (тест болон CLI хоёуланд ашиглана). */
export async function seedContent(opts: { skipLaws?: boolean } = {}) {
  const sources = await seedSources();
  if (!opts.skipLaws) await seedLaws();
  await seedHistory(sources);
  const report = await generateAll();
  for (const l of report.laws) {
    console.log(`✓ ${l.law}: асуулт +${l.questions.inserted}/~${l.questions.updated}, карт +${l.flashcards.inserted}/~${l.flashcards.updated} ${JSON.stringify(l.byType)}`);
  }
  console.log(`✓ Түүх: асуулт +${report.history.questions.inserted}/~${report.history.questions.updated}, карт +${report.history.flashcards.inserted}/~${report.history.flashcards.updated} ${JSON.stringify(report.history.byType)}`);
  await seedTemplates();
  const it = await seedIt();
  console.log(
    `✓ МТ: ${it.chapters} бүлэг, асуулт +${it.questions.inserted}/~${it.questions.updated} (нийт ${it.generated.questions}), карт +${it.flashcards.inserted}/~${it.flashcards.updated}, загвар ${it.templates}`
  );
  return report;
}

async function main() {
  await connectDB(env.MONGODB_URI);
  await seedContent({ skipLaws: args.includes('--skip-laws') });
  await seedAdmin();
  await disconnectDB();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(async (e) => {
    console.error(e);
    await disconnectDB().catch(() => undefined);
    process.exit(1);
  });
}
