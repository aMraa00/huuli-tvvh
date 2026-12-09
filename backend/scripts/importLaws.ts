/**
 * Хуулийн эхийг legalinfo.mn-ээс татаж data/laws/<slug>.json болгон хадгална.
 *   npm run import:laws                 — бүх хуулийг онлайнаар татна
 *   npm run import:laws -- --offline    — data/sources/raw/<slug>.html кэшээс задална
 *   npm run import:laws -- --slug=undsen-khuul
 *   npm run import:laws -- --db         — мөн MongoDB-д шинэ хувилбар (pending_review) болгон оруулна
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseLegalinfoHtml } from '../src/services/legalinfoParser.js';
import { fetchLegalinfoHtml } from '../src/services/legalinfoFetcher.js';
import type { LawRegistryEntry } from '../src/services/lawService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.resolve(__dirname, '../../data');

export async function loadRegistry(): Promise<{ verifiedAt: string; laws: LawRegistryEntry[] }> {
  return JSON.parse(await fs.readFile(path.join(DATA_DIR, 'laws/registry.json'), 'utf8'));
}

async function main() {
  const args = process.argv.slice(2);
  const offline = args.includes('--offline');
  const toDb = args.includes('--db');
  const only = args.find((a) => a.startsWith('--slug='))?.split('=')[1];
  const registry = await loadRegistry();
  const rawDir = path.join(DATA_DIR, 'sources/raw');
  await fs.mkdir(rawDir, { recursive: true });

  const report: string[] = [];
  for (const reg of registry.laws) {
    if (only && reg.slug !== only) continue;
    const rawPath = path.join(rawDir, `${reg.slug}.html`);
    let html: string;
    const fetchedAt = new Date();
    try {
      if (offline) {
        html = await fs.readFile(rawPath, 'utf8');
      } else {
        html = await fetchLegalinfoHtml(reg.sourceUrl);
        await fs.writeFile(rawPath, html, 'utf8');
        await new Promise((r) => setTimeout(r, 1500));
      }
    } catch (err) {
      report.push(`✗ ${reg.title}: эх сурвалж авч чадсангүй — ${(err as Error).message}`);
      continue;
    }

    const parsed = parseLegalinfoHtml(html);
    if (parsed.officialName.toLocaleUpperCase('mn') !== reg.expectedOfficialName.toLocaleUpperCase('mn')) {
      report.push(`✗ ${reg.title}: нэр таарахгүй ("${parsed.officialName}") — импорт хийгдсэнгүй`);
      continue;
    }
    const out = {
      registry: reg,
      fetchedAt: fetchedAt.toISOString(),
      sourceUrl: reg.sourceUrl,
      parserVersion: 1,
      law: parsed
    };
    await fs.writeFile(path.join(DATA_DIR, `laws/${reg.slug}.json`), JSON.stringify(out, null, 2), 'utf8');
    const terms = parsed.articles.reduce((s, a) => s + a.terms.length, 0);
    report.push(
      `✓ ${reg.title}: ${parsed.articleCount} зүйл, ${parsed.chapterCount} бүлэг, ${terms} нэр томьёо, баталсан ${parsed.enactedDate ?? '—'}, мөрдөх ${parsed.effectiveDate ?? '—'}, сүүлийн өөрчлөлт ${parsed.lastAmendmentDate ?? '—'}, төлөв ${parsed.legalStatus}`
    );

    if (toDb) {
      const { connectDB, disconnectDB } = await import('../src/config/db.js');
      const { importParsedLaw } = await import('../src/services/lawService.js');
      await connectDB();
      const res = await importParsedLaw(reg, parsed, { origin: 'legalinfo_fetch', autoPublish: false, fetchedAt });
      report.push(`   DB: ${res.status === 'no_change' ? 'өөрчлөлтгүй' : `${res.versionNumber}-р хувилбар pending_review төлөвтэй үүслээ`}`);
      await disconnectDB();
    }
  }
  console.log(report.join('\n'));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
