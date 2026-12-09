/**
 * Нийтлэгдсэн хууль, баталгаажсан түүхээс асуулт, карт дахин үүсгэх.
 *   npm run generate:content            — бүгд
 *   npm run generate:content -- <slug>  — нэг хууль
 *   npm run generate:content -- history — зөвхөн түүх
 * Админ зассан, баталгаажуулсан, татгалзсан агуулгыг дарж бичихгүй.
 */
import { env } from '../src/config/env.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Law } from '../src/models/index.js';
import { generateAll, generateForHistory, generateForLaw } from '../src/services/contentGenerator.js';

async function main() {
  const target = process.argv[2];
  await connectDB(env.MONGODB_URI);
  if (!target) {
    const r = await generateAll();
    for (const l of r.laws) console.log(`✓ ${l.law}: асуулт ${JSON.stringify(l.questions)}, карт ${JSON.stringify(l.flashcards)}`);
    console.log(`✓ Түүх: асуулт ${JSON.stringify(r.history.questions)}, карт ${JSON.stringify(r.history.flashcards)}`);
  } else if (target === 'history') {
    const r = await generateForHistory();
    console.log(`✓ Түүх: асуулт ${JSON.stringify(r.questions)}, карт ${JSON.stringify(r.flashcards)}`);
  } else {
    const law = await Law.findOne({ slug: target }).lean();
    if (!law) throw new Error(`"${target}" slug-тай хууль олдсонгүй`);
    const r = await generateForLaw(law._id);
    if (!r) throw new Error('Баталгаажсан хувилбаргүй хууль');
    console.log(`✓ ${r.law}: асуулт ${JSON.stringify(r.questions)}, карт ${JSON.stringify(r.flashcards)}`);
  }
  await disconnectDB();
}

main().catch(async (e) => {
  console.error(e);
  await disconnectDB().catch(() => undefined);
  process.exit(1);
});
