import cron, { type ScheduledTask } from 'node-cron';
import { env } from '../config/env.js';
import { checkAllLaws } from '../services/lawUpdateService.js';
import { expireOverdue } from '../services/examService.js';

const tasks: ScheduledTask[] = [];
let lawCheckRunning = false;

export function startJobs() {
  if (env.isTest) return;
  tasks.push(
    cron.schedule(env.EXAM_EXPIRY_CRON, async () => {
      try {
        const n = await expireOverdue();
        if (n) console.log(`[cron] Хугацаа дууссан ${n} шалгалтыг автоматаар илгээлээ`);
      } catch (e) {
        console.error('[cron] exam expiry:', (e as Error).message);
      }
    })
  );
  if (env.LAW_UPDATE_ENABLED) {
    tasks.push(
      cron.schedule(
        env.LAW_UPDATE_CRON,
        async () => {
          if (lawCheckRunning) return;
          lawCheckRunning = true;
          try {
            const results = await checkAllLaws('cron');
            console.log('[cron] Хууль шалгалт:', results.map((r) => `${r.title}: ${r.status}`).join('; '));
          } catch (e) {
            console.error('[cron] law update:', (e as Error).message);
          } finally {
            lawCheckRunning = false;
          }
        },
        { timezone: 'Asia/Ulaanbaatar' }
      )
    );
  }
}

export function stopJobs() {
  for (const t of tasks.splice(0)) t.stop();
}
