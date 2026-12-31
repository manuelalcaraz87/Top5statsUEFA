// The competition pages with the keyboard only, in a real browser:
//   node tests/headless/league-keyboard-test.mjs   (needs Chrome and a site built for the stand-in's address, like layout-shift-test.mjs)
// Tab reaches the category switch, the podium, the two order buttons, "Show all", the race's controls if it has any and the
// movers' links, each with a drawn focus ring; arrows, Enter and Space do what a click does.
// And each competition's own page links all five of its category pages, in the app and in the plain HTML.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launch, openPage } from './cdp.mjs';
import { serveSite } from './layout-shift-lib.mjs';
import { startStandIn } from './stand-in-server.mjs';

const root = process.env.SITE_DIR ?? fileURLToPath(new URL('../../dist/', import.meta.url));
const standIn = await startStandIn({ dataDir: root + 'data/', delayMs: 0, scenario: 'normal', port: 4599 });
const site = await serveSite(root);
const chrome = await launch(9896);

let failures = 0;
const check = (ok, message, detail = '') => { console.log(`${ok ? 'pass' : 'FAIL'}  ${message}${ok || !detail ? '' : `  — ${detail}`}`); if (!ok) failures++; };

const tab = page => page.key('Tab', 'Tab', { vk: 9 });
const enter = page => page.key('Enter', 'Enter', { vk: 13, text: '\r' });
const space = page => page.key(' ', 'Space', { vk: 32, text: ' ' });
const arrow = (page, way) => page.key(`Arrow${way}`, `Arrow${way}`, { vk: way === 'Right' ? 39 : 37 });

/** What has the focus now. */
const FOCUSED = `(() => {
  const e = document.activeElement;
  if (!e || e === document.body) return null;
  const s = getComputedStyle(e);
  const what = e.dataset.categoryKey !== undefined ? 'category:' + e.dataset.categoryKey
    : e.hasAttribute('data-podium-block') ? 'podium:' + e.dataset.rank
    : e.closest('[data-club-table] [role=group]') && e.hasAttribute('aria-pressed') ? 'order'
    : e.closest('[data-disclosure="clubs-table"]') ? 'show-all'
    : e.closest('[data-category-pages]') ? 'page-link:' + e.getAttribute('href')
    : e.closest('[data-race-legend]') ? 'legend'
    : e.closest('[data-race]') ? 'race'
    : e.closest('[data-movers]') && e.tagName === 'A' ? 'mover:' + e.getAttribute('href')
    : 'other';
  return { what, ring: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 };
})()`;

async function open(path, width) {
  const page = await openPage(chrome.port, { width, height: 900, mobile: width < 768, language: path.startsWith('/es') ? 'es-MX' : 'en-US' });
  await page.goto(site.url + path);
  await page.waitFor(`!!document.querySelector('[data-home-panel]') && !!document.querySelector('[data-race]')`, 'the page');
  // Let the race chart and the movers file arrive, then start from the top.
  await page.eval(`document.querySelector('[data-race]').scrollIntoView()`);
  await page.settle(1500);
  await page.eval(`window.scrollTo(0, 0)`);
  await page.settle(300);
  return page;
}

/** Tab through the whole page from the top, noting each stop. */
async function walk(page) {
  const stops = [];
  for (let i = 0; i < 500; i++) {
    await tab(page);
    const at = await page.eval(FOCUSED);
    if (!at) { if (stops.length) break; continue; }
    stops.push(at);
  }
  return stops;
}

const focus = (page, selector) => page.eval(`document.querySelector(${JSON.stringify(selector)}).focus({ focusVisible: true })`);
const count = (page, selector) => page.eval(`document.querySelectorAll(${JSON.stringify(selector)}).length`);

for (const width of [390, 1280]) {
  for (const path of ['/la-liga/', '/la-liga/clubs/', '/premier-league/strikers/', '/es/la-liga/clubes/']) {
    const tag = `${path} at ${width} px`;
    const page = await open(path, width);
    const stops = await walk(page);
    const reached = prefix => stops.filter(s => s.what === prefix || s.what.startsWith(prefix + ':'));

    const keys = await count(page, '[data-category-key]');
    check(reached('category').length === keys, `${tag}: Tab reaches all ${keys} category controls`, String(reached('category').length));
    check(reached('podium').length >= 1, `${tag}: Tab reaches the podium`);
    const order = await count(page, '[data-club-table] [role=group] [aria-pressed]');
    if (order) {
      check(reached('order').length === order, `${tag}: Tab reaches both order buttons`, String(reached('order').length));
      check(reached('show-all').length === 1, `${tag}: Tab reaches "Show all"`);
    }
    const legend = await count(page, '[data-race-legend] :is(a, button, [tabindex])');
    console.log(`note  ${tag}: the race legend has ${legend} controls; the race card has ${reached('race').length} Tab stop(s)`);
    const movers = await count(page, '[data-movers] a');
    check(reached('mover').length === movers, `${tag}: Tab reaches all ${movers} movers links`, String(reached('mover').length));
    const unringed = stops.filter(s => s.what !== 'other' && !s.ring);
    check(unringed.length === 0, `${tag}: every one of those stops draws a focus ring`, unringed.map(s => s.what).join(', '));

    // The podium: arrows move, Enter and Space choose, the focus stays.
    const first = stops.find(s => s.what.startsWith('podium'))?.what.split(':')[1];
    await focus(page, `[data-podium-block][data-rank="${first}"]`);
    await arrow(page, 'Right');
    const next = (await page.eval(FOCUSED))?.what.split(':')[1];
    await enter(page);
    await page.settle(300);
    const chosen = await page.eval(`document.querySelector('[data-home-panel]').dataset.rank`);
    check(next !== first && chosen === next && (await page.eval(FOCUSED))?.what === `podium:${next}`, `${tag}: podium: the arrow moves, Enter chooses, the focus stays`, `${first} -> ${next}, panel ${chosen}`);
    await arrow(page, 'Left');
    await space(page);
    await page.settle(300);
    check(await page.eval(`document.querySelector('[data-home-panel]').dataset.rank`) === first, `${tag}: podium: Space chooses too`);

    if (order) {
      const rows = () => page.eval(`[...document.querySelectorAll('[data-club-table] tbody tr')].map(tr => tr.cells[0].textContent.trim()).join()`);
      const pressed = () => page.eval(`[...document.querySelectorAll('[data-club-table] [role=group] [aria-pressed]')].map(b => b.getAttribute('aria-pressed')).join()`);
      const before = await rows();
      await focus(page, '[data-club-table] [role=group] [aria-pressed="false"]');
      await enter(page);
      await page.settle(300);
      check(await pressed() === 'false,true' && await rows() !== before && (await page.eval(FOCUSED))?.what === 'order', `${tag}: Enter on "Points" reorders the table and keeps the focus`);
      await focus(page, '[data-club-table] [role=group] [aria-pressed="false"]');
      await space(page);
      await page.settle(300);
      check(await pressed() === 'true,false' && await rows() === before, `${tag}: Space on "Top5 Score" puts it back`);
      const visible = () => page.eval(`[...document.querySelectorAll('[data-club-table] tbody tr')].filter(tr => tr.checkVisibility()).length`);
      await focus(page, '[data-disclosure="clubs-table"] [data-disclosure-button]');
      await enter(page);
      await page.settle(300);
      const all = await count(page, '[data-club-table] tbody tr');
      check(await visible() === all && (await page.eval(FOCUSED))?.what === 'show-all', `${tag}: Enter opens all ${all} rows and keeps the focus`);
      await space(page);
      await page.settle(300);
      check(await visible() === 5 && (await page.eval(FOCUSED))?.what === 'show-all', `${tag}: Space closes to five rows and keeps the focus`);
    }

    // The category switch: a button on the competition's page, a link on a category page.
    const isLinks = await page.eval(`document.querySelector('[data-category-key]').tagName === 'A'`);
    const other = isLinks ? 'goalkeepers' : 'defenders';
    await focus(page, `[data-category-key="${other}"]`);
    if (isLinks) {
      await enter(page);
      await page.settle(1200);
      const now = await page.eval(`({ current: document.querySelector('[data-category-key][aria-current="page"]')?.dataset.categoryKey, stage: document.querySelector('[data-stage]').dataset.category })`);
      check(now.current === other && now.stage === other, `${tag}: Enter on the ${other} link opens that page`, JSON.stringify(now));
    } else {
      await enter(page);
      await page.settle(600);
      check(await page.eval(`document.querySelector('[data-stage]').dataset.category`) === other && (await page.eval(FOCUSED))?.what === `category:${other}`, `${tag}: Enter shows the ${other} and keeps the focus`);
      await focus(page, '[data-category-key="clubs"]');
      await space(page);
      await page.settle(600);
      check(await page.eval(`document.querySelector('[data-stage]').dataset.category`) === 'clubs', `${tag}: Space shows the clubs`);
    }
    await page.close();

    // A movers link: Enter opens that page.
    const again = await open(path, width);
    const href = await again.eval(`document.querySelector('[data-movers] a')?.getAttribute('href') ?? null`);
    if (href) {
      await focus(again, '[data-movers] a');
      await enter(again);
      await again.settle(1200);
      check(await again.eval(`location.pathname`) === href.split('?')[0], `${tag}: Enter on the first movers link opens ${href}`, await again.eval(`location.pathname`));
    } else console.log(`note  ${tag}: no movers block today`);
    await again.close();
  }
}

// Each competition's own page: five links to its category pages, written out here so a wrong address cannot agree with itself.
const SLUGS = ['la-liga', 'premier-league', 'serie-a', 'bundesliga', 'ligue-1', 'champions-league'];
const CATEGORY_WORDS = { '': ['clubs', 'strikers', 'creators', 'defenders', 'goalkeepers'], '/es': ['clubes', 'delanteros', 'creadores', 'defensas', 'porteros'] };
for (const slug of SLUGS) for (const [prefix, words] of Object.entries(CATEGORY_WORDS)) {
  const path = `${prefix}/${slug}/`;
  const wanted = words.map(word => `${prefix}/${slug}/${word}/`);
  const html = readFileSync(`${root}${path.slice(1)}index.html`, 'utf8');
  const missing = wanted.filter(href => !html.includes(`<a href="${href}"`));
  check(missing.length === 0, `${path}: the plain HTML links all five category pages`, missing.join(' '));
  for (const width of [390, 1280]) {
    const tag = `${path} at ${width} px`;
    const page = await open(path, width);
    const links = await page.eval(`[...document.querySelectorAll('[data-category-pages] a')].map(a => { const r = a.getBoundingClientRect(); return { href: a.getAttribute('href'), shown: a.checkVisibility(), w: r.width, h: r.height }; })`);
    check(links.map(l => l.href).join() === wanted.join() && links.every(l => l.shown), `${tag}: the app shows five links, to the right addresses`, JSON.stringify(links.map(l => l.href)));
    if (width < 768) check(links.every(l => l.w >= 43.5 && l.h >= 43.5), `${tag}: each link has a 44 px tap area`, links.map(l => `${Math.round(l.w)}x${Math.round(l.h)}`).join(' '));
    const stops = (await walk(page)).filter(s => s.what.startsWith('page-link:'));
    check(stops.length === 5 && stops.every(s => s.ring), `${tag}: Tab reaches all five with a focus ring`, String(stops.length));
    // Every link opens its page, which has no such row of its own.
    for (const href of wanted) {
      await page.eval(`document.querySelector('[data-category-pages] a[href="${href}"]').click()`);
      await page.settle(500);
      const now = await page.eval(`({ at: location.pathname, stage: document.querySelector('[data-stage]')?.dataset.category, row: !!document.querySelector('[data-category-pages]') })`);
      check(now.at === href && now.stage === ['clubs', 'strikers', 'creators', 'defenders', 'goalkeepers'][wanted.indexOf(href)] && !now.row, `${tag}: ${href} opens`, JSON.stringify(now));
      await page.eval(`history.back()`);
      await page.waitFor(`location.pathname === ${JSON.stringify(path)} && !!document.querySelector('[data-category-pages]')`, 'the way back');
    }
    await page.close();
  }
}

console.log(failures === 0 ? '\nThe league pages work with the keyboard.' : `\n${failures} check(s) failed.`);
chrome.close(); standIn.close(); site.close();
process.exit(failures === 0 ? 0 : 1);
