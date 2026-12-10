import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { createApp } from './app.js';
import { startJobs, stopJobs } from './jobs/index.js';
import { ensureItSeeded } from './it/seedIt.js';
import { ensureExtraExamTemplates } from './services/lawExamTemplates.js';

async function main() {
  await connectDB(env.MONGODB_URI);
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`STATE ACADEMY API: http://localhost:${env.PORT}/api (баримт бичиг: /api/docs)`);
  });
  startJobs();
  ensureExtraExamTemplates()
    .then((n) => console.log(`✓ Хууль, түүхийн нэмэлт шалгалтын загвар шалгалаа (${n})`))
    .catch((e) => console.error('Хуулийн шалгалтын загвар үүсгэхэд алдаа гарлаа:', e));
  if (env.AUTO_SEED_IT) {
    ensureItSeeded()
      .then((r) =>
        console.log(
          r.skipped
            ? `✓ МТ агуулга шинэчлэгдсэн байна (${r.hash})`
            : `✓ МТ агуулга seed хийлээ (${r.hash}): ${r.chapters} бүлэг, асуулт +${r.questions.inserted}/~${r.questions.updated}, карт +${r.flashcards.inserted}/~${r.flashcards.updated}, загвар ${r.templates}`
        )
      )
      .catch((e) => console.error('МТ агуулга seed хийхэд алдаа гарлаа:', e));
  }

  const shutdown = async (signal: string) => {
    console.log(`${signal} — сервер унтарч байна...`);
    stopJobs();
    server.close();
    await disconnectDB();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((e) => {
  console.error('Сервер эхэлсэнгүй:', e);
  process.exit(1);
});
