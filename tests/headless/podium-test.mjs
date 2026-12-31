// The home page's podium, side panel and top-five list (/ and /es/), against the scores file of the built site: block
// heights follow the scores on the fixed scale, the order, the chosen state, the panel's content, both languages, all five
// categories, at 320, 390, 768, 1024, 1280 and 1440 px; from 1024 px, the panel no taller than the stage and under 40 px
// of empty room above the tallest block; from 768 px, the marked lines cross no writing; on a phone, no list of cards but
// its controls under the five rows, and every row's season totals in its panel; keyboard, tap areas, reduced motion, and the no-data state.
//   node tests/headless/podium-test.mjs [--dist <folder>]     (needs Chrome and a built site with data)
import { fileURLToPath } from 'node:url';
import { launch, openPage } from './cdp.mjs';
import { serveSite } from './layout-shift-lib.mjs';
import { readSiteData } from '../../scripts/read-site-data.mjs';
import { BASE_PERCENT, BASE_PX, PODIUM_ORDER, STAGE_CATEGORIES, barPercent, blockHeight } from '../../src/app/data/podium.mjs';
import { CATEGORY_OF_TAB_ID, cardStatKeys, formatStatValue } from '../../src/app/data/statsV31.mjs';
import { formatFixed, formatOneDecimal } from '../../src/app/text/format.mjs';
import { t } from '../../src/app/text/text.mjs';

const args = process.argv.slice(2);
const at = args.indexOf('--dist');
const dist = (at >= 0 ? args[at + 1] : fileURLToPath(new URL('../../dist/', import.meta.url))).replace(/([^/\\])$/, '$1/');
const { scores } = readSiteData(dist + 'data/');

let failures = 0;
let checks = 0;
const check = (ok, what, detail = '') => { checks++; if (!ok) { failures++; console.log(`FAIL  ${what}${detail ? ' - ' + detail : ''}`); } };
const same = (got, want, what) => check(JSON.stringify(got) === JSON.stringify(want), what, `got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`);

// The scale itself: fixed, never rescaled.
same([blockHeight(30), blockHeight(50)], [BASE_PX, BASE_PX], 'scale: 50 or less stands on the base');
check(blockHeight(90) > blockHeight(80) && blockHeight(100) > blockHeight(90), 'scale: a higher score is a higher block');
same([barPercent(50), barPercent(100)], [BASE_PERCENT, 100], 'scale: the stacked bar runs from the base to the whole track');

const site = await serveSite(dist);
const chrome = await launch(9873);
const click = (page, selector) => page.eval(`document.querySelector(${JSON.stringify(selector)}).click()`);

const read = page => page.eval(`(() => {
  const text = e => e ? e.textContent.replace(/\\s+/g, ' ').trim() : null;
  const box = e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, bottom: r.bottom }; };
  const panel = document.querySelector('[data-home-panel]');
  return {
    blocks: [...document.querySelectorAll('[data-podium-block]')].map(b => ({
      rank: Number(b.dataset.rank), pressed: b.getAttribute('aria-pressed'), aria: b.getAttribute('aria-label'), box: box(b),
      name: text(b.querySelector('[data-podium-name]')), club: text(b.querySelector('[data-podium-club]')), words: b.innerText,
      height: b.querySelector('[data-podium-height]') && box(b.querySelector('[data-podium-height]')),
      bar: b.querySelector('[data-podium-bar]') && box(b.querySelector('[data-podium-bar]')).w / box(b.querySelector('.t5-stack-track')).w * 100,
      cut: [...b.querySelectorAll('[data-podium-name],[data-podium-club]')].some(e => e.scrollWidth > e.clientWidth + 1 || getComputedStyle(e).textOverflow === 'ellipsis'),
    })),
    lines: [...document.querySelectorAll('[data-podium-line]')].map(l => ({ value: Number(l.dataset.podiumLine), y: box(l).y })),
    panel: panel && {
      rank: Number(panel.dataset.rank), name: text(panel.querySelector('[data-panel-name]')), score: text(panel.querySelector('[data-panel-score]')),
      text: panel.innerText, underChosen: !!panel.parentElement.querySelector(':scope > [data-podium-block][aria-pressed=true]'),
      bars: [...panel.querySelectorAll('[role=meter]')].map(m => text(m.previousElementSibling.lastElementChild)),
      stats: [...panel.querySelectorAll('[data-panel-stat]')].map(s => [s.dataset.panelStat, text(s.querySelector('dd'))]),
      links: [...panel.querySelectorAll('a')].map(a => a.getAttribute('href')),
      few: !!panel.querySelector('[data-few-matches]'),
    },
    rows: [...document.querySelectorAll('[data-home-list-row]')].map(r => ({ text: r.innerText, compare: r.querySelector('[data-compare-button]')?.getAttribute('href') ?? null })),
    top: [...document.querySelectorAll('details[data-disclosure="top-list"]')].map(d => ({ open: d.open, rows: d.querySelectorAll('tbody tr').length })),
    these: document.querySelector('[data-compare-these]')?.textContent.trim() ?? null,
    actionsBelow: (() => { const a = document.querySelector('[data-home-actions]'), s = document.querySelector('[data-podium="stack"]'); return a && s ? box(a).y - s.getBoundingClientRect().bottom : null; })(),
    inStage: !!document.querySelector('[data-stage] [data-home-actions]'),
    // Writing that a piece of a marked line runs through.
    segments: document.querySelectorAll('[data-line-segment]').length,
    crossed: (() => {
      const words = [];
      const walker = document.createTreeWalker(document.querySelector('[data-stage]'), NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        // A block is opaque and painted over the lines, so the rank figure on it is never crossed, whatever the block's height.
        if (!n.textContent.trim() || n.parentElement.closest('.sr-only, [data-podium-line], [data-podium-height]')) continue;
        const range = document.createRange(); range.selectNodeContents(n);
        for (const r of range.getClientRects()) words.push({ text: n.textContent.trim(), r });
      }
      return [...document.querySelectorAll('[data-line-segment]')].flatMap(s => {
        const l = s.getBoundingClientRect();
        return words.filter(w => w.r.left < l.right - 0.5 && w.r.right > l.left + 0.5 && w.r.top < l.bottom && w.r.bottom > l.top).map(w => w.text);
      });
    })(),
    scrollsSideways: document.documentElement.scrollWidth > window.innerWidth,
    small: [...document.querySelectorAll('[data-stage-row] button, [data-stage-row] a, [data-home-actions] a, [data-home-actions] summary, [data-home-list-row] a')]
      .map(e => ({ e, r: e.getBoundingClientRect() })).filter(x => x.r.width > 0 && (x.r.height < 43.5 || x.r.width < 43.5))
      // The info and "few matches" buttons are drawn small; their tap area is made with margins or a pseudo-element.
      .filter(x => !x.e.closest('[data-few-matches]') && !x.e.hasAttribute('aria-expanded'))
      .map(x => (x.e.textContent || x.e.getAttribute('aria-label')).trim().slice(0, 30) + ' ' + Math.round(x.r.width) + 'x' + Math.round(x.r.height)),
  };
})()`);

// Beside the stage: every one of the five panels, not only the first, is no taller than the stage, and none opens a gap
// of 40 px or more between the category buttons and the tallest block.
async function fits(page, tag) {
  const worst = { panel: 0, stage: 0, gap: 0 };
  for (const rank of [1, 2, 3, 4, 5]) {
    await click(page, `[data-podium-block][data-rank="${rank}"]`);
    await page.settle(150);
    const fit = await page.eval(`(() => {
      const stage = document.querySelector('[data-stage]').getBoundingClientRect();
      const side = document.querySelector('.t5-side'), box = side.getBoundingClientRect(), css = getComputedStyle(side);
      const panel = document.querySelector('[data-home-panel]').getBoundingClientRect().height
        + ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].reduce((sum, k) => sum + parseFloat(css[k]), 0);
      const buttons = Math.max(...[...document.querySelectorAll('[data-category-key]')].map(b => b.getBoundingClientRect().bottom));
      const tallest = Math.min(...[...document.querySelectorAll('[data-podium-block]')].map(b => b.getBoundingClientRect().top));
      return { beside: Math.abs(box.top - stage.top) < 1 && box.left >= stage.right, panel, stage: stage.height, gap: tallest - buttons };
    })()`);
    check(fit.beside, `${tag} #${rank}: the panel is beside the stage`);
    check(fit.panel <= fit.stage + 0.5, `${tag} #${rank}: the panel is no taller than the stage`, `${Math.round(fit.panel)} against ${Math.round(fit.stage)}`);
    check(fit.gap >= 0 && fit.gap < 40, `${tag} #${rank}: under 40 px empty above the tallest block`, String(Math.round(fit.gap)));
    for (const k of Object.keys(worst)) worst[k] = Math.max(worst[k], Math.round(fit[k]));
  }
  await click(page, '[data-podium-block][data-rank="1"]');
  await page.settle(150);
  return worst;
}

// A competition's club in the panel: its score, Compare and every season figure. Beside the stage the figures are the
// "Why this score" values plus one line; elsewhere they also have the "Season figures" box.
async function clubPanel(page, tag, e, language, beside) {
  const p = (await read(page)).panel;
  const figure = key => formatStatValue(key, e.stats[key], t(`statsV31.clubs.${key}`, {}, language), (n, d) => formatFixed(language, n, d));
  check(p.name === e.name && p.score === formatOneDecimal(language, e.score) && p.links.some(h => h.includes(e.addressName)), `${tag}: chosen, the panel has the club's score and Compare`, JSON.stringify([p.name, p.score]));
  for (const key of cardStatKeys('club', e.stats)) if (key !== 'matchesPlayed') check(p.text.includes(figure(key)), `${tag}: ${key}`, figure(key));
  const [line, played] = await page.eval(`['[data-panel-club-line]', '[data-panel-played]'].map(s => document.querySelector(s)?.textContent ?? null)`);
  if (beside) {
    same(p.stats, [], `${tag}: no season figures box`);
    same(played, t('homeStage.matchesPlayed', { count: e.stats.matchesPlayed }, language), `${tag}: matches played, in one line`);
  } else {
    same(p.stats, cardStatKeys('club', e.stats).map(key => [key, figure(key)]), `${tag}: season figures`);
    same([line, played], [null, null], `${tag}: no extra line`);
  }
}

for (const language of ['en', 'es']) {
  const home = language === 'es' ? '/es/' : '/';
  const num = (n) => formatOneDecimal(language, n);
  for (const width of [320, 390, 768, 1024, 1280, 1440]) {
    const phone = width < 768;
    const beside = width >= 1024; // the panel stands next to the stage
    const page = await openPage(chrome.port, { width, mobile: phone, language: language === 'es' ? 'es-MX' : 'en-US' });
    await page.goto(site.url + home);
    await page.waitFor(`!!document.querySelector('[data-home-panel]')`, 'the panel');
    await page.settle(900);
    const where = `${language} ${width}`;
    same(await page.eval(`[...document.querySelectorAll('[data-category-key]')].map(b => b.dataset.categoryKey)`), STAGE_CATEGORIES, `${where}: the category buttons`);
    same(await page.eval(`document.querySelector('[data-stage]').dataset.category`), STAGE_CATEGORIES[0], `${where}: the first category is shown on load`);

    for (const id of STAGE_CATEGORIES) {
      await click(page, `[data-category-key="${id}"]`);
      await page.settle(900); // the blocks grow
      const category = CATEGORY_OF_TAB_ID[id];
      const all = scores.categories[category].overall;
      const five = all.slice(0, 5);
      const tag = `${where} ${id}`;
      let got = await read(page);

      same(got.blocks.map(b => b.rank), phone ? [1, 2, 3, 4, 5] : PODIUM_ORDER, `${tag}: order`);
      const onScreen = [...got.blocks].sort((a, b) => (phone ? a.box.y - b.box.y : a.box.x - b.box.x)).map(b => b.rank);
      same(onScreen, phone ? [1, 2, 3, 4, 5] : PODIUM_ORDER, `${tag}: order on the screen`);
      same(got.blocks.filter(b => b.pressed === 'true').map(b => b.rank), [1], `${tag}: rank 1 is chosen on load`);
      for (const block of got.blocks) {
        const e = five[block.rank - 1];
        const me = `${tag} #${block.rank}`;
        same(block.name, e.name, `${me}: name`);
        same(block.club, e.club === e.name ? null : e.club, `${me}: club`);
        check(block.words.includes(num(e.score)), `${me}: score`, block.words);
        check(!block.cut, `${me}: the name is not cut`);
        check(block.aria.includes(String(block.rank)) && block.aria.includes(e.name) && block.aria.includes(num(e.score)), `${me}: spoken label`, block.aria);
        if (phone) check(Math.abs(block.bar - barPercent(e.score)) < 0.6, `${me}: bar length`, `${block.bar} for ${barPercent(e.score)}`);
        else check(Math.abs(block.height.h - blockHeight(e.score)) < 1, `${me}: block height`, `${block.height.h} for ${blockHeight(e.score)}`);
      }
      if (!phone) {
        const floor = got.blocks[0].height.bottom;
        for (const line of got.lines) check(Math.abs(floor - blockHeight(line.value) - line.y) < 2, `${tag}: the ${line.value} line is where a block of ${line.value} ends`, `${floor - line.y} for ${blockHeight(line.value)}`);
        same(got.lines.map(l => l.value).sort(), [50, 90], `${tag}: the two marked lines`);
      }
      same(got.rows.length, phone ? 0 : 5, `${tag}: ${phone ? 'no separate list on a phone' : 'five rows in the list'}`);
      if (phone) check(got.inStage && got.actionsBelow >= 0 && got.actionsBelow < 24, `${tag}: the list's controls sit directly under the five rows`, String(got.actionsBelow));
      else {
        check(got.segments > 0, `${tag}: the marked lines are drawn`);
        same(got.crossed, [], `${tag}: no line crosses any writing`);
      }
      got.rows.forEach((row, i) => {
        const e = five[i];
        check(row.text.includes(e.name) && row.text.includes(num(e.score)), `${tag}: list row ${i + 1}`, row.text);
        check(row.compare?.includes(e.addressName), `${tag}: Compare on row ${i + 1}`, row.compare);
        for (const key of cardStatKeys(category, e.stats)) {
          const value = formatStatValue(key, e.stats[key], t(`statsV31.${id}.${key}`, {}, language), (n, d) => formatFixed(language, n, d));
          check(row.text.includes(value), `${tag}: ${key} on row ${i + 1}`, value);
        }
      });
      same(got.top, id === 'clubs' ? [] : [{ open: false, rows: Math.min(20, all.length) }], `${tag}: the closed top 20`);
      same(got.these, t('compare.these', { number: 4 }, language), `${tag}: Compare the top 4`);
      if (beside) await fits(page, tag);
      check(!got.scrollsSideways, `${tag}: the page does not scroll sideways`);
      if (phone) same(got.small, [], `${tag}: tap areas of 44 px`);

      for (const rank of phone ? [1, 2, 3, 4, 5] : [1, 3, 5]) {
        await click(page, `[data-podium-block][data-rank="${rank}"]`);
        await page.settle(150);
        got = await read(page);
        const e = five[rank - 1];
        const me = `${tag} panel #${rank}`;
        same(got.blocks.filter(b => b.pressed === 'true').map(b => b.rank), [rank], `${me}: chosen state`);
        same([got.panel.rank, got.panel.name, got.panel.score], [rank, e.name, num(e.score)], `${me}: name and score`);
        same(got.panel.underChosen, phone, `${me}: ${phone ? 'opens under the chosen entry' : 'sits beside the stage'}`);
        const max = e.ingredientMax;
        same(got.panel.bars, e.ingredients.map(i => num(i.score <= 50 ? i.score : 50 + ((i.score - 50) * 50) / (max - 50))), `${me}: why this score, 0 to 100`);
        // Beside the stage the totals are left to the list underneath (checked row by row above).
        same(got.panel.stats, beside ? [] : cardStatKeys(category, e.stats).map(key => [key, formatStatValue(key, e.stats[key], t(`statsV31.${id}.${key}`, {}, language), (n, d) => formatFixed(language, n, d))]), `${me}: season totals`);
        check(got.panel.text.includes(t(id === 'clubs' ? 'homeStage.perMatch' : 'whyPanel.per90', {}, language)), `${me}: the per-90 line`);
        same(got.panel.few, e.fewMatches === true, `${me}: the few-matches mark`);
        check(got.panel.links.some(h => h?.includes(`${e.addressName}/`)), `${me}: link to the page`, got.panel.links.join(' '));
        check(got.panel.links.some(h => h?.includes(e.addressName) && h.includes('?')), `${me}: Compare`, got.panel.links.join(' '));
        check(got.panel.text.includes(t('whyPanel.howLink', {}, language)), `${me}: how the score works`);
        if (e.championsLeague) check(!got.panel.text.includes(t('whyPanel.adjustment', {}, language)), `${me}: the Champions League adjustment is said once`);
        if (!phone) same(got.crossed, [], `${me}: no line crosses any writing`);
      }
    }
    check(page.consoleErrors.filter(x => !/Football Data|VITE_API|matches|standings|strength/i.test(x)).length === 0, `${where}: no console errors`, page.consoleErrors.join(' | ').slice(0, 300));
    await page.close();
  }
}

// The same stage on a competition's pages, for that competition's top five: player pages, a clubs page and the Champions
// League, in both languages. Same order, same fixed scale and lines, the panel of the chosen entry and the list.
// A clubs page has no list: its club table opens on the same five, so each club's figures are in its panel.
const LEAGUE_PAGES = [
  { path: { en: '/la-liga/strikers/', es: '/es/la-liga/delanteros/' }, league: 'la-liga', view: 'spain', id: 'strikers' },
  { path: { en: '/premier-league/clubs/', es: '/es/premier-league/clubes/' }, league: 'epl', view: 'england', id: 'clubs' },
  { path: { en: '/champions-league/clubs/', es: '/es/champions-league/clubes/' }, league: 'ucl', view: 'champions-league', id: 'clubs' },
  { path: { en: '/serie-a/', es: '/es/serie-a/' }, league: 'serie-a', view: 'italy', id: 'strikers' },
];
for (const c of LEAGUE_PAGES) for (const language of ['en', 'es']) for (const width of [320, 390, 768, 1280]) {
  const phone = width < 768;
  const num = n => formatOneDecimal(language, n);
  const page = await openPage(chrome.port, { width, mobile: phone, language: language === 'es' ? 'es-MX' : 'en-US' });
  await page.goto(site.url + c.path[language]);
  await page.waitFor(`!!document.querySelector('[data-home-panel]')`, 'the panel');
  await page.settle(900);
  const tag = `${c.path[language]} ${width}`;
  const all = scores.categories[CATEGORY_OF_TAB_ID[c.id]][c.view];
  const five = [...all].sort((a, b) => a.rank - b.rank).slice(0, 5);
  const got = await read(page);
  same(await page.eval(`[...document.querySelectorAll('h1')].map(h => h.textContent.trim())`), [t(`leaguePage.title.${c.league}`, {}, language)], `${tag}: one h1, the competition's`);
  check(await page.eval(`(() => { const levels = [...document.querySelectorAll('#root h1, #root h2, #root h3, #root h4')].map(h => +h.tagName[1]); return levels.every((n, i) => i === 0 || n <= levels[i - 1] + 1); })()`), `${tag}: no heading level is skipped`);
  same(got.blocks.map(b => b.rank), phone ? [1, 2, 3, 4, 5] : PODIUM_ORDER, `${tag}: order`);
  for (const block of got.blocks) {
    const e = five[block.rank - 1];
    const me = `${tag} #${block.rank}`;
    same(block.name, e.name, `${me}: name`);
    check(block.words.includes(num(e.score)) && !block.cut, `${me}: score, and the name is not cut`, block.words);
    if (phone) check(Math.abs(block.bar - barPercent(e.score)) < 0.6, `${me}: bar length`, `${block.bar} for ${barPercent(e.score)}`);
    else check(Math.abs(block.height.h - blockHeight(e.score)) < 1, `${me}: block height`, `${block.height.h} for ${blockHeight(e.score)}`);
  }
  if (!phone) {
    const floor = got.blocks[0].height.bottom;
    for (const line of got.lines) check(Math.abs(floor - blockHeight(line.value) - line.y) < 2, `${tag}: the ${line.value} line is where a block of ${line.value} ends`);
    same(got.lines.map(l => l.value).sort(), [50, 90], `${tag}: the two marked lines`);
    same(got.crossed, [], `${tag}: no line crosses any writing`);
  }
  same([got.panel.rank, got.panel.name, got.panel.score], [1, five[0].name, num(five[0].score)], `${tag}: the panel is rank 1's`);
  same(got.panel.few, five[0].fewMatches === true, `${tag}: the few-matches mark`);
  same(got.rows.length, phone || c.id === 'clubs' ? 0 : 5, `${tag}: rows in the list`);
  got.rows.forEach((row, i) => {
    check(row.text.includes(five[i].name) && row.text.includes(num(five[i].score)), `${tag}: list row ${i + 1}`, row.text);
    check(row.compare?.includes(five[i].addressName), `${tag}: Compare on row ${i + 1}`, row.compare);
  });
  same(got.top, c.id === 'clubs' ? [] : [{ open: false, rows: Math.min(20, all.length) }], `${tag}: the closed top 20`);
  if (c.id === 'clubs') {
    check(await page.eval(`!!document.querySelector('[data-club-table] [data-compare-these]') && !document.querySelector('[data-stage] [data-home-actions]')`), `${tag}: "Compare the top 4" is with the club table`);
    for (const e of five) {
      await page.eval(`document.querySelector('[data-podium-block][data-rank="${e.rank}"]').click()`);
      await page.settle(150);
      await clubPanel(page, `${tag} #${e.rank}`, e, language, width >= 1024);
    }
  }
  check(!got.scrollsSideways, `${tag}: the page does not scroll sideways`);
  if (phone) same(got.small, [], `${tag}: tap areas of 44 px`);
  const marked = c.league === 'ucl' && all.some(e => e.fewMatches);
  if (c.league !== 'ucl') check(await page.eval(`!document.querySelector('[data-few-line]')`), `${tag}: no Champions League line`);
  else if (marked) same(await page.eval(`document.querySelector('[data-few-line]')?.textContent`), t('leaguePage.fewMatches', {}, language), `${tag}: the few-matches line`);
  // No live server runs for this test, so requests to it fail; anything else is an error.
  const errors = page.consoleErrors.filter(x => !/Football Data|VITE_API|ERR_CONNECTION_REFUSED|matches|matchdays|standings|strength/i.test(x));
  check(errors.length === 0, `${tag}: no console errors`, errors.join(' | ').slice(0, 300));
  await page.close();
}

// The six clubs pages beside the stage, in both languages: the home page's two rules.
const CLUB_PAGES = [['la-liga', 'spain'], ['premier-league', 'england'], ['serie-a', 'italy'], ['bundesliga', 'germany'], ['ligue-1', 'france'], ['champions-league', 'champions-league']];
for (const [slug, view] of CLUB_PAGES) for (const language of ['en', 'es']) for (const width of [1024, 1280, 1440]) {
  const path = language === 'es' ? `/es/${slug}/clubes/` : `/${slug}/clubs/`;
  const page = await openPage(chrome.port, { width, language: language === 'es' ? 'es-MX' : 'en-US' });
  await page.goto(site.url + path);
  await page.waitFor(`!!document.querySelector('[data-home-panel]')`, 'the panel');
  await page.settle(900);
  const worst = await fits(page, `${path} ${width}`);
  console.log(`${path} ${width}: panel ${worst.panel}, stage ${worst.stage}, above the tallest block ${worst.gap}`);
  for (const e of [...scores.categories.club[view]].sort((a, b) => a.rank - b.rank).slice(0, 5)) {
    await click(page, `[data-podium-block][data-rank="${e.rank}"]`);
    await page.settle(150);
    await clubPanel(page, `${path} ${width} #${e.rank}`, e, language, true);
  }
  await page.close();
}

// Keyboard: Tab reaches the blocks, the arrows move between them, Enter chooses, the focus is drawn.
for (const width of [390, 1280]) {
  const page = await openPage(chrome.port, { width });
  await page.goto(site.url + '/');
  await page.waitFor(`!!document.querySelector('[data-home-panel]')`);
  await page.eval(`document.querySelector('[data-category-key="clubs"]').focus()`);
  await page.key('Tab', 'Tab', { vk: 9 });
  const focused = () => page.eval(`Number(document.activeElement?.dataset.rank ?? 0)`);
  const first = await focused();
  same(first, width < 768 ? 1 : PODIUM_ORDER[0], `keyboard ${width}: Tab reaches the first block`);
  check(await page.eval(`getComputedStyle(document.activeElement).outlineStyle !== 'none'`), `keyboard ${width}: the focus is visible`);
  await page.key('ArrowRight', 'ArrowRight', { vk: 39 });
  const next = await focused();
  same(next, width < 768 ? 2 : PODIUM_ORDER[1], `keyboard ${width}: the arrow moves to the next block`);
  await page.key('Enter', 'Enter', { vk: 13, text: '\r' });
  await page.settle(300);
  same(await page.eval(`Number(document.querySelector('[data-home-panel]').dataset.rank)`), next, `keyboard ${width}: Enter chooses`);
  same(await focused(), next, `keyboard ${width}: the focus stays`);
  await page.close();
}

// Reduced motion: no growing.
for (const reduced of [true, false]) {
  for (const [width, selector] of [[1280, '.t5-plinth-block'], [390, '.t5-stack-bar']]) {
    const page = await openPage(chrome.port, { width });
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }] });
    await page.goto(site.url + '/');
    await page.waitFor(`!!document.querySelector(${JSON.stringify(selector)})`);
    const seconds = await page.eval(`Math.max(...getComputedStyle(document.querySelector(${JSON.stringify(selector)})).transitionDuration.split(',').map(parseFloat))`);
    check(reduced ? seconds <= 0.001 : seconds > 0.2, `reduced motion ${reduced ? 'asked' : 'not asked'} ${width}`, String(seconds));
    await page.close();
  }
}

// No data: the room is held and it says so.
for (const width of [390, 1280]) {
  const page = await openPage(chrome.port, { width, mobile: width < 768 });
  await page.send('Network.setBlockedURLs', { urls: ['*data/scores.json*'] });
  await page.goto(site.url + '/');
  await page.waitFor(`document.querySelector('[data-stage]')?.innerText.includes(${JSON.stringify(t('common.noCurrentData', {}, 'en'))})`, 'the no-data state', 150000);
  const h = await page.eval(`[document.querySelector('.t5-stage-empty').getBoundingClientRect().height, document.querySelector('.t5-list-room')?.getBoundingClientRect().height ?? 0]`);
  // A phone has no list of its own: the stage holds the room of the five rows, the open panel and the controls.
  check(width < 768 ? h[0] >= 1440 && h[1] === 0 : h[0] >= 420 && h[1] >= 440, `no data ${width}: the room is held`, h.join(' '));
  same(await page.eval(`document.querySelectorAll('[data-podium-block]').length`), 0, `no data ${width}: no blocks`);
  await page.close();
}

chrome.close();
site.close?.();
console.log(`\n${checks} checks, ${failures} failed.`);
process.exit(failures ? 1 : 0);
