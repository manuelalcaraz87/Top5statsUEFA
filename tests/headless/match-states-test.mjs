// Every state a match can be in, drawn in the match card, the phone live strip and the match panel, in both languages at
// 390 and 1280 px. It checks the label, the score, that the card (and the strip) is the same height in every state, that
// no text is cut off, and that clubs spelled the provider's way show the site's own names. Needs Chrome, and a site built
// for the stand-in server:
//   VITE_API_PROXY_URL=http://127.0.0.1:4599 pnpm build   then   node scripts/make-pages.mjs
//   node tests/headless/match-states-test.mjs [--dist <folder>] [--shots <folder>]
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launch, openPage } from './cdp.mjs';
import { serveSite } from './layout-shift-lib.mjs';
import { PROVIDER_CLUBS, STATES, startStandIn } from './stand-in-server.mjs';
import { t } from '../../src/app/text/text.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : fallback; };
const dist = opt('dist', fileURLToPath(new URL('../../dist/', import.meta.url))).replace(/([^/\\])$/, '$1/');
const shots = opt('shots', null);
if (shots) mkdirSync(shots, { recursive: true });

/** The words before the first placeholder of a text, e.g. "Awaiting score" from "Awaiting score · {time}". */
const fixedPart = (key, language) => t(key, { time: '\u0000', minute: '\u0000', date: '\u0000' }, language).split('\u0000')[0].trim();

// What each state must say and show. `label(language)`: texts the status line must contain.
const EXPECTED = {
  live: { score: [2, 1], label: l => [t('live.liveAt', { minute: t('live.minute', { minute: 38 }, l) }, l)] },
  halfTime: { score: [1, 1], label: l => [t('live.halfTime', {}, l)] },
  extraTime: { score: [2, 2], label: l => [t('live.extraTimeAt', { minute: t('live.minute', { minute: 104 }, l) }, l)] },
  penalties: { score: [1, 1], label: l => [t('live.penaltiesAt', { home: 4, away: 3 }, l)] },
  fullTime: { score: [1, 1], label: l => [t('matchCard.fullTimePenalties', { home: 6, away: 5 }, l)] },
  fullTimePlain: { score: [3, 0], label: l => [t('matchCard.fullTime', {}, l)] },
  notStarted: { score: null, label: () => [/\d{1,2}[:.]\d{2}/] },
  timeToBeConfirmed: { score: null, label: l => [t('matchCard.timeToBeConfirmed', {}, l)] },
  postponed: { score: null, label: l => [t('matchCard.postponed', {}, l)] },
  suspended: { score: null, label: l => [t('matchCard.suspended', {}, l)] },
  cancelled: { score: null, label: l => [t('matchCard.cancelled', {}, l)] },
  awaitingScore: { score: null, label: l => [fixedPart('matchCard.awaitingScore', l)] },
};

// Runs in the page: the texts inside `root` that are cut off or stick out of it.
const CUT = `(root => {
  const out = [], box = root.getBoundingClientRect();
  for (const e of [root, ...root.querySelectorAll('*')]) {
    if (e.closest('.sr-only')) continue;
    const s = getComputedStyle(e);
    if (s.textOverflow === 'ellipsis') out.push('ellipsis: ' + e.textContent.trim().slice(0, 30));
    const hidesX = s.overflowX !== 'visible', hidesY = s.overflowY === 'hidden' || s.overflowY === 'clip';
    if ((hidesX && e.scrollWidth > e.clientWidth + 1) || (hidesY && e.scrollHeight > e.clientHeight + 1)) out.push('overflows: ' + e.tagName + ' ' + e.textContent.trim().slice(0, 30));
  }
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    if (!n.textContent.trim() || n.parentElement.closest('.sr-only')) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    for (const r of range.getClientRects()) {
      const scrollsDown = /auto|scroll/.test(getComputedStyle(root).overflowY);
      if (r.width > 1 && (r.right > box.right + 1 || r.left < box.left - 1 || (!scrollsDown && (r.bottom > box.bottom + 1 || r.top < box.top - 1)))) out.push('outside: ' + n.textContent.trim().slice(0, 30));
    }
  }
  return out;
})`;

let failures = 0, checks = 0;
const report = (ok, label, detail = '') => { checks++; if (!ok) { failures++; console.log(`FAIL  ${label}${detail ? ': ' + detail : ''}`); } };
const has = (text, wanted) => wanted.every(w => (w instanceof RegExp ? w.test(text) : text.includes(w)));

const site = await serveSite(dist);
const chrome = await launch(9884);
const table = {}; // state -> list of "lang width" that passed
const heights = {}; // "lang width card|strip" -> { state: px }
const [home, away] = [PROVIDER_CLUBS[0][2], PROVIDER_CLUBS[1][2]];

async function open(state, language, width) {
  const page = await openPage(chrome.port, { width, mobile: width < 700, language: language === 'es' ? 'es-ES' : 'en-US' });
  await page.goto(site.url + (language === 'es' ? '/es/' : '/'));
  await page.waitFor(`document.querySelectorAll('[data-match-card]').length > 0`, `a match card (${state} ${language} ${width})`);
  await page.eval('document.fonts.ready.then(() => true)');
  await page.settle(500);
  return page;
}

for (const state of Object.keys(STATES)) {
  const wanted = EXPECTED[state];
  if (!wanted) throw new Error('no expectation for state ' + state);
  const standIn = await startStandIn({ dataDir: dist + 'data/', delayMs: 50, scenario: 'state:' + state, port: 4599 });
  table[state] = [];
  for (const language of ['en', 'es']) for (const width of [390, 1280]) {
    const at = `${state} ${language} ${width}`;
    const before = failures;
    const page = await open(state, language, width);
    const label = wanted.label(language);

    const card = await page.eval(`(() => { const c = document.querySelector('[data-match-card]'); const rows = [...c.children[1].children];
      return { status: c.children[0].innerText.replace(/\\s+/g, ' ').trim(), names: rows.map(r => r.children[0].textContent), scores: rows.map(r => r.children[1].textContent), height: Math.round(c.getBoundingClientRect().height), cut: ${CUT}(c) }; })()`);
    report(has(card.status, label), `${at} card label`, card.status);
    report(card.scores.join(',') === (wanted.score ?? ['-', '-']).join(','), `${at} card score`, card.scores.join(','));
    report(card.names.join('|') === `${home}|${away}`, `${at} card names`, card.names.join('|'));
    report(card.cut.length === 0, `${at} card text cut`, card.cut.join('; '));
    (heights[`${language} ${width} card`] ??= {})[state] = card.height;

    const strip = await page.eval(`(() => { const s = document.querySelector('[data-live-strip]'); if (!s) return null; const rows = [...s.children].slice(1);
      return { status: s.children[0].children[0].innerText.replace(/\\s+/g, ' ').trim(), names: rows.map(r => r.children[0]?.textContent), scores: rows.map(r => r.children[1]?.textContent ?? null), height: Math.round(s.getBoundingClientRect().height), cut: ${CUT}(s) }; })()`);
    if (width < 700) {
      report(strip !== null, `${at} strip is shown`);
      if (strip) {
        report(has(strip.status, label), `${at} strip label`, strip.status);
        report(strip.scores.join(',') === (wanted.score ?? [null, null]).join(','), `${at} strip score`, strip.scores.join(','));
        report(strip.names.join('|') === `${home}|${away}`, `${at} strip names`, strip.names.join('|'));
        report(strip.cut.length === 0, `${at} strip text cut`, strip.cut.join('; '));
        (heights[`${language} ${width} strip`] ??= {})[state] = strip.height;
      }
    } else report(strip === null, `${at} no strip on a wide screen`);
    if (shots) await page.screenshot(`${shots}/${state}-${language}-${width}.png`);

    await page.eval(`document.querySelector('[data-match-card]').click()`);
    await page.waitFor(`Boolean(document.querySelector('[role=dialog]'))`, `the match panel (${at})`);
    await page.settle(500);
    const panel = await page.eval(`(() => { const d = document.querySelector('[role=dialog]'); const head = d.querySelector('[data-slot=dialog-title]').parentElement;
      return { text: head.innerText.replace(/\\s+/g, ' '), score: head.querySelector('p.text-2xl')?.textContent ?? null, wide: d.scrollWidth - d.clientWidth, cut: ${CUT}(d) }; })()`);
    report(has(panel.text, label), `${at} panel label`, panel.text.slice(0, 160));
    report(panel.score === (wanted.score ? wanted.score.join('–') : null), `${at} panel score`, String(panel.score));
    report(panel.text.includes(home) && panel.text.includes(away), `${at} panel names`, panel.text.slice(0, 160));
    report(panel.wide <= 0 && panel.cut.length === 0, `${at} panel text cut`, panel.cut.join('; ') || `${panel.wide} px too wide`);
    if (shots) await page.screenshot(`${shots}/${state}-${language}-${width}-panel.png`);
    await page.close();
    if (failures === before) table[state].push(`${language} ${width}`);
  }
  standIn.close();
}

for (const [where, byState] of Object.entries(heights)) {
  const values = [...new Set(Object.values(byState))];
  report(values.length === 1, `${where}: the same height in every state`, JSON.stringify(byState));
  if (values.length === 1) console.log(`      ${where}: ${values[0]} px in every state`);
}

// The provider's spellings: every card shows the site's own name.
const standIn = await startStandIn({ dataDir: dist + 'data/', delayMs: 50, scenario: 'state:names', port: 4599 });
for (const language of ['en', 'es']) for (const width of [390, 1280]) {
  const page = await open('names', language, width);
  const shown = await page.eval(`[...document.querySelectorAll('[data-match-card]')].flatMap(c => [...c.children[1].children].map(r => r.children[0].textContent))`);
  const cut = await page.eval(`[...document.querySelectorAll('[data-match-card]')].flatMap(c => ${CUT}(c))`);
  report(shown.join('|') === PROVIDER_CLUBS.map(c => c[2]).join('|'), `names ${language} ${width}: the site's own club names`, shown.join('|'));
  report(cut.length === 0, `names ${language} ${width}: no name cut`, cut.join('; '));
  await page.close();
}
standIn.close();
chrome.close(); site.close();

console.log('\nstate                 passed in');
for (const [state, passed] of Object.entries(table)) console.log(`${state.padEnd(22)}${passed.join(', ') || '-'}`);
console.log(`\n${checks} checks, ${failures} failed.`);
process.exit(failures ? 1 : 0);
