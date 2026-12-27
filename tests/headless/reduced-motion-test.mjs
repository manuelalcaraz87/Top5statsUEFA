// Two small accessibility checks on a built site:
//  1. A visitor who has asked for reduced motion gets no animation: the pulsing live dot (Tailwind's animate-pulse) and every other
//     animation or transition runs for no time, and scrolling does not glide. Without the request the dot still pulses.
//  2. "Loading…" is announced once: while a page is loading, exactly one element carries role="status" with the loading words
//     (the player page, the home page's list), not one for every box on the page.
//   node tests/headless/reduced-motion-test.mjs [--dist <folder>]     (needs Chrome and a built site with data)
import { fileURLToPath } from 'node:url';
import { launch, openPage } from './cdp.mjs';
import { serveSite } from './layout-shift-lib.mjs';

const args = process.argv.slice(2);
const i = args.indexOf('--dist');
const dist = (i >= 0 ? args[i + 1] : fileURLToPath(new URL('../../dist/', import.meta.url))).replace(/([^/\\])$/, '$1/');
const site = await serveSite(dist);
const chrome = await launch(9885);
let failures = 0;
const report = (ok, what, detail = '') => { console.log(`${ok ? 'pass' : 'FAIL'}  ${what}${detail ? ' - ' + detail : ''}`); if (!ok) failures++; };

const seconds = text => parseFloat(text) * (/ms$/.test(text) ? 0.001 : 1); // "1e-05s" and "0.15s" alike

// 1. Reduced motion.
for (const reduced of [true, false]) {
  const page = await openPage(chrome.port, { width: 1280 });
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }] });
  await page.goto(site.url + '/');
  await page.waitFor(`document.querySelector('#root')?.innerText.length > 50`, 'the app');
  const r = await page.eval(`(() => {
    const dot = document.createElement('span');
    dot.className = 'h-1.5 w-1.5 animate-pulse rounded-full bg-red-500 motion-reduce:animate-none';
    const bare = document.createElement('span'); bare.className = 'animate-pulse';   // as if a place forgot the motion-reduce class
    const fade = document.createElement('span'); fade.className = 'transition-opacity';
    document.body.append(dot, bare, fade);
    const s = e => getComputedStyle(e);
    return { dot: s(dot).animationName, bare: s(bare).animationDuration, bareName: s(bare).animationName, fade: s(fade).transitionDuration, scroll: s(document.documentElement).scrollBehavior };
  })()`);
  if (reduced) report(r.dot === 'none', 'reduced motion: the live dot does not pulse', `animation "${r.dot}"`);
  if (reduced) report(seconds(r.bare) <= 0.0001 && seconds(r.fade) <= 0.0001, 'reduced motion: any other animation or transition runs for no time', `animation ${r.bare}, transition ${r.fade}`);
  if (!reduced) report(/pulse/.test(r.bareName) && seconds(r.fade) >= 0.1, 'no request: animations are as before', `animation "${r.bareName}", transition ${r.fade}`);
  await page.close();
}

// 2. "Loading…" once. The data answers slowly (a 100 KB/s connection), so the loading boxes are on screen for a while.
for (const [name, path, wanted] of [['player page', '/players/raphinha-1496/', 1], ['club page', '/clubs/barcelona/', 1], ['home page', '/', 1], ['la liga clubs page', '/la-liga/clubs/', 1]]) {
  for (const language of ['en', 'es']) {
    const page = await openPage(chrome.port, { width: 390, mobile: true, language: language === 'es' ? 'es-ES' : 'en-US' });
    await page.send('Network.emulateNetworkConditions', { offline: false, latency: 300, downloadThroughput: 100_000, uploadThroughput: 100_000 });
    const url = site.url + (language === 'es' ? { '/': '/es/', '/players/raphinha-1496/': '/es/jugadores/raphinha-1496/', '/clubs/barcelona/': '/es/clubes/barcelona/', '/la-liga/clubs/': '/es/la-liga/clubes/' }[path] : path);
    const loaded = page.goto(url).catch(() => {});
    const word = language === 'es' ? 'Cargando' : 'Loading';
    const count = `[...document.querySelectorAll('[role=status]')].filter(e => e.innerText.includes(${JSON.stringify(word)})).length`;
    // Sample while the page is loading: the most that were ever there at once must be the wanted number (and there must have been one).
    let most = 0;
    for (let k = 0; k < 40; k++) {
      try { most = Math.max(most, await page.eval(count)); } catch { /* page still starting */ }
      if (k > 4 && most >= 1) { /* keep sampling a little to catch a second one arriving */ }
      await new Promise(r => setTimeout(r, 150));
    }
    report(most === wanted, `${language} ${name}: "${word}…" announced once while loading`, `${most} status element(s) with the words`);
    await Promise.race([loaded, new Promise(r => setTimeout(r, 100))]);
    await page.close();
  }
}
chrome.close(); site.close();
if (failures) { console.log(`\n${failures} check(s) failed.`); process.exit(1); }
console.log('\nReduced motion stops every animation; "Loading…" is announced once.');
