// The season race on a competition's pages, in a real browser:
//   node tests/headless/season-race-test.mjs       (needs Chrome and a site built for the stand-in's address, like layout-shift-test.mjs)
// For player and club categories, in both languages, at 1280 and 390 px: the legend names the current top five of the scores
// file, in order, each with its own line style; the table for screen readers holds, day by day, the histories of those five
// page files; each drawn line passes through that history's scores and ends in its latest one; and the chart's room is
// reserved, so its height is the same before and after the five files arrive.
import http from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, openPage } from './cdp.mjs';
import { startStandIn } from './stand-in-server.mjs';
import { SERIES_STYLES } from '../../src/app/data/compare.mjs';
import { formatOneDecimal } from '../../src/app/text/format.mjs';
import { t } from '../../src/app/text/text.mjs';

const root = process.env.SITE_DIR ?? fileURLToPath(new URL('../../dist/', import.meta.url));
const readData = path => JSON.parse(readFileSync(join(root, 'data', path), 'utf8'));
const scores = readData('scores.json');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const PAGE_FILE_DELAY = 1500; // the five page files are slowed, so the room can be measured before they arrive
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let path = join(root, normalize(pathname));
  if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
  let status = 200;
  if (!existsSync(path)) { path = join(root, '404.html'); status = 404; }
  const answer = () => { res.writeHead(status, { 'content-type': types[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); createReadStream(path).pipe(res); };
  if (/^\/data\/(players|clubs)\//.test(pathname)) setTimeout(answer, PAGE_FILE_DELAY); else answer();
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`;
const standIn = await startStandIn({ dataDir: join(root, 'data/'), delayMs: 0, scenario: 'normal', port: 4599 });
const chrome = await launch(9894);

let failures = 0;
const check = (ok, message, detail = '') => { console.log(`${ok ? 'pass' : 'FAIL'}  ${message}${ok || !detail ? '' : `  — ${detail}`}`); if (!ok) failures++; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const CASES = [
  { path: '/la-liga/strikers/', category: 'striker', view: 'spain', language: 'en' },
  { path: '/es/la-liga/delanteros/', category: 'striker', view: 'spain', language: 'es' },
  { path: '/premier-league/clubs/', category: 'club', view: 'england', language: 'en' },
  { path: '/es/champions-league/clubes/', category: 'club', view: 'champions-league', language: 'es' },
];

/** The top five by the file's own rank, and each one's history read from its page file. */
function expected({ category, view }) {
  const five = [...scores.categories[category][view]].sort((a, b) => a.rank - b.rank).slice(0, 5);
  return five.map(e => {
    const file = readData(`${category === 'club' ? 'clubs' : 'players'}/${e.addressName}.json`);
    const entry = category === 'club' ? file.views[view] : file.views[view][category];
    return { name: e.name, history: entry.history };
  });
}

const day = (language, iso) => new Intl.DateTimeFormat(language === 'es' ? 'es-MX' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
const squeeze = values => values.filter((v, i) => i === 0 || Math.abs(v - values[i - 1]) > 0.05);

for (const c of CASES) {
  for (const width of [1280, 390]) {
    const tag = `${c.path} at ${width} px`;
    const want = expected(c);
    const page = await openPage(chrome.port, { width, height: 900, mobile: width < 600, language: c.language === 'es' ? 'es-MX' : 'en-US' });
    await page.goto(base + c.path);
    await page.waitFor(`!document.querySelector('[data-static-page]') && !!document.querySelector('[data-race-legend] li')`, 'the race card');
    await page.eval(`document.querySelector('[data-race]').scrollIntoView()`);
    await page.settle(200);
    const roomHeight = `Math.round(document.querySelector('[data-race-room]').getBoundingClientRect().height)`;
    const before = await page.eval(roomHeight);
    const waiting = await page.eval(`!document.querySelector('[data-race] svg[role="img"]')`);
    await page.waitFor(`!!document.querySelector('[data-race-table]') && !!document.querySelector('[data-race] svg[role="img"]')`, 'the chart');
    await page.settle(400);
    const after = await page.eval(roomHeight);
    check(waiting && before === after, `${tag}: the chart's room is reserved before the data arrives (${before} px, then ${after} px)`);

    const got = await page.eval(`(() => {
      const race = document.querySelector('[data-race]');
      const svg = race.querySelector('svg[role="img"]');
      const rows = [...race.querySelectorAll('[data-race-table] tbody tr')].map(tr => [...tr.children].map(x => x.textContent));
      return {
        legend: [...race.querySelectorAll('[data-race-legend] li')].map(li => li.textContent.trim()),
        legendStyles: [...race.querySelectorAll('[data-race-legend] line')].map(l => [l.getAttribute('stroke'), l.getAttribute('stroke-dasharray') ?? '']),
        head: [...race.querySelectorAll('[data-race-table] thead th')].slice(1).map(x => x.textContent),
        rows,
        lines: ${JSON.stringify(SERIES_STYLES.slice(0, 5).map(s => s.colour))}.map(colour => [...svg.querySelectorAll('path[fill="none"][stroke="' + colour + '"]')].map(p => p.getAttribute('d'))),
        fixed: ['50', '90'].every(v => [...svg.querySelectorAll('text')].some(x => x.textContent === v)) && svg.querySelectorAll('line[stroke-dasharray="5 4"]').length === 2,
      };
    })()`);
    const names = want.map(w => w.name);
    check(same(got.legend, names), `${tag}: the legend names the top five, in order`, JSON.stringify(got.legend));
    check(same(got.legendStyles, SERIES_STYLES.slice(0, 5).map(s => [s.colour, s.dash || ''])), `${tag}: each name has the Compare chart's colour and line style`);
    check(same(got.head, names), `${tag}: the table's columns are those five`, JSON.stringify(got.head));
    const days = [...new Set(want.flatMap(w => w.history.map(h => h[0])))].sort();
    const rows = days.map(d => [day(c.language, d), ...want.map(w => { const hit = w.history.find(h => h[0] === d); return hit && hit[1] !== null ? formatOneDecimal(c.language, hit[1]) : t('race.notRanked', {}, c.language); })]);
    check(same(got.rows.map(r => r.slice(1)), rows.map(r => r.slice(1))) && got.rows.length === days.length, `${tag}: the table's ${days.length} days equal the page files' histories`, `${JSON.stringify(got.rows[0])} / ${JSON.stringify(rows[0])}`);
    // A drawn path is "M x y", then "H x" and "V y" steps: its y values are the scores, on the fixed 0 to 100 scale (270 px high, 14 above, 30 below).
    const drawn = got.lines.map(paths => squeeze(paths.flatMap(d => [...d.matchAll(/M[\d.]+ ([\d.]+)|V([\d.]+)/g)].map(m => 100 * (1 - (Number(m[1] ?? m[2]) - 14) / 226)))));
    want.forEach((w, i) => {
      const values = squeeze(w.history.map(h => h[1]).filter(v => v !== null));
      check(drawn[i].length === values.length && values.every((v, n) => Math.abs(v - drawn[i][n]) < 0.06), `${tag}: ${w.name}'s line goes through the history's scores`, `${drawn[i].map(v => v.toFixed(1))} / ${values}`);
    });
    check(got.fixed, `${tag}: the 50 and 90 lines are drawn`);
    check(await page.eval(`document.documentElement.scrollWidth <= innerWidth`), `${tag}: no sideways scroll`);
    const errors = page.consoleErrors.filter(e => !/Failed to load resource|ERR_|net::|NetworkError/i.test(e));
    check(errors.length === 0, `${tag}: no errors in the console`, errors.slice(0, 2).join(' | '));
    await page.close();
  }
}

chrome.close();
standIn.close();
server.close();
console.log(failures === 0 ? '\nThe season race draws the data.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
