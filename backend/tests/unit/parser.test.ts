import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { diffArticles, parseLegalinfoHtml, parseMongolianDate, parseMongolianOrdinal } from '../../src/services/legalinfoParser.js';
import { parseLawUpload, plainTextToLegalHtml } from '../../src/services/importService.js';
import { articleLabel, chapterLabel, gen } from '../../src/utils/mn.js';

const RAW = path.resolve(__dirname, '../../../data/sources/raw');

describe('Монгол дугаар, огноо', () => {
  it('үгээр бичсэн дугаар', () => {
    expect(parseMongolianOrdinal('НЭГДҮГЭЭР')).toBe(1);
    expect(parseMongolianOrdinal('АРАВДУГААР')).toBe(10);
    expect(parseMongolianOrdinal('ХОРИН ГУРАВДУГААР')).toBe(23);
  });
  it('огноо', () => {
    expect(parseMongolianDate('2002 оны 12 дугаар сарын 3-ны өдөр')?.iso).toBe('2002-12-03');
  });
  it('хэлзүйн туслахууд', () => {
    expect(articleLabel('8¹')).toBe('8¹ дүгээр зүйл');
    expect(articleLabel('2')).toBe('2 дугаар зүйл');
    expect(chapterLabel('3')).toMatch(/^3 дугаар бүлэг$/);
    expect(gen('Тагнуулын байгууллагын тухай хууль')).toBe('Тагнуулын байгууллагын тухай хуулийн');
  });
});

describe('legalinfo задлагч (синтетик)', () => {
  const html = plainTextToLegalHtml(
    [
      'МОНГОЛ УЛСЫН ХУУЛЬ',
      '2020 оны 1 дүгээр сарын 2-ны өдөр',
      'Улаанбаатар хот',
      'ТУРШИЛТЫН ТУХАЙ',
      'НЭГДҮГЭЭР БҮЛЭГ',
      'НИЙТЛЭГ ҮНДЭСЛЭЛ',
      '1 дүгээр зүйл.Хуулийн зорилт',
      '1.1.Энэ хуулийн зорилт нь туршилт хийх харилцааг зохицуулахад оршино.',
      '2 дугаар зүйл.Хуулийн нэр томьёо',
      '2.1.Энэ хуульд хэрэглэсэн дараах нэр томьёог доор дурдсан утгаар ойлгоно:',
      '2.1.1."туршилт" гэж шалгах үйл ажиллагааг;',
      'ХОЁРДУГААР БҮЛЭГ',
      'БУСАД',
      '3 дугаар зүйл.Хууль хүчин төгөлдөр болох',
      '3.1.Энэ хуулийг 2020 оны 3 дугаар сарын 1-ний өдрөөс эхлэн дагаж мөрдөнө.'
    ].join('\n')
  );
  const parsed = parseLegalinfoHtml(html);

  it('нэр, бүтэц', () => {
    expect(parsed.officialName).toBe('ТУРШИЛТЫН ТУХАЙ');
    expect(parsed.articleCount).toBe(3);
    expect(parsed.chapterCount).toBe(2);
    expect(parsed.articles[0].chapterTitle).toBe('НИЙТЛЭГ ҮНДЭСЛЭЛ');
    expect(parsed.articles[2].chapterNumber).toBe('2');
  });
  it('албан бичвэрийг өөрчлөхгүй', () => {
    expect(parsed.articles[0].officialText).toContain('Энэ хуулийн зорилт нь туршилт хийх харилцааг зохицуулахад оршино.');
  });
  it('нэр томьёо ялгана', () => {
    expect(parsed.articles[1].terms.map((t) => t.term)).toContain('туршилт');
  });
  it('хүчин төгөлдөр болох огноо', () => {
    expect(parsed.effectiveDate).toBe('2020-03-01');
  });
  it('JSON импорт ижил үр дүн өгнө', () => {
    const json = {
      officialName: 'ТУРШИЛТЫН ТУХАЙ',
      articles: [
        { articleNumber: '1', articleTitle: 'Хуулийн зорилт', chapterNumber: '1', chapterTitle: 'НИЙТЛЭГ ҮНДЭСЛЭЛ', clauses: [{ number: '1.1', text: 'Энэ хуулийн зорилт нь туршилт хийх харилцааг зохицуулахад оршино.' }] }
      ]
    };
    const p = parseLawUpload(Buffer.from(JSON.stringify(json)), 'law.json');
    expect(p.articleCount).toBe(1);
    expect(p.articles[0].officialText).toContain('туршилт хийх харилцааг');
  });
  it('хувилбарын ялгаа', () => {
    const changed = parsed.articles.map((a, i) => (i === 0 ? { ...a, officialText: `${a.officialText} нэмэлт` } : a)).slice(0, 2);
    const d = diffArticles(parsed.articles, changed);
    expect(d.changed.map((c) => c.articleNumber)).toEqual(['1']);
    expect(d.removed.map((c) => c.articleNumber)).toEqual(['3']);
  });
});

const EXPECT: Record<string, { articles: number; chapters: number }> = {
  'undsen-khuul': { articles: 70, chapters: 6 },
  'toriin-albany-tukhai': { articles: 77, chapters: 23 },
  'toriin-alban-khaagchiin-yos-zuin-tukhai': { articles: 19, chapters: 7 },
  'tagnuulyn-baiguullagyn-tukhai': { articles: 33, chapters: 5 },
  'guitsetgekh-ajlyn-tukhai': { articles: 24, chapters: 5 },
  'toriin-bolon-albany-nuutsyn-tukhai': { articles: 40, chapters: 7 }
};

describe.skipIf(!fs.existsSync(RAW))('legalinfo.mn-ээс хадгалсан эх', () => {
  for (const [slug, exp] of Object.entries(EXPECT)) {
    const file = path.join(RAW, `${slug}.html`);
    it.skipIf(!fs.existsSync(file))(`${slug}: ${exp.articles} зүйл, ${exp.chapters} бүлэг`, () => {
      const p = parseLegalinfoHtml(fs.readFileSync(file, 'utf8'));
      expect(p.articleCount).toBe(exp.articles);
      expect(p.chapterCount).toBe(exp.chapters);
      expect(new Set(p.articles.map((a) => a.articleNumber)).size).toBe(p.articles.length);
    });
  }
  it('Тагнуулын хууль: 8¹, 13², 17¹ зүйл', () => {
    const p = parseLegalinfoHtml(fs.readFileSync(path.join(RAW, 'tagnuulyn-baiguullagyn-tukhai.html'), 'utf8'));
    const nums = p.articles.map((a) => a.articleNumber);
    expect(nums).toEqual(expect.arrayContaining(['8¹', '13²', '17¹']));
  });
});
