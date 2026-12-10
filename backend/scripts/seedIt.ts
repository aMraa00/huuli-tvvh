/** Зөвхөн МТ модулийн агуулгыг (бүлэг, асуулт, карт, шалгалтын загвар) upsert хийнэ. Хууль, түүх, хэрэглэгчийн өгөгдөлд хүрэхгүй. */
import { env } from '../src/config/env.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { seedIt } from '../src/it/seedIt.js';

async function main() {
  await connectDB(env.MONGODB_URI);
  const it = await seedIt();
  console.log(
    `✓ МТ: ${it.chapters} бүлэг, асуулт +${it.questions.inserted}/~${it.questions.updated} (нийт ${it.generated.questions}), карт +${it.flashcards.inserted}/~${it.flashcards.updated}, загвар ${it.templates}`
  );
  await disconnectDB();
}

main().catch(async (e) => {
  console.error(e);
  await disconnectDB().catch(() => undefined);
  process.exit(1);
});
