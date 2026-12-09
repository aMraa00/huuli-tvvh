import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { DATA_DIR } from './importLaws.js';

const slug = process.argv[2];
const filter = process.argv[3] ? new RegExp(process.argv[3], 'iu') : null;
const html = fs.readFileSync(path.join(DATA_DIR, 'sources', 'raw', `${slug}.html`), 'utf8');
const $ = cheerio.load(html);
const out: string[] = [];
$('.maincontenter .responsive_mobile').each((i, el) => {
  const $el = $(el);
  const text = $el.text().replace(/\s+/g, ' ').trim();
  const line = `${i}\tpp=${$el.attr('data-pp')}\tpar=${$el.attr('data-parentid') ?? ''}\tid=${$el.attr('id')}\t${text.slice(0, 160)}`;
  if (!filter || filter.test(text) || filter.test(line)) out.push(line);
});
fs.writeFileSync(path.join(process.env.TEMP ?? '.', `nodes-${slug}.txt`), out.join('\n'), 'utf8');
console.log(out.length, 'lines');
