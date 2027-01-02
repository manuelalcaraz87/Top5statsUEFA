// The movers block of a competition's page (src/app/data/movers.mjs), read from movers.json.
//   node tests/movers-test.mjs              the rules, with made-up files
// With a built site and its data in dist/, it also checks that the plain pages state the blocks of the real file.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MOVERS_PER_SIDE, moversBlock, moversNote } from '../src/app/data/movers.mjs';
import { readMovers } from '../scripts/read-site-data.mjs';
import { t as appText } from '../src/app/text/text.mjs';

let failures = 0;
const check = (label, ok, detail = '') => { console.log(`${ok ? 'pass' : 'FAIL'}  ${label}${ok || !detail ? '' : `  — ${detail}`}`); if (!ok) failures++; };
const names = rows => (rows ?? []).map(m => m.name).join();

// ── Who is listed, from a sample movers.json ───────────────────────────────
const sample = JSON.parse(readFileSync(new URL('fixtures/movers-sample.json', import.meta.url), 'utf8'));
const made = sample.generatedAt;
const index = new Map(Array.from({ length: 30 }, (_, i) => [i + 1, { id: i + 1, name: `p${i + 1}`, addressName: `p${i + 1}`, club: 'Club' }]));
const block = (view, category, file = sample, generatedAt = made) => moversBlock(file, generatedAt, view, category, index);
{
  const found = block('spain', 'striker');
  check('rises biggest first, with the exact rank before even from outside the top 20', names(found?.rises) === 'p2,p1' && found.rises[0].before === 25);
  check('a fall is a fall; an unchanged rank is not listed', names(found?.falls) === 'p3');
  check('no rank before: new to the ranking, not a rise', names(found?.added) === 'p5' && found.added[0].before === null);
  check('an id the index does not know, and no id, are skipped', [...found.rises, ...found.falls, ...found.added].length === 4);
  const many = block('spain', 'creator');
  check(`at most ${MOVERS_PER_SIDE} rises and ${MOVERS_PER_SIDE} falls, the biggest`, names(many.rises) === 'p4,p3,p1' && names(many.falls) === 'p9,p8,p6', `${names(many.rises)} / ${names(many.falls)}`);
  const befores = [...many.rises, ...many.falls].map(m => m.before);
  check('the "before" ranks of a block never repeat', new Set(befores).size === befores.length, befores.join());
  check('an empty list: no block', block('spain', 'goalkeeper') === null);
  check('nobody moved and nobody new: no block', block('spain', 'defender') === null);
  check('made from other scores: no block', block('spain', 'striker', sample, '2027-01-02T12:00:00.000Z') === null && moversBlock(sample, undefined, 'spain', 'striker', index) === null);
  check('no "from": no block', block('italy', 'striker') === null);
  check('a missing file: no block', block('spain', 'striker', null) === null);
  check('a missing file is read as "no movers", it does not stop the build', readMovers(fileURLToPath(new URL('fixtures/no-such-folder/', import.meta.url))) === null);
}

// ── The dates line ─────────────────────────────────────────────────────────
const note = (language, round) => moversNote(language, round, (key, values) => appText(key, values, language));
{
  const range = block('spain', 'striker');
  const day = block('france', 'striker');
  for (const [label, language, found, wanted] of [
    ['English range', 'en', range, /^Rank changes from the matches of 19 Dec – 21 Dec$/],
    ['English single day', 'en', day, /^Rank changes from the matches of 9 Dec$/],
    ['Spanish range', 'es', range, /^Cambios de puesto por los partidos del 19 dic\.? al 21 dic\.?$/],
    ['Spanish single day', 'es', day, /^Cambios de puesto por los partidos del 9 dic\.?$/],
  ]) check(label, wanted.test(note(language, found)), note(language, found));
}

// ── The built site: the plain pages ────────────────────────────────────────
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
if (existsSync(`${dist}data/scores.json`)) {
  const { buildPages } = await import('../src/app/data/staticPages.mjs');
  const { readSiteData } = await import('../scripts/read-site-data.mjs');
  const data = readSiteData(`${dist}data/`);
  const players = new Map(data.playersIndex.players.map(e => [e.id, e]));
  const section = (pages, path, heading) => new RegExp(`<section><h2>${heading}</h2><p>[^<]*</p>(?:<h3>[^<]*</h3><ul>.*?</ul>)+</section>`).exec(pages.find(p => p.path === path).main)?.[0] ?? null;
  const pages = buildPages(data);
  for (const [path, heading, language, category] of [
    ['/la-liga/strikers/', 'Movers', 'en', 'striker'], ['/es/la-liga/delanteros/', 'Cambios de puesto', 'es', 'striker'], ['/la-liga/creators/', 'Movers', 'en', 'creator'],
  ]) {
    const found = moversBlock(data.movers, data.scores.generatedAt, 'spain', category, players);
    const html = section(pages, path, heading);
    if (!found) check(`${path}: nothing to show, so no block`, html === null);
    else {
      const count = found.rises.length + found.falls.length + found.added.length;
      check(`${path}: the plain page lists the same movers, under the same line`, html !== null && html.includes(note(language, found)) && (html.match(/<li>/g) ?? []).length === count, String(html));
    }
  }
  for (const movers of [null, { ...data.movers, generatedAt: 'other' }]) {
    check(`${movers ? 'another run\'s' : 'no'} movers.json: the plain page has no block`, section(buildPages({ ...data, movers }), '/la-liga/strikers/', 'Movers') === null);
  }
} else console.log('skip  the built site (no data in dist/)');

console.log(failures === 0 ? '\nThe movers rule is right.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
