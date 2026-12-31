// Compare with exactly two names is a head to head. For every category, in both languages at 320, 390, 768 and 1280 px:
// every figure shown equals the data, the right side is marked as leading in every row, ties are marked as ties, nothing is
// cut and the page is no wider than the screen.
// Needs Chrome and a built site with data:   node tests/headless/head-to-head-test.mjs   (after the build and scripts/make-pages.mjs)
import { fileURLToPath } from 'node:url';
import { launch, openPage } from './cdp.mjs';
import { serveSite } from './layout-shift-lib.mjs';
import { columnOf, compareRows, duelLead, writeCompareSearch } from '../../src/app/data/compare.mjs';
import { formatStatValue, whyStatKey } from '../../src/app/data/statsV31.mjs';
import { infoPath, publicPath } from '../../src/app/data/addresses.mjs';
import { formatFixed, formatGrouped } from '../../src/app/text/format.mjs';
import { tryText } from '../../src/app/text/text.mjs';
import { readSiteData } from '../../scripts/read-site-data.mjs';
import { readFileSync } from 'node:fs';

const dist = process.env.SITE_DIR ?? fileURLToPath(new URL('../../dist/', import.meta.url));
const data = readSiteData(dist + 'data/');
const top = JSON.parse(readFileSync(dist + 'data-derived/compare-top.json', 'utf8')).top;
const CATEGORIES = ['clubs', 'strikers', 'creators', 'defenders', 'goalkeepers'];

// An ingredient score as the site shows it (0 to 100; see displayIngredientScore).
const display = (score, max) => (typeof max !== 'number' || max <= 50 || score <= 50 ? score : 50 + ((score - 50) * 50) / (max - 50));

// Which season numbers are marked, and which way, written out here rather than taken from the code under test.
// Minutes and matches played say how much someone played, not how well: they are never marked.
const DIRECTION = {
  clubs: { pointsPerGame: 'more', goalDifferencePerGame: 'more', xgDiffPerGame: 'more', sotDiffPerGame: 'more', lastFivePoints: 'more', matchesPlayed: null },
  strikers: { goals: 'more', assists: 'more', shotsOnTarget: 'more', shots: 'more', keyPasses: 'more', minutesPlayed: null },
  creators: { assists: 'more', keyPasses: 'more', successfulDribbles: 'more', passAccuracyPct: 'more', minutesPlayed: null },
  defenders: { tacklesInterceptions: 'more', duelsWonPct: 'more', goalsConcededOnPitchPer90: 'less', blocks: 'more', foulsCards: 'less', minutesPlayed: null },
  goalkeepers: { saves: 'more', savePct: 'more', goalsConceded: 'less', cleanSheets: 'more', matchesPlayed: null, minutesPlayed: null },
};

/** What the page should show for two names: one entry per row id. */
function expected(category, names, language) {
  const columns = names.map(n => columnOf((category === 'clubs' ? data.readClub : data.readPlayer)(n), category, 'overall'));
  const label = key => tryText(`statsV31.${category}.${key}`, {}, language) ?? key;
  const text = (row, value) => {
    if (value === null || value === undefined) return '–';
    if (row.section === 'score') return formatFixed(language, value, 1);
    const key = row.section === 'value' ? (whyStatKey(row.key) ?? row.key) : row.key;
    return formatStatValue(key, value, label(key), (n, d) => formatFixed(language, n, d), row.section === 'card' ? n => formatGrouped(language, n) : undefined);
  };
  const rows = compareRows(category, columns, { v31: true, display });
  const value = Object.fromEntries(rows.filter(r => r.section === 'value').map(r => [r.key, r]));
  return {
    columns,
    rows: Object.fromEntries(rows.filter(r => r.section !== 'value').map(r => {
      const texts = r.values.map(v => text(r, v));
      const note = r.section === 'score' && value[r.key] ? value[r.key].values.map(v => text(value[r.key], v)) : null;
      // An ingredient score is "more is better"; a season number follows the list above.
      const direction = r.section === 'score' ? 'more' : DIRECTION[category][r.key];
      if (direction === undefined) throw new Error(`${category}: the season number ${r.key} is not in the test's list`);
      return [r.id, { texts, lead: direction === null ? 'none' : duelLead(r.values, texts, direction === 'less'), note, unmarked: direction === null }];
    })),
  };
}

// The top two of every category; where none of those rows is a tie, also a pair from the top four that has one.
const pairs = CATEGORIES.map(category => ({ category, names: top[category].overall.slice(0, 2) }));
const hasTie = p => Object.values(expected(p.category, p.names, 'en').rows).some(r => r.lead === 'tie');
for (const category of CATEGORIES) {
  const four = top[category].overall.slice(0, 4);
  const tied = four.flatMap((a, i) => four.slice(i + 1).map(b => ({ category, names: [a, b] }))).find(hasTie);
  if (tied && !pairs.some(p => p.category === category && hasTie(p))) pairs.push(tied);
}

let failures = 0, ties = 0, checked = 0;
const fail = message => { failures++; console.log(`FAIL  ${message}`); };
const site = await serveSite(dist);
const chrome = await launch(9884);
for (const { category, names } of pairs) {
  for (const language of ['en', 'es']) {
    const want = expected(category, names, language);
    for (const width of [320, 390, 768, 1280]) {
      const where = `${category} ${names.join(' v ')} ${language} ${width}px`;
      const page = await openPage(chrome.port, { width, mobile: width < 700 });
      const before = failures;
      await page.goto(`${site.url}${publicPath(infoPath('compare', language), language)}${writeCompareSearch({ category, view: 'overall', names })}`);
      await page.waitFor(`!!document.querySelector('[data-compare-duel] [data-row]')`, `the head to head of ${where}`);
      await page.settle(1200);
      const got = await page.eval(`(() => {
        const shown = el => el?.querySelector('[data-value]')?.textContent ?? null;
        const cut = [...document.querySelectorAll('[data-compare-duel] *, [data-column] *')].filter(e => getComputedStyle(e).textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth).length;
        return {
          rows: Object.fromEntries([...document.querySelectorAll('[data-compare-duel] [data-row]')].map(r => [r.dataset.row, {
            lead: r.dataset.lead,
            texts: ['a', 'b'].map(s => shown(r.querySelector('[data-side="' + s + '"]'))),
            best: ['a', 'b'].map(s => r.querySelector('[data-side="' + s + '"]').hasAttribute('data-best')),
            words: ['a', 'b'].map(s => r.querySelector('[data-side="' + s + '"]').textContent),
            note: r.querySelector('[data-note]') ? [...r.querySelectorAll('[data-note]')].map(n => n.textContent) : null,
          }])),
          scores: [...document.querySelectorAll('[data-column]')].map(c => c.querySelector('[data-score] [aria-hidden]')?.textContent),
          table: !!document.querySelector('[data-compare-table]'),
          tougher: [...document.querySelectorAll('[data-compare-duel] [data-tougher-note]')].map(n => n.textContent),
          h1: document.querySelectorAll('h1').length,
          cut, width: Math.max(document.documentElement.scrollWidth, innerWidth),
        };
      })()`);
      if (got.table) fail(`${where}: the table of three or four names is also there`);
      if (got.h1 !== 1) fail(`${where}: ${got.h1} h1 headings`);
      if (got.width !== width) fail(`${where}: the page is ${got.width} px wide`);
      if (got.cut) fail(`${where}: ${got.cut} texts are cut`);
      const tougher = tryText(category === 'clubs' ? 'comparePage.duel.tougherClubs' : 'whyPanel.tougher', {}, language);
      if (JSON.stringify(got.tougher) !== JSON.stringify([tougher])) fail(`${where}: the line under the bars is ${JSON.stringify(got.tougher)}`);
      const scores = want.columns.map(c => formatFixed('en', c.score, 1));
      if (JSON.stringify(got.scores) !== JSON.stringify(scores)) fail(`${where}: scores ${got.scores} instead of ${scores}`);
      const ids = Object.keys(want.rows);
      if (Object.keys(got.rows).sort().join() !== [...ids].sort().join()) fail(`${where}: rows ${Object.keys(got.rows)} instead of ${ids}`);
      for (const id of ids) {
        const w = want.rows[id], g = got.rows[id];
        if (!g) continue;
        checked++;
        if (w.lead === 'tie') ties++;
        if (JSON.stringify(g.texts) !== JSON.stringify(w.texts)) fail(`${where} ${id}: shows ${g.texts}, the data says ${w.texts}`);
        if (g.lead !== w.lead) fail(`${where} ${id}: marked "${g.lead}", the data says "${w.lead}"`);
        if (g.best[0] !== (w.lead === 'a') || g.best[1] !== (w.lead === 'b')) fail(`${where} ${id}: the marked side does not match "${w.lead}"`);
        const tieWord = tryText('comparePage.duel.tie', {}, language), bestWord = tryText('comparePage.table.best', {}, language);
        if (w.lead === 'tie' && !g.words.every(x => x.includes('=') && x.includes(tieWord))) fail(`${where} ${id}: a tie is not marked as one on both sides`);
        if ((w.lead === 'a' || w.lead === 'b') && !g.words[w.lead === 'a' ? 0 : 1].includes(`(${bestWord})`)) fail(`${where} ${id}: the leader is not said in words`);
        if (w.unmarked && g.words.some(x => /[✓=]/.test(x) || x.includes(tieWord) || x.includes(`(${bestWord})`))) fail(`${where} ${id}: how much someone played is marked`);
        if (w.note && JSON.stringify(g.note) !== JSON.stringify(w.note)) fail(`${where} ${id}: per-90 values ${g.note}, the data says ${w.note}`);
      }
      if (failures === before) console.log(`pass  ${where} (${ids.length} rows)`);
      await page.close();
    }
  }
}
chrome.close(); site.close();
if (!ties) fail('no tie was among the rows checked');
console.log(`\n${checked} rows checked, ${ties} of them ties; ${failures} failure(s).`);
process.exit(failures ? 1 : 0);
