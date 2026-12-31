// "Show top 20": the closed table under the five cards of every player list (and under the home page's list), and the closed "Show all clubs" table, in a real browser.
//   node tests/headless/top-list-test.mjs          (needs Chrome and a site built for the stand-in's address, like layout-shift-test.mjs:
//   VITE_API_PROXY_URL=http://127.0.0.1:4599 pnpm build, then the data in dist/data and node scripts/make-pages.mjs)
// Checks, in both languages: the button's states and words for lists of 5, 12 and 20 entries (the scores file is cut to those sizes for the
// test); the table's rows equal the scores file for one list of every category; the club table still works in both orders; the table is
// in the page while closed; opening and closing leave the button where it was; on a phone only the table's own box scrolls sideways, with
// the rank and name staying put and all screen-reader-only text inside the box; the page is exactly as wide as the screen.
// Also with older rules: RULES=3.0 or RULES=none  (the same lists served as an older file; the stats are then the five the cards showed before).
import http from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, openPage } from './cdp.mjs';
import { startStandIn } from './stand-in-server.mjs';
import { formatOneDecimal, formatFixed, formatNumber } from '../../src/app/text/format.mjs';
import { t, tryText } from '../../src/app/text/text.mjs';
import { cardStatKeys, formatStatValue } from '../../src/app/data/statsV31.mjs';
import { LEAGUE_ADDRESSES, TAB_ADDRESSES, addressPath, entityPath, publicPath, tabSlug } from '../../src/app/data/addresses.mjs';

const root = process.env.SITE_DIR ?? fileURLToPath(new URL('../../dist/', import.meta.url));
const scoresPath = join(root, 'data/scores.json');
const original = JSON.parse(readFileSync(scoresPath, 'utf8'));
// RULES=3.0 (or RULES=none, no version at all) serves the same lists as an older file: the cards then show the five classic stats.
if (process.env.RULES) { if (process.env.RULES === 'none') delete original.rulesVersion; else original.rulesVersion = process.env.RULES; }
let scores = original; // what /data/scores.json answers; changed per scenario
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (pathname === '/data/scores.json') { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(scores)); return; }
  let path = join(root, normalize(pathname));
  if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
  let status = 200;
  if (!existsSync(path)) { path = join(root, '404.html'); status = 404; }
  res.writeHead(status, { 'content-type': types[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  createReadStream(path).pipe(res);
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`;
// The live league tables spell two clubs the way the real feed does. The page must still show the scores file's names.
const SPELLINGS = { 'Manchester City': 'Man City', 'Manchester United': 'Man United' };
const standIn = await startStandIn({ dataDir: join(root, 'data/'), delayMs: 0, scenario: 'normal', port: 4599, spellings: SPELLINGS });
const chrome = await launch(9893);

let failures = 0;
const check = (ok, message) => { console.log(`${ok ? 'pass' : 'FAIL'}  ${message}`); if (!ok) failures++; };
const FILE_CATEGORY = { clubs: 'club', strikers: 'striker', creators: 'creator', defenders: 'defender', goalkeepers: 'goalkeeper' };
const VIEW_OF = { '': 'overall', 'la-liga': 'spain', epl: 'england', 'serie-a': 'italy', bundesliga: 'germany', 'ligue-1': 'france', ucl: 'champions-league' };
const v31 = /^(\d+)\.(\d+)/.exec(String(original.rulesVersion ?? '')) && (Number(RegExp.$1) > 3 || (Number(RegExp.$1) === 3 && Number(RegExp.$2) >= 1));

const pathOf = (language, leagueCode, tabId) => publicPath(addressPath(LEAGUE_ADDRESSES.find(l => l.code === leagueCode)?.slug ?? '', tabSlug(tabId, language)), language);

async function open(path, width, run) {
  const page = await openPage(chrome.port, { width, height: 900, mobile: width < 600, language: path.startsWith('/es') ? 'es-MX' : 'en-US' });
  try {
    await page.goto(base + path);
    await page.waitFor(`!document.querySelector('[data-static-page]') && !!document.querySelector('#root > *')`, 'the app to start');
    await page.waitFor(`!!document.querySelector('[data-compare-these], [data-compare-button]') || /No current data|Sin datos/.test(document.body.innerText)`, 'the list');
    await page.settle(600);
    return await run(page);
  } finally {
    const errors = page.consoleErrors.filter(e => !/Failed to load resource|ERR_|net::|NetworkError/i.test(e));
    if (errors.length) check(false, `${path} at ${width} px: no errors in the console (${errors.slice(0, 2).join(' | ')})`);
    await page.close();
  }
}

const BUTTON = `document.querySelector('[data-disclosure="top-list"] [data-disclosure-button], [data-disclosure="top-list"] > summary')`;
const state = page => page.eval(`(() => { const b = ${BUTTON}; if (!b) return null; const d = b.closest('details'); return { label: b.textContent.trim(), expanded: b.getAttribute('aria-expanded'), open: d.open, rows: d.querySelectorAll('[data-top-list-row]').length, shown: d.querySelector('table').checkVisibility() }; })()`);

// ── 1. The button for 5, 12 and 20 entries, in both languages ─────────────────────────────────────────
for (const language of ['en', 'es']) {
  for (const count of [5, 12, 20]) {
    scores = structuredClone(original);
    scores.categories.striker.overall = scores.categories.striker.overall.slice(0, count);
    await open(pathOf(language, '', 'strikers'), 1280, async page => {
      const s = await state(page);
      const closedWords = language === 'en' ? `Show top ${count}` : `Ver los ${count} mejores`;
      const openWords = language === 'en' ? 'Show top 5 only' : 'Ver solo los 5 mejores';
      if (count === 5) { check(s === null, `${language}, ${count} entries: no button and no table`); return; }
      check(s && s.label === closedWords && s.expanded === 'false' && !s.open && !s.shown, `${language}, ${count} entries: closed at first, says "${closedWords}", aria-expanded false (${JSON.stringify(s)})`);
      check(s && s.rows === count, `${language}, ${count} entries: all ${count} rows are in the page while it is closed (${s?.rows})`);
      await page.eval(`${BUTTON}.click()`); await page.settle(300);
      const o = await state(page);
      check(o.label === openWords && o.expanded === 'true' && o.open && o.shown, `${language}, ${count} entries: open says "${openWords}", aria-expanded true`);
      await page.eval(`${BUTTON}.focus()`); await page.key(' ', 'Space', { vk: 32, text: ' ' }); await page.settle(300);
      const k = await state(page);
      check(k.expanded === 'false' && k.label === closedWords, `${language}, ${count} entries: the keyboard (Space) closes it again`);
    });
  }
}
scores = original;

// ── 2. The rows equal the file: one list of every category, both languages ──────────────────────────────
const LISTS = [['', 'strikers'], ['', 'goalkeepers'], ['la-liga', 'defenders'], ['ucl', 'creators']];
function expectedRows(language, leagueCode, tabId) {
  const file = original.categories[FILE_CATEGORY[tabId]][VIEW_OF[leagueCode]].slice(0, 20);
  const keys = [];
  if (v31) for (const e of file) for (const k of cardStatKeys(FILE_CATEGORY[tabId], e.stats)) if (!keys.includes(k)) keys.push(k);
  const old = { strikers: ['goals', 'minutesPerGoal', 'shotsOnTarget', 'assists', 'minutesPlayed'], creators: ['assists', 'keyPasses', 'passAccuracyPct', 'successfulDribbles', 'minutesPlayed'], defenders: ['tackles', 'interceptions', 'duelsWonPct', 'blocks', 'teamCleanSheets'], goalkeepers: ['saves', 'savePct', 'cleanSheets', 'goalsConcededPerMatch', 'matchesPlayed'] }[tabId];
  const statKeys = v31 ? keys : old;
  const label = k => tryText(`statsV31.${tabId}.${k}`, {}, language) ?? k;
  return {
    headers: v31 ? keys.map(label) : old.map(k => t(`stats.${tabId}.${k}`, {}, language)),
    rows: file.map(e => ({
      rank: String(e.rank), name: e.name, club: e.club, score: formatOneDecimal(language, e.score), few: e.fewMatches === true, addressName: e.addressName,
      stats: statKeys.map(k => {
        const val = e.stats?.[k] ?? null;
        return v31 ? formatStatValue(k, val, label(k), (n, d) => formatFixed(language, n, d)) : val === null || val === '' ? '–' : typeof val === 'number' ? formatNumber(language, val) : String(val);
      }),
      opponents: e.opponentsFaced ? (['easy', 'average', 'hard'].includes(e.opponentsFacedCode ?? e.opponentsFaced.toLowerCase()) ? t(`opponents.${e.opponentsFacedCode ?? e.opponentsFaced.toLowerCase()}`, {}, language) : e.opponentsFaced) : '–',
    })),
  };
}
const TABLE = `(() => {
  const d = document.querySelector('[data-disclosure="top-list"]');
  const headers = [...d.querySelectorAll('thead th')].map(th => th.querySelector('.sr-only') ? '' : th.textContent.trim());
  const rows = [...d.querySelectorAll('[data-top-list-row]')].map(tr => {
    const c = [...tr.cells];
    const nameLink = c[1].querySelector('a'), clubLink = c[2].querySelector('a');
    return {
      rank: c[0].querySelector('.text-display').textContent.trim(), name: c[1].textContent.trim(), nameHref: nameLink?.getAttribute('href') ?? null,
      club: c[2].textContent.trim(), clubHref: clubLink?.getAttribute('href') ?? null,
      score: (c[3].textContent.trim().match(/^[\\d.,]+/) ?? [''])[0], few: !!c[3].querySelector('[data-few-matches]'),
      stats: c.slice(4, c.length - 2).map(x => x.textContent.trim()), opponents: c[c.length - 2].textContent.trim(),
      compare: c[c.length - 1].querySelector('a')?.getAttribute('href') ?? null,
    };
  });
  return { headers, rows };
})()`;
async function rowsEqual(page, language, leagueCode, tabId) {
  const got = await page.eval(TABLE);
  const want = expectedRows(language, leagueCode, tabId);
  const bad = [];
  if (got.rows.length !== want.rows.length) bad.push(`${got.rows.length} rows, file has ${want.rows.length}`);
  want.rows.forEach((w, i) => {
    const g = got.rows[i]; if (!g) return;
    const wantName = w.addressName ? publicPath(entityPath('player', w.addressName, language), language) : null;
    const fields = [['rank', g.rank, w.rank], ['name', g.name, w.name], ['club', g.club, w.club], ['score', g.score, w.score], ['few', g.few, w.few], ['stats', JSON.stringify(g.stats), JSON.stringify(w.stats)], ['opponents', g.opponents, w.opponents],
      ['name link', g.nameHref?.replace(/\?.*$/, ''), wantName]];
    for (const [what, a, b] of fields) if (a !== b) bad.push(`row ${i + 1} ${what}: "${a}" vs file "${b}"`);
    if (w.addressName && !(g.compare ?? '').includes(w.addressName)) bad.push(`row ${i + 1} compare link`);
  });
  if (JSON.stringify(got.headers.filter(Boolean).slice(2, 3 + want.headers.length)) !== JSON.stringify([t('common.topScore', {}, language), ...want.headers])) bad.push(`headers ${JSON.stringify(got.headers)}`);
  return { got, want, bad };
}
for (const language of ['en', 'es']) {
  for (const [leagueCode, tabId] of LISTS) {
    const path = pathOf(language, leagueCode, tabId);
    await open(path, 1280, async page => {
      const { got, want, bad } = await rowsEqual(page, language, leagueCode, tabId);
      check(bad.length === 0, `${path}: the ${want.rows.length} rows equal the file (rank, name, club, score, ${want.headers.length} stats, opponents, links)${bad.length ? ': ' + bad.slice(0, 4).join('; ') : ''}`);
      const fewInFile = want.rows.filter(r => r.few).length;
      check(got.rows.filter(r => r.few).length === fewInFile, `${path}: the "Few matches" mark is on ${fewInFile} rows, as the file sets it`);
      // Same Compare destination as the card of the same player.
      const cardHref = await page.eval(`document.querySelector('[data-compare-button]')?.getAttribute('href')`);
      check(cardHref === got.rows[0].compare, `${path}: row 1's Compare opens the same address as its card's (${got.rows[0].compare})`);
    });
  }
}

// ── 3. The club table (closed, then open) still works in both orders ────────────────────────────────────
for (const language of ['en', 'es']) {
  const path = pathOf(language, 'epl', 'clubs');
  await open(path, 1280, async page => {
    const info = () => page.eval(`(() => { const d = document.querySelector('[data-club-table]'); if (!d) return null; const b = d.querySelector('[data-disclosure="clubs-table"] [data-disclosure-button]');
      return { label: b.textContent.trim(), expanded: b.getAttribute('aria-expanded'), visible: [...d.querySelectorAll('tbody tr')].filter(tr => tr.checkVisibility()).length, rows: [...d.querySelectorAll('tbody tr')].map(tr => ({ first: tr.cells[0].querySelector('.text-display').textContent.trim(), name: (tr.cells[1].querySelector('p') ?? tr.cells[1]).textContent.trim() })),
        pressed: [...d.querySelectorAll('[aria-pressed="true"]')].map(x => x.textContent.trim()) }; })()`);
    const closed = await info();
    const clubs = original.categories.club['england'];
    check(closed && closed.expanded === 'false' && closed.visible === 5 && closed.rows.length === clubs.length, `${path}: closed, the club table shows five and all ${closed?.rows.length} clubs are in the page, button "${closed?.label}"`);
    check(closed.label === t('clubsTable.showAll', { count: clubs.length }, language), `${path}: the button reads "${t('clubsTable.showAll', { count: clubs.length }, language)}"`);
    await page.eval(`document.querySelector('[data-disclosure="clubs-table"] [data-disclosure-button]').click()`); await page.settle(300);
    const o = await info();
    check(o.visible === clubs.length && o.expanded === 'true' && o.label === t('clubsTable.showTop', {}, language), `${path}: open reads "${t('clubsTable.showTop', {}, language)}", aria-expanded true`);
    check(o.pressed.includes(t('common.topScore', {}, language)) && o.rows.map(r => r.first).join() === clubs.map(c => c.rank).join(), `${path}: Top5 Score order: ranks are the file's ${clubs.length} ranks in the file's order`);
    await page.eval(`[...document.querySelectorAll('[data-club-table] [aria-pressed]')].find(b => b.getAttribute('aria-pressed') === 'false').click()`); await page.settle(300);
    const p = await info();
    check(p.pressed.includes(t('table.orderPoints', {}, language)) && p.rows.map(r => r.first).join() === clubs.map((_, i) => i + 1).join(), `${path}: Points order: the first column is the league position 1 to ${clubs.length}`);
    await page.eval(`[...document.querySelectorAll('[data-club-table] [aria-pressed]')].find(b => b.getAttribute('aria-pressed') === 'false').click()`); await page.settle(300);
    check((await info()).rows.map(r => r.first).join() === clubs.map(c => c.rank).join(), `${path}: back to Top5 Score order`);
    // Names come from the file, never from the live feed (which says "Man City" and "Man United" here).
    const fileNames = clubs.map(c => c.name);
    check(o.rows.map(r => r.name).join('|') === fileNames.join('|'), `${path}: Top5 Score order: every club is named as in the file, including "Manchester City" and "Manchester United"`);
    check([...p.rows.map(r => r.name)].sort().join('|') === [...fileNames].sort().join('|'), `${path}: Points order: every club is named as in the file`);
    const cards = await page.eval(`[...document.querySelectorAll('[data-home-list-row]')].map(li => { const a = li.querySelector('a'); return [a?.textContent.trim(), a?.getAttribute('href')]; })`);
    check(cards.length === 5 && cards.every((c, i) => c[0] === clubs[i].name && c[1] === publicPath(entityPath('club', clubs[i].addressName, language), language)), `${path}: the five rows under the podium carry the file's names and club addresses (${cards.map(c => c[0]).join(', ')})`);
    const links = await page.eval(`[...document.querySelectorAll('[data-club-table] tbody tr')].map(tr => tr.cells[1].querySelector('a')?.getAttribute('href'))`);
    check(links.every((h, i) => h === publicPath(entityPath('club', clubs[i].addressName, language), language)), `${path}: every club in the table links to its page by the file's address`);
  });
}

// ── 4. Nothing moves, nothing scrolls sideways ───────────────────────────────────────────────────────
for (const width of [320, 390, 1280]) {
  for (const language of ['en', 'es']) {
    const path = pathOf(language, '', 'strikers');
    await open(path, width, async page => {
      const docW = () => page.eval('document.documentElement.scrollWidth');
      check(await docW() === width, `${path} at ${width} px: the document is ${width} px wide with the table closed`);
      // The button's place on the screen before and after opening and closing, with the page scrolled so the button is mid-screen and also near the end of the page.
      for (const where of ['middle', 'bottom']) {
        await page.eval(where === 'middle' ? `${BUTTON}.scrollIntoView({ block: 'center' })` : `window.scrollTo(0, document.documentElement.scrollHeight)`);
        await page.settle(200);
        const top0 = await page.eval(`${BUTTON}.getBoundingClientRect().top`);
        const y0 = await page.eval('window.scrollY');
        await page.eval(`${BUTTON}.click()`); await page.settle(300);
        const top1 = await page.eval(`${BUTTON}.getBoundingClientRect().top`);
        await page.eval(`${BUTTON}.click()`); await page.settle(300);
        const top2 = await page.eval(`${BUTTON}.getBoundingClientRect().top`);
        check(Math.abs(top1 - top0) <= 1 && Math.abs(top2 - top0) <= 1, `${path} at ${width} px, button ${where} of the screen: it stays put when opened and closed (${top0.toFixed(0)} -> ${top1.toFixed(0)} -> ${top2.toFixed(0)}; page was at ${y0.toFixed(0)})`);
      }
      await page.eval(`${BUTTON}.click()`); await page.settle(300);
      check(await docW() === width, `${path} at ${width} px: the document is still ${width} px wide with the table open`);
      const box = await page.eval(`(() => {
        const box = document.querySelector('[data-top-list-box]');
        const r = box.getBoundingClientRect();
        // Every screen-reader-only element of the table sits inside the box (its nearest positioned ancestor is the box or something inside it).
        const area = r.left - box.scrollLeft + box.scrollWidth; // the right edge of everything the box can scroll to
        const outside = [...box.querySelectorAll('.sr-only')].filter(el => { const b = el.getBoundingClientRect(); return b.right > area + 1 || b.left < r.left - box.scrollLeft - 1; }).length;
        const nearest = [...box.querySelectorAll('.sr-only')].filter(el => { let p = el.parentElement; while (p && getComputedStyle(p).position === 'static') p = p.parentElement; return !(p && box.contains(p) || p === box); }).length;
        box.scrollLeft = 300;
        const rank = box.querySelector('tbody tr td'), name = box.querySelector('tbody tr th');
        return { client: box.clientWidth, scroll: box.scrollWidth, left: r.left, right: r.right, outside, notContained: nearest, left2: box.scrollLeft,
          rankLeft: rank.getBoundingClientRect().left - r.left, nameLeft: name.getBoundingClientRect().left - r.left, srCount: box.querySelectorAll('.sr-only').length, win: window.innerWidth };
      })()`);
      if (width < 700) check(box.scroll > box.client && box.left2 > 0, `${path} at ${width} px: the table scrolls sideways inside its own box (${box.scroll} wide in ${box.client})`);
      else check(box.scroll >= box.client, `${path} at ${width} px: the table fits its box (${box.scroll} in ${box.client})`);
      check(box.outside === 0 && box.notContained === 0 && box.srCount > 0, `${path} at ${width} px: all ${box.srCount} screen-reader-only texts are inside the box`);
      check(Math.abs(box.rankLeft) <= 1.5 && Math.abs(box.nameLeft - 56) <= 1.5, `${path} at ${width} px: rank and name stay fixed while the rest is scrolled (${box.rankLeft.toFixed(0)}, ${box.nameLeft.toFixed(0)})`);
      check(box.right <= width && await docW() === width, `${path} at ${width} px: the page itself does not scroll sideways (${await docW()} px)`);
    });
  }
}

// ── 4b. The club table: rank and name stay fixed on a phone, in both orders, both languages ─────────────────────
for (const width of [320, 390]) {
  for (const language of ['en', 'es']) {
    const path = pathOf(language, 'epl', 'clubs');
    await open(path, width, async page => {
      await page.eval(`document.querySelector('[data-disclosure="clubs-table"] [data-disclosure-button]').click()`); await page.settle(300);
      for (const order of ['score', 'points']) {
        const want = order === 'score' ? t('common.topScore', {}, language) : t('table.orderPoints', {}, language);
        await page.eval(`(() => { const b = [...document.querySelectorAll('[data-club-table] [aria-pressed]')].find(b => b.textContent.trim() === ${JSON.stringify(want)}); if (b.getAttribute('aria-pressed') === 'false') b.click(); })()`); await page.settle(300);
        const box = await page.eval(`(() => {
          const box = document.querySelector('[data-club-table-box]');
          const r = box.getBoundingClientRect();
          const area = r.left - box.scrollLeft + box.scrollWidth;
          const outside = [...box.querySelectorAll('.sr-only')].filter(el => { const b = el.getBoundingClientRect(); return b.right > area + 1 || b.left < r.left - box.scrollLeft - 1; }).length;
          const notContained = [...box.querySelectorAll('.sr-only')].filter(el => { let p = el.parentElement; while (p && getComputedStyle(p).position === 'static') p = p.parentElement; return !(p && box.contains(p) || p === box); }).length;
          const rows = [...box.querySelectorAll('tbody tr')];
          const cell = (tr, i) => tr.cells[i];
          box.scrollLeft = 400;
          const opaque = el => { const c = getComputedStyle(el).backgroundColor; const m = c.match(/[\\d.]+/g).map(Number); return m.length < 4 || m[3] === 1; };
          const all = [...box.querySelectorAll('thead th:nth-child(-n+2), tbody td:nth-child(-n+2)')];
          const sticky = all.every(el => getComputedStyle(el).position === 'sticky');
          return { client: box.clientWidth, scroll: box.scrollWidth, moved: box.scrollLeft, right: r.right, outside, notContained, srCount: box.querySelectorAll('.sr-only').length,
            rankLefts: rows.map(tr => cell(tr, 0).getBoundingClientRect().left - r.left), nameLefts: rows.map(tr => cell(tr, 1).getBoundingClientRect().left - r.left),
            headLeft: [box.querySelector('thead th:nth-child(1)').getBoundingClientRect().left - r.left, box.querySelector('thead th:nth-child(2)').getBoundingClientRect().left - r.left],
            opaque: all.every(opaque), sticky, edge: getComputedStyle(box.querySelector('tbody td:nth-child(2)')).boxShadow !== 'none', rows: rows.length,
            label: box.getAttribute('aria-label'), role: box.getAttribute('role'), win: window.innerWidth };
        })()`);
        const tag = `${path} at ${width} px, ${order === 'score' ? 'Top5 Score' : 'Points'} order`;
        const fixed = box.rankLefts.every(x => Math.abs(x) <= 1.5) && box.nameLefts.every(x => Math.abs(x - 56) <= 1.5) && Math.abs(box.headLeft[0]) <= 1.5 && Math.abs(box.headLeft[1] - 56) <= 1.5;
        check(box.scroll > box.client && box.moved > 0, `${tag}: the club table scrolls sideways inside its own box (${box.scroll} wide in ${box.client}, scrolled ${box.moved})`);
        check(fixed && box.rows > 5, `${tag}: rank and name stay fixed in all ${box.rows} rows and the heading while scrolled (rank ${Math.min(...box.rankLefts).toFixed(1)} to ${Math.max(...box.rankLefts).toFixed(1)}, name ${Math.min(...box.nameLefts).toFixed(1)} to ${Math.max(...box.nameLefts).toFixed(1)})`);
        check(box.sticky && box.opaque && box.edge, `${tag}: the fixed cells have a solid background (nothing shows through) and an edge line`);
        check(box.outside === 0 && box.notContained === 0 && box.srCount > 0, `${tag}: all ${box.srCount} screen-reader-only texts are inside the box`);
        check(box.role === 'region' && !!box.label, `${tag}: the box is a labelled region ("${box.label}")`);
        check(box.right <= width && await page.eval('document.documentElement.scrollWidth') === width, `${tag}: the page itself does not scroll sideways`);
      }
    });
  }
}

// ── 5. The five pages asked for, at 320 / 390 / 1280 px, both languages: rows, links, Compare, width, a silent console ─────────────────
const LIVE = (process.env.LIVE_ONLY ? [['epl', 'clubs']] : [['', 'strikers'], ['', 'goalkeepers'], ['la-liga', 'defenders'], ['ucl', 'creators'], ['epl', 'clubs']]);
for (const language of ['en', 'es']) {
  for (const [leagueCode, tabId] of LIVE) {
    const path = pathOf(language, leagueCode, tabId);
    for (const width of [320, 390, 1280]) {
      const page = await openPage(chrome.port, { width, height: 900, mobile: width < 600, language: language === 'es' ? 'es-MX' : 'en-US' });
      try {
        await page.goto(base + path);
        await page.waitFor(`!document.querySelector('[data-static-page]') && !!document.querySelector('[data-disclosure]')`, 'the table');
        await page.settle(1500);
        await page.eval(`document.querySelector('[data-disclosure-button]').click()`); await page.settle(300);
        let rows = '';
        if (tabId === 'clubs') {
          const clubs = original.categories.club.england;
          const got = await page.eval(`[...document.querySelectorAll('[data-club-table] tbody tr')].map(tr => [tr.cells[0].querySelector('.text-display').textContent.trim(), (tr.cells[1].querySelector('p') ?? tr.cells[1]).textContent.trim(), (tr.cells[3].textContent.trim().match(/^[\\d.,]+/) ?? [''])[0]])`);
          rows = got.length === clubs.length && clubs.every((c, i) => got[i][0] === String(c.rank) && got[i][1] === c.name && got[i][2] === formatOneDecimal(language, c.score)) ? '' : `club ranks, names or scores differ from the file (${got.length} vs ${clubs.length})`;
        } else {
          const r = await rowsEqual(page, language, leagueCode, tabId);
          rows = r.bad.slice(0, 2).join('; ');
        }
        const docW = await page.eval('document.documentElement.scrollWidth');
        check(rows === '' && docW === width && page.consoleErrors.length === 0, `${path} at ${width} px: every row equals the file; the document is ${docW} px wide; ${page.consoleErrors.length} console errors ${rows} ${page.consoleErrors.slice(0, 1).join('')}`);
        if (width === 1280 && tabId !== 'clubs') {
          // A name opens the player's page; Compare opens the compare page with that name.
          const want = original.categories[FILE_CATEGORY[tabId]][VIEW_OF[leagueCode]][6];
          await page.eval(`document.querySelectorAll('[data-top-list-row]')[6].querySelector('th a').click()`); await page.settle(800);
          const here = await page.eval('location.pathname');
          check(here === publicPath(entityPath('player', want.addressName, language), language), `${path}: row 7's name opens ${here}`);
          await page.eval('history.back()'); await page.waitFor(`!!document.querySelector('[data-disclosure]')`); await page.settle(500);
          await page.eval(`document.querySelectorAll('[data-top-list-row]')[6].cells[2].querySelector('a').click()`); await page.settle(800);
          const club = await page.eval('location.pathname');
          check(/\/(clubs|clubes)\//.test(club), `${path}: row 7's club opens ${club}`);
          await page.eval('history.back()'); await page.waitFor(`!!document.querySelector('[data-disclosure]')`); await page.settle(500);
          await page.eval(`document.querySelectorAll('[data-top-list-row]')[6].querySelector('[data-top-list-compare]').click()`); await page.settle(1500);
          const compare = await page.eval('({ path: location.pathname, search: location.search, text: document.body.innerText })');
          check(/\/(compare|comparar)\//.test(compare.path) && compare.search.includes(want.addressName) && compare.text.includes(want.name), `${path}: row 7's Compare opens ${compare.path}${compare.search} with ${want.name}`);
        }
      } finally { await page.close(); }
    }
  }
}

// ── 5. The home page: the list under the podium carries the same closed top 20 for each player category ────────
for (const language of ['en', 'es']) {
  const path = publicPath(addressPath('', ''), language);
  for (const width of [390, 1280]) {
    await open(path, width, async page => {
      for (const tabId of ['strikers', 'creators', 'defenders', 'goalkeepers', 'clubs']) {
        await page.eval(`document.querySelector('[data-category-key="${tabId}"]').click()`); await page.settle(500);
        const where = `${path} at ${width} px, ${tabId}`;
        const shape = await page.eval(`({ rows: document.querySelectorAll('[data-home-list-row]').length, inStage: !!document.querySelector('[data-stage] [data-home-actions]'), these: !!document.querySelector('[data-compare-these]'), page: !!document.querySelector('[data-category-page]') })`);
        check(shape.rows === (width < 768 ? 0 : 5) && shape.inStage === (width < 768) && shape.these && shape.page, `${where}: ${width < 768 ? 'no list of cards, the controls under the five rows' : 'the list of five and its controls'} (${JSON.stringify(shape)})`);
        if (tabId === 'clubs') { check(await state(page) === null, `${where}: no top 20 table for clubs`); continue; }
        const want = expectedRows(language, '', tabId);
        const s = await state(page);
        const words = t('topList.showMore', { count: want.rows.length }, language);
        check(s && s.label === words && s.expanded === 'false' && !s.open && !s.shown && s.rows === want.rows.length, `${where}: closed, "${words}", all ${want.rows.length} rows in the page (${s?.rows})`);
        const { bad } = await rowsEqual(page, language, '', tabId);
        check(bad.length === 0, `${where}: the rows equal the file${bad.length ? ': ' + bad.slice(0, 4).join('; ') : ''}`);
        await page.eval(`${BUTTON}.scrollIntoView({ block: 'center' })`); await page.settle(200);
        const top0 = await page.eval(`${BUTTON}.getBoundingClientRect().top`);
        await page.eval(`${BUTTON}.click()`); await page.settle(300);
        const o = await state(page);
        const top1 = await page.eval(`${BUTTON}.getBoundingClientRect().top`);
        check(o.open && o.shown && o.expanded === 'true' && Math.abs(top1 - top0) <= 1, `${where}: opens, and the button stays put`);
        const docW = await page.eval('document.documentElement.scrollWidth');
        check(docW === width, `${where}: the page is ${width} px wide with the table open (${docW})`);
        await page.eval(`${BUTTON}.click()`); await page.settle(300);
      }
    });
  }
}

chrome.close(); standIn.close(); server.close();
if (failures) { console.log(`\n${failures} check(s) failed.`); process.exit(1); }
console.log('\nThe top lists and the club table behave as specified.');
