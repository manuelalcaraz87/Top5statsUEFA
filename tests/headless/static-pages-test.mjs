// The plain content of every built page, in a real browser: readable and tidy with scripts turned off, and replaced
// cleanly when the app starts (no flash, no jump, one h1, no repeated ids). Both languages, 390 and 1280 px.
// Needs Chrome and a built site with data:   node tests/headless/static-pages-test.mjs   (after the build and scripts/make-pages.mjs)
// Optional: BASELINE_DIR=<a built copy of origin/main>  also checks that, with scripts on, the visible text of every page
// is the same as before (apart from the two new footer links, and the "Show top 20" button of the player lists) and that the page does not shift more than before.
import http from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, openPage } from './cdp.mjs';

const root = process.env.SITE_DIR ?? fileURLToPath(new URL('../../dist/', import.meta.url));
const baselineRoot = process.env.BASELINE_DIR ?? null;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.xml': 'application/xml', '.txt': 'text/plain' };
function serve(dir) {
  const server = http.createServer((req, res) => {
    let path = join(dir, normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
    let status = 200;
    if (!existsSync(path)) { path = join(dir, '404.html'); status = 404; }
    res.writeHead(status, { 'content-type': types[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    createReadStream(path).pipe(res);
  });
  return new Promise(ok => server.listen(0, '127.0.0.1', () => ok({ server, base: `http://127.0.0.1:${server.address().port}` })));
}
const site = await serve(root);
const baseline = baselineRoot ? await serve(baselineRoot) : null;

const players = JSON.parse(readFileSync(join(root, 'data/players-index.json'), 'utf8')).players;
const unranked = players.find(p => !p.currentlyRanked).addressName;
const PAGES = {
  en: ['/', '/strikers/', '/la-liga/clubs/', '/players/lamine-yamal-386828/', `/players/${unranked}/`, '/clubs/barcelona/', '/how-it-works/', '/compare/', '/players/', '/all-clubs/'],
  es: ['/es/', '/es/delanteros/', '/es/la-liga/clubes/', '/es/jugadores/lamine-yamal-386828/', `/es/jugadores/${unranked}/`, '/es/clubes/barcelona/', '/es/como-funciona/', '/es/comparar/', '/es/jugadores/', '/es/todos-los-clubes/'],
};
const NEW_PAGES = new Set(['/players/', '/all-clubs/', '/es/jugadores/', '/es/todos-los-clubes/']);

// Measured in the page from its very first moment: how much the layout shifts, and whether the plain content was ever visible.
const WATCH = `(() => {
  window.__shifts = [];
  new PerformanceObserver(list => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.__shifts.push({ value: e.value, at: e.startTime }); }).observe({ type: 'layout-shift', buffered: true });
  // The moment the app first puts something in the root element (anything that is not the plain page).
  window.__appAt = null;
  new MutationObserver(() => {
    const root = document.getElementById('root');
    if (window.__appAt === null && root && [...root.children].some(c => !c.classList.contains('sp'))) window.__appAt = performance.now();
  }).observe(document, { childList: true, subtree: true });
  window.__plainSeen = false;
  const look = () => { const sp = document.querySelector('.sp'); if (sp && getComputedStyle(sp).display !== 'none') window.__plainSeen = true; requestAnimationFrame(look); };
  look();
})()`;

const SUMMARY = `(() => {
  const ids = [...document.querySelectorAll('[id]')].map(e => e.id);
  return {
    h1: [...document.querySelectorAll('h1')].map(h => h.innerText.trim()),
    duplicateIds: ids.filter((id, i) => ids.indexOf(id) !== i),
    plain: !!document.querySelector('.sp'),
    plainShown: !!document.querySelector('.sp') && getComputedStyle(document.querySelector('.sp')).display !== 'none',
    lang: document.documentElement.lang,
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    background: getComputedStyle(document.querySelector('.sp') ?? document.body).backgroundColor,
    text: document.body.innerText,
    links: [...document.querySelectorAll('a[href]')].length,
    shift: (window.__shifts ?? []).reduce((a, e) => a + e.value, 0),
    // What shifted up to the moment the app started: the swap of the plain page for the app. Later shifts are the app's own loading.
    swapShift: (window.__shifts ?? []).filter(e => window.__appAt !== null && e.at <= window.__appAt + 100).reduce((a, e) => a + e.value, 0),
    plainSeen: window.__plainSeen ?? false,
  };
})()`;

const chrome = await launch(9884);
let failures = 0;
const check = (ok, message) => { console.log(`${ok ? 'pass' : 'FAIL'}  ${message}`); if (!ok) failures++; };

async function visit(base, path, { width, scripts }) {
  const page = await openPage(chrome.port, { width, height: 900, mobile: width < 600 });
  await page.send('Emulation.setScriptExecutionDisabled', { value: !scripts });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: WATCH });
  await page.goto(base + path);
  if (scripts) {
    await page.waitFor(`!document.querySelector('[data-static-page]') && !!document.querySelector('#root > *')`, 'the app to start');
    await page.settle(2500);
  } else await page.settle(300);
  const summary = await page.eval(SUMMARY);
  const errors = page.consoleErrors.filter(e => !/Failed to load resource|ERR_|net::|fetch|NetworkError|CORS|Access to|VITE_API_PROXY_URL/i.test(e));
  await page.close();
  return { ...summary, errors };
}

const isNew = path => NEW_PAGES.has(path);
for (const language of ['en', 'es']) {
  for (const path of PAGES[language]) {
    if (process.env.ONLY && !path.includes(process.env.ONLY)) continue; // ONLY=<part of an address>, WIDTH=1280: run just those
    for (const width of [390, 1280].filter(w => !process.env.WIDTH || String(w) === process.env.WIDTH)) {
      const label = `${path} at ${width} px`;
      // Scripts off: the plain page, readable and tidy on its own.
      const off = await visit(site.base, path, { width, scripts: false });
      check(off.plainShown && off.h1.length === 1 && off.h1[0].length > 0, `${label}, scripts off: the plain page is shown with one h1 ("${off.h1[0]}")`);
      check(off.lang === language, `${label}, scripts off: the page's language is ${language}`);
      check(off.scrollWidth <= width && off.bodyScrollWidth <= width, `${label}, scripts off: nothing wider than the screen (${off.scrollWidth} px)`);
      check(off.background === 'rgb(13, 13, 13)', `${label}, scripts off: a dark page (${off.background})`);
      check(off.duplicateIds.length === 0, `${label}, scripts off: no repeated ids`);
      // Scripts on: the app replaces it cleanly.
      const on = await visit(site.base, path, { width, scripts: true });
      check(!on.plain && !on.plainSeen, `${label}, scripts on: the plain page was never visible and is gone once the app starts`);
      check(on.h1.length === 1, `${label}, scripts on: one h1 after the app has started (${JSON.stringify(on.h1)})`);
      check(on.duplicateIds.length === 0, `${label}, scripts on: no repeated ids (${on.duplicateIds.join(', ')})`);
      check(on.errors.length === 0, `${label}, scripts on: no errors in the console ${on.errors.slice(0, 2).join(' | ')}`);
      if (baseline && !isNew(path)) {
        const before = await visit(baseline.base, path, { width, scripts: true });
        // The footer has two new links; everything else must read the same.
        // (The match strip's "loading" and "waking up live data" lines change with the time the live server takes to answer: they are not part of the page.)
        const strip = s => s.replace(/\n(All ranked players|Todos los jugadores clasificados|All clubs|Todos los clubes|Show top \d+|Ver los \d+ mejores)(?=\n|$)/g, '').replace(/\n(Waking up live data[^\n]*|Activando los datos en vivo[^\n]*|Loading…|Cargando…)/g, '').replace(/\s+/g, ' ').trim();
        check(strip(on.text) === strip(before.text), `${label}, scripts on: the visible text is the same as before`);
        check(on.swapShift <= before.swapShift + 0.001, `${label}, scripts on: swapping the plain page for the app shifts nothing more than before (${on.swapShift.toFixed(4)} now, ${before.swapShift.toFixed(4)} before; the app's own loading later: ${on.shift.toFixed(2)} now, ${before.shift.toFixed(2)} before)`);
      } else check(on.swapShift < 0.001, `${label}, scripts on: the page does not shift as the app starts (${on.swapShift.toFixed(4)}; later ${on.shift.toFixed(4)})`);
    }
  }
}
chrome.close();
site.server.close();
baseline?.server.close();
if (failures) { console.log(`\n${failures} check(s) failed.`); process.exit(1); }
console.log('\nEvery page is tidy with scripts off and is replaced cleanly when the app starts.');
