import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { createApp } from './app.js';
import { startJobs, stopJobs } from './jobs/index.js';

async function main() {
  await connectDB(env.MONGODB_URI);
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`STATE ACADEMY API: http://localhost:${env.PORT}/api (баримт бичиг: /api/docs)`);
  });
  startJobs();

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
