// Does a change leave every page looking exactly as before once it has loaded?
//
//   node tests/headless/compare-screenshots.mjs <built site A> <built site B> [--widths 390,768,1280] [--pages a,b] [--out folder]
//
// Both built sites are served, each loaded page is left to finish (no slowing, so the live-data stand-in has answered), and a
// full-page screenshot plus the page's visible text are taken from each. It reports, for every page, language and width, whether the
// text is identical, whether the page height is identical, and how many pixels differ. Both sites must have been built for the
// stand-in's address (see layout-shift-test.mjs). The pages are those of layout-shift-test.mjs; "--pages all" adds every list tab.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, openPage } from './cdp.mjs';
import { serveSite } from './layout-shift-lib.mjs';
import { startStandIn } from './stand-in-server.mjs';
import { twinPath } from '../../src/app/data/addresses.mjs';

const args = process.argv.slice(2);
const [distA, distB] = args.filter(a => !a.startsWith('--') && !/^\d/.test(a)).slice(0, 2).map(p => p.replace(/([^/\\])$/, '$1/'));
const opt = (name, fallback) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : fallback; };
const widths = opt('widths', '390,768,1280').split(',').map(Number);
const out = opt('out');
if (out) mkdirSync(out, { recursive: true });

const PAGES = {
  home: '/', strikers: '/strikers/', 'la-liga-clubs': '/la-liga/clubs/', 'ucl-goalkeepers': '/champions-league/goalkeepers/',
  player: '/players/raphinha-1496/', club: '/clubs/barcelona/', compare: '/compare/?t=strikers&c=overall&p=raphinha-1496,lamine-yamal-386828',
  'how-it-works': '/how-it-works/',
  creators: '/creators/', defenders: '/defenders/', clubs: '/clubs/', 'epl-home': '/premier-league/', 'ucl-clubs': '/champions-league/clubs/',
  players: '/players/', 'all-clubs': '/all-clubs/', 'compare-empty': '/compare/',
};
const basic = ['home', 'strikers', 'la-liga-clubs', 'ucl-goalkeepers', 'player', 'club', 'compare', 'how-it-works'];
const pageArg = opt('pages', 'basic');
const names = pageArg === 'basic' ? basic : pageArg === 'all' ? Object.keys(PAGES) : pageArg.split(',');

const standIn = await startStandIn({ dataDir: distA + 'data/', delayMs: 50, port: Number(opt('api-port', 4599)) });
const sites = [await serveSite(distA), await serveSite(distB)];
const chrome = await launch(9884);

/** Loads one page and returns its text, its height and its screenshot (as bytes). */
async function load(site, path, width, language) {
  const page = await openPage(chrome.port, { width, mobile: width < 700, language: language === 'es' ? 'es-ES' : 'en-US' });
  await page.send('Page.bringToFront').catch(() => {});
  await page.goto(site.url + path);
  await page.settle(4500);
  // Anything that moves by itself must be still: no animations, no blinking caret, and the same moment for the clock-based words.
  await page.eval(`(() => { const s = document.createElement('style'); s.textContent = '*{animation:none!important;transition:none!important;caret-color:transparent!important}'; document.head.append(s); })()`);
  await page.settle(200);
  const info = await page.eval(`({ text: (document.getElementById('root')?.innerText || '').replace(/\\s+/g, ' ').trim(), height: document.documentElement.scrollHeight })`);
  const shot = await page.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  await page.close();
  return { ...info, png: Buffer.from(shot.data, 'base64') };
}

let differences = 0;
for (const name of names) {
  for (const language of ['en', 'es']) {
    const en = PAGES[name];
    const [pathname, search = ''] = en.split('?');
    const path = (language === 'es' ? twinPath(pathname, 'en', 'es') : pathname) + (search ? '?' + search : '');
    for (const width of widths) {
      const [a, b] = [await load(sites[0], path, width, language), await load(sites[1], path, width, language)];
      const sameText = a.text === b.text;
      const sameHeight = a.height === b.height;
      const samePng = a.png.equals(b.png);
      if (!sameText || !sameHeight) differences++;
      console.log(`${sameText && sameHeight ? (samePng ? 'same ' : 'same*') : 'DIFF '} ${language} ${String(width).padStart(4)} px ${path.padEnd(50)} text ${sameText ? 'identical' : 'DIFFERENT'}, height ${a.height} / ${b.height}${samePng ? ', pixels identical' : ', pixels differ'}`);
      if (!sameText) {
        let i = 0; while (a.text[i] === b.text[i]) i++;
        console.log(`        first difference at ${i}: A "${a.text.slice(Math.max(0, i - 30), i + 50)}"  B "${b.text.slice(Math.max(0, i - 30), i + 50)}"`);
      }
      if (out && (!samePng || !sameHeight)) {
        const base = `${name}-${language}-${width}`;
        writeFileSync(join(out, base + '-A.png'), a.png); writeFileSync(join(out, base + '-B.png'), b.png);
      }
    }
  }
}
chrome.close(); sites.forEach(s => s.close()); standIn.close();
console.log(`\n${differences} page(s) with different text or height.`);
process.exit(differences ? 1 : 0);
