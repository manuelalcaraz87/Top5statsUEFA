// When the site's data files cannot be loaded, the player, club and compare pages must say so ("We could not load the latest data",
// with a "Try again" button) and not "Page not found". An address that does not exist keeps "Page not found".
//
//   node tests/headless/data-outage-test.mjs [--dist <folder>]       (needs Chrome and a built site with data: build, then scripts/make-pages.mjs)
//
// For each of English and Spanish, on a player page, a club page and a compare page, the files under /data/ are made to fail four ways:
// a server error (500), a missing file (404), a dropped connection, and no answer at all (a timeout, shortened for the test through
// window.__top5Test.dataTimeoutMs). Each must show the message and the button, never "Page not found"; then the files are brought
// back, "Try again" is pressed, and the page must fill in. Addresses that do not exist must still say "Page not found".
import http from 'node:http';
import zlib from 'node:zlib';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, openPage } from './cdp.mjs';
import { twinPath } from '../../src/app/data/addresses.mjs';

const args = process.argv.slice(2);
const distArg = args.indexOf('--dist');
const root = (distArg >= 0 ? args[distArg + 1] : fileURLToPath(new URL('../../dist/', import.meta.url))).replace(/([^/\\])$/, '$1/');
const text = { en: JSON.parse(readFileSync(new URL('../../src/app/text/en.json', import.meta.url), 'utf8')), es: JSON.parse(readFileSync(new URL('../../src/app/text/es.json', import.meta.url), 'utf8')) };
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain' };

let mode = 'ok'; // what the files under /data/ do right now: ok | 500 | 404 | drop | hang
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (pathname.startsWith('/data/') && mode !== 'ok') {
    if (mode === 'drop') { req.socket.destroy(); return; }
    if (mode === 'hang') return; // never answers
    res.writeHead(Number(mode), { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ error: 'test outage' }));
    return;
  }
  let path = join(root, normalize(pathname));
  if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
  let status = 200;
  if (!existsSync(path)) { path = join(root, '404.html'); status = 404; }
  const headers = { 'content-type': types[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' };
  if (/gzip/.test(req.headers['accept-encoding'] ?? '') && extname(path) !== '.woff2') { res.writeHead(status, { ...headers, 'content-encoding': 'gzip' }); res.end(zlib.gzipSync(readFileSync(path))); }
  else { res.writeHead(status, headers); createReadStream(path).pipe(res); }
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`;

const PAGES = {
  player: '/players/raphinha-1496/',
  club: '/clubs/barcelona/',
  compare: '/compare/?t=strikers&c=overall&p=raphinha-1496,lamine-yamal-386828',
};
const MISSING = { player: '/players/no-such-player-1/', club: '/clubs/no-such-club/' };
const pathFor = (en, language) => {
  if (language === 'en') return en;
  const [pathname, search = ''] = en.split('?');
  return twinPath(pathname, 'en', 'es') + (search ? '?' + search : '');
};

const chrome = await launch(9884);
let failures = 0;
const report = (ok, what, detail = '') => { console.log(`${ok ? 'pass' : 'FAIL'}  ${what}${detail ? ' - ' + detail : ''}`); if (!ok) failures++; };
// The headings are drawn in capitals, so words are compared without regard to case.
const visible = async page => (await page.eval(`document.body.innerText`));
const has = (body, words) => body.toLowerCase().includes(words.toLowerCase());

for (const language of ['en', 'es']) {
  const words = text[language];
  const message = words.playerPage.loadError.heading, retry = words.playerPage.loadError.retry, notFound = words.notFound.heading;
  for (const [name, en] of Object.entries(PAGES)) {
    for (const failure of ['500', '404', 'drop', 'hang']) {
      mode = failure;
      const page = await openPage(chrome.port, { width: 390, mobile: true, language: language === 'es' ? 'es-ES' : 'en-US' });
      await page.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__top5Test = { dataTimeoutMs: 1500 };' });
      await page.goto(base + pathFor(en, language));
      const label = `${language} ${name} page, files ${failure === 'hang' ? 'never answer' : failure === 'drop' ? 'drop the connection' : 'answer ' + failure}`;
      try {
        await page.waitFor(`document.body.innerText.toLowerCase().includes(${JSON.stringify(message.toLowerCase())})`, 'the load-error message', 12000);
        const body = await visible(page);
        const button = await page.eval(`[...document.querySelectorAll('button')].some(b => b.innerText.trim() === ${JSON.stringify(retry)})`);
        report(!has(body, notFound) && button, label, button ? 'message and retry button, no "' + notFound + '"' : 'no retry button');
        // Bring the files back and press the button: the page fills in.
        mode = 'ok';
        await page.eval(`[...document.querySelectorAll('button')].find(b => b.innerText.trim() === ${JSON.stringify(retry)}).click()`);
        await page.waitFor(`!document.body.innerText.toLowerCase().includes(${JSON.stringify(message.toLowerCase())}) && document.body.innerText.length > 600`, 'the page after "Try again"', 12000);
        report(true, label + ', then "' + retry + '"', 'the page loads');
      } catch (e) {
        report(false, label, e.message + ' | ' + (await visible(page)).replace(/\s+/g, ' ').slice(0, 160));
      }
      mode = 'ok';
      await page.close();
    }
  }
  // An address that does not exist keeps "Page not found" (the data files are fine).
  for (const [name, en] of Object.entries(MISSING)) {
    const page = await openPage(chrome.port, { width: 390, mobile: true, language: language === 'es' ? 'es-ES' : 'en-US' });
    await page.goto(base + pathFor(en, language));
    try {
      await page.waitFor(`document.body.innerText.toLowerCase().includes(${JSON.stringify(notFound.toLowerCase())})`, '"Page not found"', 12000);
      report(!has(await visible(page), message), `${language} ${name} address that does not exist`, `says "${notFound}"`);
    } catch (e) { report(false, `${language} ${name} address that does not exist`, e.message + ' | ' + (await visible(page)).replace(/\s+/g, ' ').slice(0, 160)); }
    await page.close();
  }
}
chrome.close(); server.close();
if (failures) { console.log(`\n${failures} check(s) failed.`); process.exit(1); }
console.log('\nA data outage shows the load message and a retry button in both languages; an address that does not exist still says "Page not found".');
