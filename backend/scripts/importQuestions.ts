/**
 * Асуулт/карт бөөнөөр импортлох (JSON эсвэл CSV).
 *   npm run import:questions -- <файл> [--flashcards] [--commit]
 * --commit байхгүй бол зөвхөн шалгаж тайлан гаргана. Импортолсон бүх зүйл
 * pending_review төлөвтэй орох бөгөөд Админ баталгаажуулах хүртэл хэрэглэгчид харагдахгүй.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../src/config/env.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Flashcard, Question } from '../src/models/index.js';
import { previewFlashcards, previewQuestions, readRows } from '../src/services/importService.js';
import { audit } from '../src/services/audit.js';

async function main() {
  const args = process.argv.slice(2);
  const file = args.find((a) => !a.startsWith('--'));
  if (!file) {
    console.error('Хэрэглээ: npm run import:questions -- <файл.json|файл.csv> [--flashcards] [--commit]');
    process.exit(1);
  }
  const isCards = args.includes('--flashcards');
  const commit = args.includes('--commit');
  const rows = readRows(await fs.readFile(path.resolve(file)), file);
  await connectDB(env.MONGODB_URI);
  const preview = isCards ? await previewFlashcards(rows) : await previewQuestions(rows);
  console.log(`Нийт ${preview.total}: зөв ${preview.valid}, алдаатай ${preview.invalid}, давхардсан ${preview.duplicates}`);
  for (const r of preview.rows.filter((x) => !x.ok)) console.log(`  мөр ${r.row}: ${r.errors.join('; ')}`);
  if (commit) {
    const docs = preview.rows.filter((r) => r.ok && r.data).map((r) => r.data!);
    const model = (isCards ? Flashcard : Question) as typeof Question;
    const inserted = docs.length ? await model.insertMany(docs as never[], { ordered: false }) : [];
    await audit({ email: 'cli-import' }, `${isCards ? 'flashcards' : 'questions'}.import`, isCards ? 'Flashcard' : 'Question', undefined, `${inserted.length} мөр CLI-аар импортлов`, undefined, { file: path.basename(file) });
    console.log(`✓ ${inserted.length} мөр pending_review төлөвтэй нэмэгдлээ.`);
  } else {
    console.log('ℹ Хадгалахын тулд --commit нэмнэ үү.');
  }
  await disconnectDB();
}

main().catch(async (e) => {
  console.error(e);
  await disconnectDB().catch(() => undefined);
  process.exit(1);
});
