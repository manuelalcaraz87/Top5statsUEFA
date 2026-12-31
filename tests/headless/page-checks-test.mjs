// Checks that are about how a page is used rather than what it says:
//   1. match tables on phones (320 and 390 px, both languages, every category and a club): no half-cut column, nothing
//      spilling out of its cell, a fade while there is more to scroll, date and opponent staying put; a club's fits.
//   2. "How this score is calculated" is an h3 (its two parts h4) on player, club and category pages.
//   3. a Compare link of the usual form (?t=&c=&p=) opens the same names and keeps its address.
//   4. the Tab key reaches the role switch, competition pills, chart switches and Compare chips, each with a visible ring.
//   5. what a screen reader is told for the better-side mark and the tie sign.
// Needs Chrome and a built site with data:   node tests/headless/page-checks-test.mjs   (after the build and scripts/make-pages.mjs)
import { fileURLToPath } from 'node:url';
import { launch, openPage } from './cdp.mjs';
import { serveSite } from './layout-shift-lib.mjs';
import { startStandIn } from './stand-in-server.mjs';
import { writeCompareSearch } from '../../src/app/data/compare.mjs';
import { entityPath, infoPath, publicPath } from '../../src/app/data/addresses.mjs';
import { tryText } from '../../src/app/text/text.mjs';
import { readSiteData } from '../../scripts/read-site-data.mjs';
import { readdirSync } from 'node:fs';

const dist = process.env.SITE_DIR ?? fileURLToPath(new URL('../../dist/', import.meta.url));
const data = readSiteData(dist + 'data/');
let failures = 0, checks = 0;
const check = (ok, what) => { checks++; if (!ok) { failures++; console.log(`FAIL  ${what}`); } };

// One player of each category: the first of each ranked list. And one with the role switch.
const players = readdirSync(dist + 'data/players').map(f => f.replace(/\.json$/, ''));
const byId = new Map(players.map(a => [a.split('-').pop(), a]));
const picks = {};
for (const role of ['striker', 'creator', 'defender', 'goalkeeper']) {
  for (const address of players) {
    const views = data.readPlayer(address).views.overall ?? {};
    if (views[role]?.ranked && views[role].rank === 1) { picks[role] = address; break; }
  }
}
const twoRoles = players.find(a => Object.values(data.readPlayer(a).views.overall ?? {}).filter(e => e.ranked).length > 1);
const playerPath = (a, language) => publicPath(entityPath('player', a, language), language);
const clubPath = language => publicPath(entityPath('club', 'bayern-munich', language), language);

const site = await serveSite(dist);
const standIn = await startStandIn({ dataDir: dist + 'data/', delayMs: 100, port: 4599 });
const chrome = await launch(9885);
async function open(path, width = 1280, ready = `!!document.querySelector('h1')`) {
  const page = await openPage(chrome.port, { width, mobile: width < 700 });
  await page.goto(site.url + path);
  await page.waitFor(ready, path);
  await page.settle(900);
  return page;
}

// ── 1. Match tables on phones ────────────────────────────────────────────────────────────────
const TABLE = `(async () => {
  const box = document.querySelector('.t5-matches');
  const all = [...box.closest('section').querySelectorAll('button[aria-expanded="false"]')][0];
  if (all) all.click();
  const wait = () => new Promise(r => setTimeout(r, 350));
  await wait();
  const measure = () => {
    const b = box.getBoundingClientRect(), left = b.left + 1, right = left + box.clientWidth;
    const who = box.querySelector('thead .t5-match-who');
    const fixed = getComputedStyle(who).position === 'sticky' ? who.getBoundingClientRect().right : left;
    const heads = [...box.querySelectorAll('thead .t5-match-col')].map(h => ({ name: h.textContent, r: h.getBoundingClientRect() }));
    const inside = h => h.r.left >= fixed - 1.5 && h.r.right <= right + 1.5;
    return {
      half: heads.filter(h => !inside(h) && h.r.left < right - 1.5 && h.r.right > fixed + 1.5).map(h => h.name),
      seen: heads.filter(inside).length,
      spill: [...box.querySelectorAll('th, td')].filter(c => c.offsetParent && c.scrollWidth > c.clientWidth + 1).map(c => c.textContent),
      fade: !!box.parentElement.dataset.more,
      whoLeft: box.querySelector('tbody .t5-match-who').getBoundingClientRect().left - b.left,
      whoShows: box.querySelector('tbody .t5-match-who').innerText,
    };
  };
  const start = measure();
  const scrolls = box.scrollWidth - box.clientWidth;
  box.scrollLeft = 99999; await wait();
  const end = measure();
  return { scrolls, start, end, page: document.documentElement.scrollWidth - innerWidth };
})()`;

for (const [who, address] of [...Object.entries(picks), ['club', null]]) {
  for (const language of ['en', 'es']) {
    for (const width of [320, 390]) {
      const where = `${who} table ${language} ${width}px`;
      const page = await open(address ? playerPath(address, language) : clubPath(language), width, `!!document.querySelector('.t5-matches tbody tr')`);
      const t = await page.eval(TABLE);
      for (const [at, m] of [['start', t.start], ['end', t.end]]) {
        check(m.half.length === 0, `${where} ${at}: half-cut column ${m.half.join(', ')}`);
        check(m.spill.length === 0, `${where} ${at}: spills out of its cell ${m.spill.slice(0, 3).join(' | ')}`);
        check(m.seen >= (2), `${where} ${at}: only ${m.seen} whole columns shown`);
        check(Math.abs(m.whoLeft) < 2, `${where} ${at}: the date and opponent column moved`);
        check(/\d/.test(m.whoShows), `${where} ${at}: no date in the opponent column`);
      }
      check(t.page <= 0, `${where}: the page scrolls sideways by ${t.page}px`);
      if (who === 'club') check(t.scrolls <= 1 && !t.start.fade, `${where}: a club's table should fit, it is ${t.scrolls}px too wide`);
      else check(t.scrolls > 1 && t.start.fade && !t.end.fade, `${where}: the fade (${t.start.fade} then ${t.end.fade}) does not follow the scroll (${t.scrolls}px)`);
      console.log(`${where}: ${t.scrolls > 1 ? `scrolls, ${t.start.seen} whole columns at a time` : 'fits'}`);
      await page.close();
    }
  }
}

// ── 2. Heading levels ────────────────────────────────────────────────────────────────────────
for (const language of ['en', 'es']) {
  for (const path of [playerPath(picks.striker, language), clubPath(language), language === 'es' ? '/es/delanteros/' : '/strikers/', language === 'es' ? '/es/premier-league/clubes/' : '/premier-league/clubs/']) {
    const page = await open(path, 1280, `[...document.querySelectorAll('h2, h3, h4')].some(h => /How this score|Cómo se calcula/.test(h.textContent))`);
    const h = await page.eval(`(() => { const all = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')]; const i = all.findIndex(h => /How this score|Cómo se calcula/.test(h.textContent)); return { before: all.slice(0, i).map(x => x.tagName), block: [...all[i].parentElement.querySelectorAll('h1,h2,h3,h4,h5,h6')].map(x => x.tagName) }; })()`);
    check(h.block.join() === 'H3,H4,H4' && h.before.includes('H2'), `${path}: headings of the block are ${h.block.join()} after ${h.before.join()}`);
    console.log(`${path}: "How this score is calculated" ${h.block.join()}`);
    await page.close();
  }
}

// ── 3. An old Compare link ───────────────────────────────────────────────────────────────────
for (const language of ['en', 'es']) {
  for (const [category, view, names] of [['strikers', 'overall', ['raphinha-1496', 'lamine-yamal-386828']], ['clubs', 'overall', ['barcelona', 'arsenal', 'bayern-munich', 'paris-saint-germain']]]) {
    const path = publicPath(infoPath('compare', language), language) + writeCompareSearch({ category, view, names });
    const want = names.map(n => (category === 'clubs' ? data.readClub : data.readPlayer)(n).name);
    const page = await open(path, 1280, `document.querySelectorAll('main ul li button[aria-label]').length >= ${names.length}`);
    const got = await page.eval(`({ chips: [...document.querySelectorAll('main ul li')].filter(li => li.querySelector('button[aria-label]')).map(li => li.textContent.replace('✕', '').trim()), search: location.search })`);
    check(got.chips.join() === want.join(), `${path}: shows ${got.chips.join(', ')} instead of ${want.join(', ')}`);
    check(decodeURIComponent(got.search) === writeCompareSearch({ category, view, names }), `${path}: the address became ${got.search}`);
    console.log(`${path} opens ${got.chips.join(', ')}; address ${got.search}`);
    await page.close();
  }
}

// ── 4. The keyboard ──────────────────────────────────────────────────────────────────────────
/** Presses Tab through the page and says, for every control in `selector`, whether it was reached and drew a ring. */
async function tabThrough(page, groups) {
  await page.eval(`(() => { for (const [name, selector] of ${JSON.stringify(Object.entries(groups))}) document.querySelectorAll(selector).forEach(e => { e.dataset.tab = name; }); })()`);
  const total = await page.eval(`Object.fromEntries(${JSON.stringify(Object.keys(groups))}.map(n => [n, document.querySelectorAll('[data-tab="' + n + '"]').length]))`);
  const reached = Object.fromEntries(Object.keys(groups).map(n => [n, new Set()]));
  const ringless = [];
  for (let i = 0; i < 160; i++) {
    await page.key('Tab', 'Tab', { vk: 9 });
    const at = await page.eval(`(() => { const e = document.activeElement; if (!e?.dataset.tab) return null; const s = getComputedStyle(e); return { group: e.dataset.tab, name: (e.getAttribute('aria-label') || e.textContent).trim(), ring: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2 }; })()`);
    if (!at) continue;
    reached[at.group].add(at.name);
    if (!at.ring) ringless.push(at.name);
  }
  return { total, reached, ringless };
}
async function keyboard(path, ready, groups) {
  const page = await open(path, 1280, ready);
  const r = await tabThrough(page, groups);
  for (const name of Object.keys(groups)) {
    check(r.total[name] > 0 && r.reached[name].size === r.total[name], `${path}: Tab reached ${r.reached[name].size} of ${r.total[name]} (${name})`);
    console.log(`${path}: ${name}: Tab reached ${r.reached[name].size} of ${r.total[name]}: ${[...r.reached[name]].join(', ')}`);
  }
  check(r.ringless.length === 0, `${path}: no visible focus ring on ${r.ringless.join(', ')}`);
  console.log(`${path}: controls reached without a visible ring: ${r.ringless.length}`);
  await page.close();
}
await keyboard(playerPath(twoRoles, 'en'), `!!document.querySelector('.t5-seg button')`, {
  'role switch': '.t5-seg button', 'competition pills': `[role="group"][aria-label="${tryText('playerPage.competitions.label', {}, 'en')}"] button`, 'chart switches': `[role="group"][aria-label="${tryText('playerPage.season.buttons', {}, 'en')}"] button`,
});
await keyboard('/compare/?t=strikers&c=overall&p=raphinha-1496,lamine-yamal-386828', `!!document.querySelector('[data-compare-duel] [data-row]')`, {
  'category keys': 'main [role="group"] .t5-key', 'competition pills': 'main [role="group"] .t5-pill', 'name chips (remove)': 'main ul li button[aria-label]',
});

// ── 5. The spoken better-side mark ───────────────────────────────────────────────────────────
for (const language of ['en', 'es']) {
  const path = publicPath(infoPath('compare', language), language) + writeCompareSearch({ category: 'strikers', view: 'overall', names: ['raphinha-1496', 'lamine-yamal-386828'] });
  const page = await open(path, 1280, `!!document.querySelector('[data-compare-duel] [data-row]')`);
  const spoken = await page.eval(`(() => { const say = p => { const c = p.cloneNode(true); c.querySelectorAll('[aria-hidden="true"], [data-note]').forEach(e => e.remove()); return c.textContent.trim(); }; const all = [...document.querySelectorAll('[data-compare-duel] [data-side]')]; return { best: all.filter(p => p.dataset.best).map(say), tie: all.filter(p => [...p.querySelectorAll('[aria-hidden="true"]')].some(e => e.textContent === '=')).map(say) }; })()`);
  const word = language === 'es' ? '(mejor)' : '(best)';
  check(spoken.best.length > 0 && spoken.best.every(s => s.endsWith(word)), `${path}: a marked figure is not spoken as ${word}`);
  console.log(`${language}: a screen reader hears, for a marked figure: "${spoken.best[0]}"${spoken.tie[0] ? `; for a tie: "${spoken.tie[0]}"` : ''}`);
  await page.close();
}

chrome.close(); site.close(); standIn.close();
console.log(`\n${checks} checks, ${failures} failures.`);
process.exit(failures ? 1 : 0);
