import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import { describeCorrect, describeGiven, type Snapshot } from './questionService.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const FONT_DIR = [path.resolve(here, '../../assets/fonts'), path.resolve(here, '../../../assets/fonts')].find((p) => fs.existsSync(p))!;

interface AttemptLike {
  _id: unknown;
  title: string;
  mode: string;
  startedAt: Date;
  submittedAt?: Date | null;
  score: number;
  maxScore: number;
  percentage: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  passingScore: number;
  passed: boolean;
  durationSec: number;
  autoSubmitted?: boolean | null;
  topicBreakdown: { label?: string | null; total?: number | null; correct?: number | null }[];
  questionSnapshots: unknown[];
  answers: { index: number; value?: unknown; isCorrect?: boolean | null }[];
}

const fmtDuration = (s: number) => `${Math.floor(s / 60)} мин ${s % 60} сек`;
const fmtDate = (d?: Date | null) => (d ? new Date(d).toLocaleString('mn-MN', { timeZone: 'Asia/Ulaanbaatar' }) : '—');

export function renderExamPdf(a: AttemptLike): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48, info: { Title: `${a.title} — үр дүн`, Author: 'STATE ACADEMY' } });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.registerFont('R', path.join(FONT_DIR, 'NotoSans-Regular.ttf'));
    doc.registerFont('B', path.join(FONT_DIR, 'NotoSans-Bold.ttf'));

    doc.font('B').fontSize(18).fillColor('#142D4E').text('STATE ACADEMY');
    doc.font('R').fontSize(10).fillColor('#64748B').text('Шалгалтын үр дүнгийн тайлан');
    doc.moveDown(0.8);
    doc.font('B').fontSize(14).fillColor('#111827').text(a.title);
    doc.font('R').fontSize(10).fillColor('#111827');
    doc.text(`Горим: ${a.mode === 'exam' ? 'Шалгалт' : 'Дадлага'}${a.autoSubmitted ? ' (хугацаа дуусаж автоматаар илгээгдсэн)' : ''}`);
    doc.text(`Эхэлсэн: ${fmtDate(a.startedAt)}   Дууссан: ${fmtDate(a.submittedAt)}   Хугацаа: ${fmtDuration(a.durationSec)}`);
    doc.moveDown(0.6);

    doc.font('B').fontSize(13).fillColor(a.passed ? '#16A34A' : '#DC2626').text(`${a.percentage}% — ${a.passed ? 'Тэнцсэн' : 'Тэнцээгүй'} (босго ${a.passingScore}%)`);
    doc.font('R').fontSize(10).fillColor('#111827').text(`Оноо: ${a.score}/${a.maxScore}   Зөв: ${a.correctCount}   Буруу: ${a.incorrectCount}   Хариулаагүй: ${a.unansweredCount}`);
    doc.moveDown(0.6);

    if (a.topicBreakdown?.length) {
      doc.font('B').fontSize(11).text('Сэдвээр');
      doc.font('R').fontSize(10);
      for (const t of a.topicBreakdown) {
        const pct = t.total ? Math.round(((t.correct ?? 0) / t.total) * 100) : 0;
        doc.text(`• ${t.label ?? ''}: ${t.correct ?? 0}/${t.total ?? 0} (${pct}%)`);
      }
      doc.moveDown(0.6);
    }

    doc.font('B').fontSize(11).text('Асуулт бүрийн дэлгэрэнгүй');
    doc.moveDown(0.3);
    const answers = new Map(a.answers.map((x) => [x.index, x]));
    a.questionSnapshots.forEach((raw, i) => {
      const s = raw as Snapshot;
      const ans = answers.get(i);
      const status = !ans || ans.value === null || ans.value === undefined || ans.value === '' ? 'Хариулаагүй' : ans.isCorrect ? 'Зөв' : 'Буруу';
      const color = status === 'Зөв' ? '#16A34A' : status === 'Буруу' ? '#DC2626' : '#64748B';
      if (doc.y > 740) doc.addPage();
      doc.font('B').fontSize(10).fillColor('#111827').text(`${i + 1}. ${s.questionText}`, { continued: false });
      if (s.blankContext && (s.blankContext.before || s.blankContext.after)) {
        doc.font('R').fontSize(9).fillColor('#64748B').text(`${s.blankContext.before ?? ''} ____ ${s.blankContext.after ?? ''}`);
      }
      doc.font('R').fontSize(9).fillColor(color).text(`${status}. Таны хариулт: ${describeGiven(s, ans?.value)}`);
      doc.fillColor('#111827').text(`Зөв хариулт: ${describeCorrect(s)}`);
      if (s.explanation) doc.fillColor('#64748B').text(`Тайлбар: ${s.explanation}`);
      const src = s.sourceReference as { title?: string; url?: string; articleNumber?: string; clauseNumber?: string } | undefined;
      if (src?.title) doc.text(`Эх сурвалж: ${src.title}${src.articleNumber ? `, ${src.articleNumber} зүйл` : ''}${src.clauseNumber ? ` ${src.clauseNumber}` : ''}${src.url ? ` — ${src.url}` : ''}`);
      doc.moveDown(0.5);
    });

    doc.moveDown(1);
    doc.font('R').fontSize(8).fillColor('#64748B').text('Энэхүү тайлан нь STATE ACADEMY сургалтын системийн дадлага/жишиг шалгалтын үр дүн бөгөөд албан ёсны шалгалтын дүн биш.');
    doc.end();
  });
}
