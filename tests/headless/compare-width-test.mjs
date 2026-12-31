// The compare page must never be wider than the screen: the document is exactly as wide as the viewport at 320 and 390 px,
// with two (head to head), three and four names
// chosen, in both languages (the wide table of three or four scrolls inside its own box).
// Needs Chrome and a built site with data:   node tests/headless/compare-width-test.mjs   (after the build and scripts/make-pages.mjs)
import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, openPage } from './cdp.mjs';

const root = fileURLToPath(new URL('../../dist/', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const server = http.createServer((req, res) => {
  let path = join(root, normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
  let status = 200;
  if (!existsSync(path)) { path = join(root, '404.html'); status = 404; }
  res.writeHead(status, { 'content-type': types[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  createReadStream(path).pipe(res);
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`;

const names = ['raphinha-1496', 'lamine-yamal-386828', 'kylian-mbappe-278', 'donyell-malen-249'];
const chrome = await launch(9881);
let failures = 0;
for (const language of ['en', 'es']) {
  for (const width of [320, 390]) {
    for (const count of [2, 3, 4]) {
      const page = await openPage(chrome.port, { width, mobile: true });
      await page.goto(`${base}${language === 'es' ? '/es/comparar/' : '/compare/'}?t=strikers&c=overall&p=${names.slice(0, count).join(',')}`);
      await page.waitFor(`!!document.querySelector('[data-compare-table], [data-compare-duel]')`, 'the comparison');
      await page.settle(1500);
      // The page is as wide as the screen asked for: the document, its body, and the layout viewport (a wider page makes a phone widen its viewport).
      const m = await page.eval(`({ viewport: innerWidth, document: document.documentElement.scrollWidth, body: document.body.scrollWidth })`);
      const ok = m.viewport === width && m.document === width && m.body === width;
      console.log(`${ok ? 'pass' : 'FAIL'}  ${language} ${width} px, ${count} names: document ${m.document}, body ${m.body}, viewport ${m.viewport}`);
      if (!ok) failures++;
      await page.close();
    }
  }
}
chrome.close();
server.close();
if (failures) { console.log(`\n${failures} width check(s) failed.`); process.exit(1); }
console.log('\nThe compare page is exactly as wide as the screen in every case.');
