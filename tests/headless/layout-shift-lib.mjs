// Shared pieces of the layout-shift checks: a static server for a built site (gzip, like GitHub Pages), the recorder that is
// injected into every page before it starts, and one function that loads a page and returns what moved.
import http from 'node:http';
import zlib from 'node:zlib';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { openPage } from './cdp.mjs';

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain' };
const compressible = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt']);

/** Serves a built site folder the way GitHub Pages does: folders give their index.html, a missing address gives 404.html, text is gzipped. */
export async function serveSite(root, extra = {}) {
  const server = http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (extra[pathname]) { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(extra[pathname]); return; }
    let path = join(root, normalize(pathname));
    if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
    let status = 200;
    if (!existsSync(path)) { path = join(root, '404.html'); status = 404; }
    const ext = extname(path);
    const headers = { 'content-type': types[ext] ?? 'application/octet-stream', 'cache-control': 'no-store' };
    if (compressible.has(ext) && /gzip/.test(req.headers['accept-encoding'] ?? '')) {
      res.writeHead(status, { ...headers, 'content-encoding': 'gzip' });
      res.end(zlib.gzipSync(readFileSync(path)));
    } else { res.writeHead(status, headers); createReadStream(path).pipe(res); }
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}

// Injected before the page's own scripts. Records every layout shift (what moved, from where to where), when the first real
// content showed, and when the page last changed.
const RECORDER = `(() => {
  const describe = n => {
    if (n && n.nodeType !== 1) n = n.parentElement;
    if (!n) return '(gone)';
    const cls = (typeof n.className === 'string' ? n.className : '').split(/\\s+/).filter(Boolean).slice(0, 3).join('.');
    const text = (n.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 28);
    const path = []; for (let p = n.parentElement, i = 0; p && i < 2; p = p.parentElement, i++) path.push(p.tagName.toLowerCase() + (p.id ? '#' + p.id : ''));
    return n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + (cls ? '.' + cls : '') + (text ? ' "' + text + '"' : '') + '  in ' + path.join(' < ');
  };
  const rect = r => [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)];
  const w = window.__ls = { shifts: [], firstContent: null, lastChange: 0, fcp: null };
  new PerformanceObserver(list => {
    for (const e of list.getEntries()) w.shifts.push({
      at: Math.round(e.startTime), value: e.value, recentInput: e.hadRecentInput,
      sources: e.sources.map(s => ({ what: describe(s.node), from: rect(s.previousRect), to: rect(s.currentRect) })),
    });
  }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver(list => { for (const e of list.getEntries()) if (e.name === 'first-contentful-paint') w.fcp = Math.round(e.startTime); }).observe({ type: 'paint', buffered: true });
  // "Content": text a visitor can see inside the app's root, not the plain page that is hidden while the app starts.
  const visibleText = () => {
    const root = document.getElementById('root'); if (!root) return 0;
    let n = 0; for (const el of root.children) if (!el.classList.contains('sp') && getComputedStyle(el).display !== 'none') n += (el.innerText || '').trim().length;
    return n;
  };
  const note = () => {
    const now = Math.round(performance.now());
    if (w.firstContent === null && visibleText() >= 20) w.firstContent = now;
    w.lastChange = now;
  };
  const start = () => new MutationObserver(note).observe(document, { childList: true, subtree: true, characterData: true });
  start();
})();`;

/**
 * Loads `url` in a fresh tab of `chrome` and watches it for `watchMs`. `network` slows the connection
 * ({ latency, down } in ms and bytes a second; omit for none). Returns every shift and the timings.
 * `mobile` switches on phone emulation (touch, mobile viewport rules), as a phone would have.
 */
export async function measurePage(chrome, url, options) {
  // A tab that stops answering must not stop the whole run: give up on it after the watch time plus 20 s and try once more.
  for (let attempt = 1; ; attempt++) {
    let timer;
    try {
      return await Promise.race([
        measureOnce(chrome, url, options),
        new Promise((_, bad) => { timer = setTimeout(() => bad(new Error('the page stopped answering')), (options.watchMs ?? 9000) + 20_000); }),
      ]);
    } catch (e) {
      if (attempt >= 2) throw new Error(`${url} at ${options.width} px: ${e.message}`);
      console.log(`        (retrying ${url} at ${options.width} px: ${e.message})`);
    } finally { clearTimeout(timer); }
  }
}

async function measureOnce(chrome, url, { width, height = 900, mobile = width < 700, language = 'en-US', network = null, watchMs = 9000, cpu = 1, init = '' }) {
  const page = await openPage(chrome.port, { width, height, mobile, language });
  if (network) await page.send('Network.emulateNetworkConditions', { offline: false, latency: network.latency, downloadThroughput: network.down, uploadThroughput: network.down });
  if (cpu > 1) await page.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: RECORDER });
  if (init) await page.send('Page.addScriptToEvaluateOnNewDocument', { source: init });
  await page.send('Page.bringToFront').catch(() => {});
  const started = Date.now();
  // A throttled page can be slow to fire "load": do not wait for it beyond the watch time.
  await Promise.race([page.goto(url), new Promise(r => setTimeout(r, watchMs))]);
  const left = watchMs - (Date.now() - started);
  if (left > 0) await new Promise(r => setTimeout(r, left));
  const r = await page.eval(`(() => { const w = window.__ls; return { ...w, bodyText: (document.getElementById('root')?.innerText || '').length, docHeight: document.documentElement.scrollHeight, docWidth: document.documentElement.scrollWidth, viewport: innerWidth, loadingWords: /Loading|Cargando/.test(document.body.innerText) }; })()`);
  const errors = page.consoleErrors.filter(e => !/Failed to load resource|favicon|net::ERR|503|Football Data API Error/.test(e));
  await page.close();
  return { ...r, errors, cls: summarise(r.shifts) };
}

/**
 * Every shift counts, whether or not Chrome says "recent input". The checks never touch the page, yet in phone emulation Chrome
 * marks the very first shifts as caused by input, and the official score then leaves them out: a page that jumps shows 0.
 * That is the likely reason an outside check reported 0 at 390 px. Here nothing is left out.
 * Returns the total of all shifts, the official "cumulative layout shift" (largest 1-second window), and the biggest late shift. */
export function summarise(shifts) {
  const own = shifts;
  const total = own.reduce((a, s) => a + s.value, 0);
  let best = 0, windowSum = 0, windowStart = 0, last = 0;
  for (const s of own) {
    if (windowSum > 0 && (s.at - last > 1000 || s.at - windowStart > 5000)) { windowSum = 0; }
    if (windowSum === 0) windowStart = s.at;
    windowSum += s.value; last = s.at; best = Math.max(best, windowSum);
  }
  const late = own.filter(s => s.at > 1000).reduce((a, s) => Math.max(a, s.value), 0);
  return { total, window: best, lateMax: late, count: own.length };
}
