// The movers block of a competition's page (src/app/data/movers.mjs): one baseline for everyone, the ranking just
// before the latest round, rebuilt on today's data.
//   node tests/movers-test.mjs              the rules, with made-up histories and matches
// With a built site and its data in dist/, it also checks the real derived blocks and the plain pages:
// every listed player or club played in the window, and no two "before" ranks in a block are the same.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MOVERS_CATEGORIES, MOVERS_FILE, MOVERS_PER_SIDE, MOVERS_TOP, ROUND_DAYS, deriveMovers, moversNote, moversOf, roundWindow, scoreOn } from '../src/app/data/movers.mjs';
import { t as appText } from '../src/app/text/text.mjs';

let failures = 0;
const check = (label, ok, detail = '') => { console.log(`${ok ? 'pass' : 'FAIL'}  ${label}${ok || !detail ? '' : `  — ${detail}`}`); if (!ok) failures++; };
const names = rows => (rows ?? []).map(m => m.name).join();
const all = found => [...(found?.rises ?? []), ...(found?.falls ?? [])];
const unique = found => new Set(all(found).map(m => m.before)).size === all(found).length;

// ── The window and the baseline ────────────────────────────────────────────
{
  const k = day => `${day}T19:00:00Z`;
  const w = roundWindow(['2026-12-12', '2026-12-19', '2026-12-20', '2026-12-21'].map(k));
  check('the window is the newest match day and the days before it that belong to the round', w.from === '2026-12-19' && w.to === '2026-12-21', JSON.stringify(w));
  check(`a match ${ROUND_DAYS} days before the newest is in it, ${ROUND_DAYS + 1} days is not`, roundWindow([k('2026-12-17'), k('2026-12-21')]).from === '2026-12-17' && roundWindow([k('2026-12-16'), k('2026-12-21')]).from === '2026-12-21');
  check('no match, no window', roundWindow([]) === null);
  const history = [['2026-12-01', 50], ['2026-12-19', 60], ['2026-12-25', null]];
  check('a score holds from its day until the next point', scoreOn(history, '2026-12-18') === 50 && scoreOn(history, '2026-12-19') === 60 && scoreOn(history, '2026-12-26') === null && scoreOn(history, '2026-11-01') === null);
}

// ── Who is listed ──────────────────────────────────────────────────────────
const entry = (name, rank) => ({ name, addressName: name, club: 'Club', rank });
// p1..p30 scored 99, 98, ... on the baseline day, so p7 was number 7.
const before = () => new Map(Array.from({ length: 30 }, (_, i) => [`p${i + 1}`, 100 - (i + 1)]));
const list = order => order.map((n, i) => entry(`p${n}`, i + 1));
const same = Array.from({ length: MOVERS_TOP }, (_, i) => i + 1);
const swapped = (a, b) => same.map(n => (n === a ? b : n === b ? a : n));
{
  const found = moversOf(list(swapped(2, 7)), before(), () => true);
  check('a rise and a fall, each with the rank on the baseline day', names(found?.rises) === 'p7' && names(found?.falls) === 'p2' && found.rises[0].before === 7 && found.rises[0].rank === 2 && found.falls[0].before === 2);
  check('nobody moved: no block', moversOf(list(same), before(), () => true) === null);
  check('did not play in the window: not listed, whoever else moved them', moversOf(list(swapped(2, 7)), before(), () => false) === null && names(moversOf(list(swapped(2, 7)), before(), e => e.addressName === 'p7')?.rises) === 'p7');
  const b = before(); b.delete('p7');
  check('not ranked on the baseline day: no rank to move from', !names(moversOf(list(swapped(2, 7)), b, () => true)?.rises).includes('p7'));
  check('from below the top 20 into it: a rise from that rank', moversOf(list([...same.slice(0, -1), 25]), before(), () => true)?.rises[0]?.before === 25);
  check(`only the current top ${MOVERS_TOP} are looked at`, moversOf([...list(same), entry('p25', MOVERS_TOP + 1)], before(), () => true) === null);
  const many = moversOf(list([9, 8, 7, 6, 5, 4, 3, 2, 1, ...same.slice(9)]), before(), () => true);
  check(`at most ${MOVERS_PER_SIDE} a side, the biggest first`, names(many.rises) === 'p9,p8,p7' && many.falls.length === MOVERS_PER_SIDE, names(many.rises));
  check('the "before" ranks of a block never repeat', unique(many));
}

// ── Ties on the baseline day: a rank nobody can know is never stated ───────
{
  const tied = before(); tied.set('p7', tied.get('p6'));
  const found = moversOf(list(swapped(2, 7)), tied, () => true);
  check('someone tied on the baseline day is not given a "before" rank', !all(found).some(m => m.name === 'p7'));
  check('and the side they could have belonged to is left out, not shown without them', (found?.rises.length ?? 0) === 0 && names(found?.falls) === 'p2', JSON.stringify(found));
  const b = before(); b.set('p19', b.get('p20'));
  const order = swapped(2, 12).map(n => (n === 3 ? 13 : n === 13 ? 3 : n === 4 ? 14 : n === 14 ? 4 : n));
  const big = moversOf(list(order), b, () => true);
  check('a tie too small to matter does not hide a full side', big?.rises.length === MOVERS_PER_SIDE && big.falls.length === MOVERS_PER_SIDE && unique(big), JSON.stringify(big));
}

// ── From the files ─────────────────────────────────────────────────────────
const note = (language, round) => moversNote(language, round, (key, values) => appText(key, values, language));
{
  const match = (day, extra = {}) => ({ kickoff: `${day}T19:00:00Z`, views: ['overall', 'spain'], ...extra });
  const site = ({ changes = {}, minutes = 90 } = {}) => ({
    scores: { generatedAt: 'now', categories: {
      club: { spain: [entry('b', 1), entry('a', 2)] },
      striker: { spain: [{ ...entry('y', 1), change: changes.y }, entry('x', 2)] },
      creator: { spain: [entry('y', 1), entry('x', 2)] },
    } },
    clubsIndex: { clubs: [{ addressName: 'a' }, { addressName: 'b' }] },
    playersIndex: { players: [{ addressName: 'x' }, { addressName: 'y' }] },
    readClub: n => ({ views: { spain: { history: [['2026-12-01', n === 'a' ? 70 : 60], ['2026-12-20', n === 'a' ? 70 : 80]] } } }),
    readPlayer: n => ({ views: { spain: { striker: { history: [['2026-12-01', n === 'x' ? 70 : 60], ['2026-12-20', n === 'x' ? 70 : 80]] } } } }),
    readClubMatches: () => ({ matches: [match('2026-12-12'), match('2026-12-19'), match('2026-12-21')] }),
    readPlayerMatches: n => ({ matches: n === 'y' ? [match('2026-12-19', { minutes }), match('2026-12-12', { minutes: 90 })] : [match('2026-12-12', { minutes: 90 })] }),
  });
  const found = deriveMovers(site());
  const spain = found.views.spain;
  check('the baseline is the day before the round, the same for clubs and players', spain.from === '2026-12-19' && spain.to === '2026-12-21' && spain.categories.club.rises[0].before === 2 && spain.categories.striker.rises[0].before === 2);
  check('a player who played only the first match of the round is listed; one who did not play is not', names(spain.categories.striker.rises) === 'y' && spain.categories.striker.falls.length === 0);
  check('on the bench for the whole match (0 minutes) is not playing', deriveMovers(site({ minutes: 0 })).views.spain.categories.striker === undefined);
  check('a history that disagrees with the scores file for the round\'s first kick-off: no block', deriveMovers(site({ changes: { y: { matchKickoff: '2026-12-19T19:00:00Z', scoreBefore: 65 } } })).views.spain.categories.striker === undefined);
  check('no creators block: their histories are not all published', !MOVERS_CATEGORIES.includes('creator') && spain.categories.creator === undefined);
  check('the file says which scores it was made from', found.generatedAt === 'now');
}

// ── The note: one line, with the real dates ────────────────────────────────
{
  const en = note('en', { from: '2026-12-19', to: '2026-12-21' });
  check('English: one month is written once', en === 'Biggest moves in the top 20 after the latest round (matches Dec 19 to 21). Only those who played are shown.', en);
  const es = note('es', { from: '2026-12-30', to: '2027-01-02' });
  check('Spanish: two months are both written', /del 30 dic\.? al 2 ene/.test(es), es);
  const one = note('en', { from: '2026-12-09', to: '2026-12-09' });
  check('one match day: one date', one.includes('(matches of Dec 9)'), one);
}

// ── The built site: the derived blocks and the plain pages ─────────────────
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
if (existsSync(`${dist}data/scores.json`)) {
  const { buildPages } = await import('../src/app/data/staticPages.mjs');
  const { readSiteData } = await import('../scripts/read-site-data.mjs');
  const data = readSiteData(`${dist}data/`);
  const derived = deriveMovers(data);
  let blocks = 0;
  const wrong = [];
  for (const [view, round] of Object.entries(derived.views)) {
    for (const [category, found] of Object.entries(round.categories)) {
      blocks++;
      if (!unique(found)) wrong.push(`${view} ${category}: a "before" rank repeats`);
      for (const m of all(found)) {
        const log = category === 'club' ? data.readClubMatches(m.addressName) : data.readPlayerMatches(m.addressName);
        if (!log.matches.some(x => x.views.includes(view) && x.kickoff.slice(0, 10) >= round.from && (category === 'club' || x.minutes > 0))) wrong.push(`${view} ${category}: ${m.name} did not play`);
      }
    }
  }
  check(`today's data: in ${blocks} blocks everyone listed played in the window and no "before" rank repeats`, blocks > 0 && wrong.length === 0, wrong.join('; '));
  if (existsSync(dist + MOVERS_FILE)) check('the file the app reads is the same derivation', readFileSync(dist + MOVERS_FILE, 'utf8') === JSON.stringify(derived));
  const pages = buildPages(data);
  const block = (path, heading) => new RegExp(`<section><h2>${heading}</h2><p>[^<]*</p>(?:<h3>[^<]*</h3><ul>.*?</ul>)+</section>`).exec(pages.find(p => p.path === path).main)?.[0] ?? null;
  for (const [path, heading, language] of [['/la-liga/strikers/', 'Movers', 'en'], ['/es/la-liga/delanteros/', 'Cambios de puesto', 'es']]) {
    const found = derived.views.spain.categories.striker;
    const html = block(path, heading);
    if (!found) check(`${path}: nothing to show, so no block`, html === null);
    else check(`${path}: the plain page lists the same moves, under the same line`, html !== null && html.includes(note(language, derived.views.spain)) && (html.match(/<li>/g) ?? []).length === all(found).length, String(html));
  }
  check('a creators page has no movers block', block('/la-liga/creators/', 'Movers') === null);
} else console.log('skip  the built site (no data in dist/)');

console.log(failures === 0 ? '\nThe movers rule is right.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
