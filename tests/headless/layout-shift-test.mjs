// Layout shift: how much the page jumps while it loads, and which elements moved.
//
//   node tests/headless/layout-shift-test.mjs [options]        (needs Chrome, and a site built with the stand-in's address, see below)
//
// It serves a built site (default dist/) with a slowed connection, answers the live-data requests from a stand-in server
// (stand-in-server.mjs) after a delay, loads each page at each width in phone / tablet / desktop emulation, and prints the
// cumulative layout shift, the biggest shift after the first second, the elements that moved, and the time to first content
// and to the full page.
//
// The site must be built so that it asks the stand-in for live data:
//   VITE_API_PROXY_URL=http://127.0.0.1:4599 pnpm build   then   node scripts/make-pages.mjs   (the address is the default --api-port)
//
// Options:
//   --dist <folder>      built site (default dist)
//   --widths 390,768,1280
//   --pages <names>      comma-separated names from the list in this file (default: all); "quick" = /strikers/, a player page and /la-liga/clubs/ at 390 and 1280 px, English
//   --languages en,es    (default en,es; "quick" uses en only)
//   --network fast|none  fast = 1.6 Mbit/s and 150 ms, like a mid phone connection (default); none = no slowing
//   --api-delay <ms>     how long the stand-in waits before every answer (default 1200)
//   --scenario normal|empty|error   what the stand-in answers (default normal)
//   --give-up <ms>       with --scenario error: cut the 2 minutes of retries to this long (the site reads window.__top5Test)
//   --row-states         instead of the normal run: the match row with no matches anywhere, and with no data after the retries, on the
//                        home page and a league page at every width, each held to a shift of 0.01 (about 2 minutes)
//   --watch <ms>         how long each page is watched (default 9000; 6000 with --pages quick)
//   --json <file>        write every result to this file
//   --no-assert          only report; do not fail on the targets
// Targets (asserted): total shift <= 0.05 on every page and width, and no single shift above 0.02 after the first second.
// Not part of the deploy workflow: it needs Chrome and a second build made for the stand-in's address, and it has only been run on
// Windows, so there is no evidence yet that it runs reliably (and in under a minute) on the build server. Run it by hand before a
// change that touches how pages load:  node tests/headless/layout-shift-test.mjs --pages quick   (about 45 seconds)
// "--self-test" instead proves the measurement works at every width, in phone emulation too, with a page that shifts on purpose.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launch } from './cdp.mjs';
import { measurePage, serveSite } from './layout-shift-lib.mjs';
import { startStandIn } from './stand-in-server.mjs';
import { twinPath } from '../../src/app/data/addresses.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : fallback; };
const flag = name => args.includes('--' + name);
const dist = opt('dist', fileURLToPath(new URL('../../dist/', import.meta.url))).replace(/([^/\\])$/, '$1/');
const widths = opt('widths', '390,768,1280').split(',').map(Number);
const watchMs = Number(opt('watch', opt('pages') === 'quick' ? 6000 : 9000));
const networkName = opt('network', 'fast');
const network = networkName === 'none' ? null : { latency: 150, down: 200_000 };
const apiPort = Number(opt('api-port', 4599));
// The live data is retried every 10 s for 2 minutes before the strip says "No current data". The site reads window.__top5Test to
// shorten that, so the check reaches that state in seconds. Every page load gets it (the setting only matters when the data fails).
const giveUpMs = Number(opt('give-up', 0));
const init = giveUpMs ? `window.__top5Test = { retryEveryMs: 400, giveUpAfterMs: ${giveUpMs} };` : '';

// The pages (English addresses; the Spanish twin is worked out from the address tables). A player and a club that exist in the data.
const PAGES = {
  home: '/',
  strikers: '/strikers/',
  'la-liga-clubs': '/la-liga/clubs/',
  'la-liga-defenders': '/la-liga/defenders/',
  'ucl-goalkeepers': '/champions-league/goalkeepers/',
  'la-liga': '/la-liga/',
  'epl-strikers': '/premier-league/strikers/',
  'ucl-clubs': '/champions-league/clubs/',
  player: '/players/raphinha-1496/',
  club: '/clubs/barcelona/',
  goalkeeper: '/players/joan-garcia-182718/',
  compare: '/compare/?t=strikers&c=overall&p=raphinha-1496,lamine-yamal-386828',
  'compare-four': '/compare/?t=clubs&c=overall&p=barcelona,arsenal,bayern-munich,paris-saint-germain',
  'how-it-works': '/how-it-works/',
};

async function selfTest() {
  // A page that inserts a block after 400 ms, pushing the text below it down: it must register at every width, phone included.
  const html = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;font:16px sans-serif}p{margin:0;padding:8px}</style></head><body>
<p>Top of the page</p><div id="slot"></div><p style="font-size:24px">Text that gets pushed down when the block arrives</p>
<script>setTimeout(() => { document.getElementById('slot').innerHTML = '<div style="height:300px;background:#444">late block</div>'; }, 400);</script></body></html>`;
  const site = await serveSite(dist, { '/__shift__/': html });
  const chrome = await launch(9882);
  let failures = 0;
  for (const width of widths) {
    const r = await measurePage(chrome, `${site.url}/__shift__/`, { width, watchMs: 2500 });
    const ok = r.cls.total > 0.01 && r.cls.total < 0.2;
    console.log(`${ok ? 'pass' : 'FAIL'}  self-test at ${width} px (${width < 700 ? 'phone emulation' : 'desktop'}): measured ${r.cls.total.toFixed(3)}${r.shifts.some(s => s.recentInput) ? ' (Chrome marked it "recent input" and its own score would say 0)' : ''}; moved: ${r.shifts[0]?.sources.map(s => s.what.split('  in ')[0]).join(' | ') ?? 'nothing'}`);
    if (!ok) failures++;
  }
  const still = await measurePage(chrome, `${site.url}/__shift__/?still`, { width: 390, watchMs: 100 });
  chrome.close(); site.close();
  if (failures) { console.log('\nThe measurement missed a deliberate shift.'); process.exit(1); }
  console.log('\nThe measurement sees a deliberate shift at every width, including in phone emulation.');
  void still;
}

if (flag('self-test')) { await selfTest(); process.exit(0); }

const quick = opt('pages') === 'quick';
const rowStates = flag('row-states');
const languages = quick ? ['en'] : opt('languages', 'en,es').split(',');
const runWidths = quick ? [390, 1280] : widths;

// The home page's ranking with no scores file: the podium, the panel and the list keep their room and say "No current data".
const NO_SCORES = `const real = window.fetch.bind(window); window.fetch = (url, options) => (String(url.url ?? url).includes('data/scores.json') ? Promise.resolve(new Response('', { status: 404 })) : real(url, options));
window.__top5Test = { dataTimeoutMs: 1500 };`;

// What to run. Normally one run of the pages asked for (and, with the home page among them, that page again with no scores file). With --row-states, the two awkward states of the match row, each on the home
// page and a league page at every width: "no matches in any competition" (the stand-in answers with no matches) and "no data" (every
// request fails; the 2 minutes of retries are cut to a few seconds through the test setting above). These must stay under 0.01.
const runs = rowStates
  ? [
      { label: 'match row: no matches in any competition', scenario: 'empty', init: '', watch: 5000, pages: ['home', 'la-liga-clubs'], total: 0.01, late: 0.01 },
      { label: 'match row: no data (after the retries)', scenario: 'error', init: `window.__top5Test = { retryEveryMs: 400, giveUpAfterMs: 3500 };`, watch: 7500, pages: ['home', 'la-liga-clubs'], total: 0.01, late: 0.01 },
    ]
  : [{
      label: '', scenario: opt('scenario', 'normal'), init, watch: watchMs,
      pages: quick ? ['strikers', 'player', 'la-liga-clubs'] : opt('pages', Object.keys(PAGES).join(',')).split(','), total: 0.05, late: 0.02,
    }];
if (!rowStates && runs[0].pages.includes('home')) {
  // The home page also on the narrowest phone, where its stacked podium is tallest.
  runs.push({ label: 'home: narrow phone', scenario: 'normal', init, watch: watchMs, pages: ['home'], widths: [320], total: 0.05, late: 0.02 });
  runs.push({ label: 'home: no scores file', scenario: 'normal', init: NO_SCORES, watch: 9000, pages: ['home'], widths: [320, ...runWidths], total: 0.05, late: 0.02 });
}

// A competition's pages with no scores file (the stage, the club table and the race keep their room, the movers leave none),
// and with the race's five page files failing.
if (!rowStates) {
  const wanted = runs[0].pages.filter(n => ['la-liga', 'la-liga-clubs', 'epl-strikers', 'ucl-clubs'].includes(n));
  if (wanted.length) {
    runs.push({ label: 'competition pages: no scores file', scenario: 'normal', init: NO_SCORES, watch: 9000, pages: wanted, widths: [320, ...runWidths], total: 0.05, late: 0.02 });
    runs.push({ label: 'competition pages: page files fail', scenario: 'normal', init: `const real = window.fetch.bind(window); window.fetch = (url, options) => (/\\/data\\/(players|clubs)\\//.test(String(url.url ?? url)) ? Promise.resolve(new Response('', { status: 500 })) : real(url, options));`, watch: 7000, pages: wanted, widths: [320, ...runWidths], total: 0.05, late: 0.02 });
  }
}

// The player, club and compare pages when something is missing: their files fail (the load-error state), or only the smaller
// files do (no match list, no squad totals).
const failing = pattern => `const real = window.fetch.bind(window); window.fetch = (url, options) => (${pattern}.test(String(url.url ?? url)) ? Promise.resolve(new Response('', { status: 500 })) : real(url, options));`;
if (!rowStates) {
  const wanted = runs[0].pages.filter(n => ['player', 'goalkeeper', 'club', 'compare', 'compare-four'].includes(n));
  if (wanted.length) {
    runs.push({ label: 'page files fail', scenario: 'normal', init: failing('/\\/data\\/(players|clubs)\\//'), watch: 7000, pages: wanted, widths: [320, ...runWidths], total: 0.05, late: 0.02 });
    runs.push({ label: 'match lists and squad totals missing', scenario: 'normal', init: failing('/(player-matches|club-matches|squad-totals)\\//'), watch: 7000, pages: wanted, widths: [320, ...runWidths], total: 0.05, late: 0.02 });
  }
}

const site = await serveSite(dist);
const chrome = await launch(9883);
const results = [];
let badCount = 0;
for (const run of runs) {
  if (run.label) console.log(`\n== ${run.label}`);
  const standIn = await startStandIn({ dataDir: dist + 'data/', delayMs: Number(opt('api-delay', 1200)), scenario: run.scenario, port: apiPort });
  const jobs = run.pages.flatMap(name => languages.map(language => ({ name, language })));
  for (const { name, language } of jobs) {
    const en = PAGES[name];
    if (!en) throw new Error('unknown page ' + name);
    const [pathname, search = ''] = en.split('?');
    const path = (language === 'es' ? twinPath(pathname, 'en', 'es') : pathname) + (search ? '?' + search : '');
    // One at a time: a tab that is not in front is not painted, and an unpainted page records no shifts.
    const row = [];
    for (const width of run.widths ?? runWidths) {
      const r = await measurePage(chrome, site.url + path, { width, language: language === 'es' ? 'es-ES' : 'en-US', network, watchMs: run.watch, init: run.init });
      row.push({ name, language, path, width, scenario: run.scenario, ...r });
    }
    for (const r of row) {
      results.push(r);
      const flagged = r.cls.total > run.total || r.cls.lateMax > run.late;
      if (flagged) badCount++;
      console.log(`${flagged ? 'OVER ' : 'ok   '} ${language} ${String(r.width).padStart(4)} px ${path.padEnd(48)} shift ${r.cls.total.toFixed(3)}  biggest after 1 s ${r.cls.lateMax.toFixed(3)}  first content ${r.firstContent ?? '-'} ms  full page ${r.lastChange} ms`);
      for (const s of r.shifts.filter(s => s.value >= 0.005)) {
        console.log(`        ${String(s.at).padStart(5)} ms  ${s.value.toFixed(3)}  ${s.sources.slice(0, 3).map(x => `${x.what.split('  in ')[0]} [${x.from.join(',')} -> ${x.to.join(',')}]`).join('  |  ')}`);
      }
      if (r.errors.length) console.log('        console errors:', r.errors.slice(0, 3).join(' / '));
      if (r.docWidth > r.viewport) console.log(`        WARNING: page is wider than the screen (${r.docWidth} > ${r.viewport})`);
    }
  }
  standIn.close();
}
chrome.close(); site.close();
if (opt('json')) writeFileSync(opt('json'), JSON.stringify(results, null, 1));

console.log(rowStates
  ? `\n${results.length} page loads measured. ${badCount} over the target (shift 0.01 in the two empty states of the match row).`
  : `\n${results.length} page loads measured. ${badCount} over the targets (total shift 0.05, single shift after 1 s 0.02).`);
if (badCount && !flag('no-assert')) process.exit(1);
