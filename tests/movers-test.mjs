// The movers block of a competition's page: "corrections are not moves" (src/app/data/leagueExtras.mjs).
//   node tests/movers-test.mjs              the rule, with made-up rows
// With a built site and its data in dist/, it also checks the plain pages written at build time:
// the block is there when something qualifies, and there is no box at all when nothing does.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MOVERS_PER_SIDE, MOVERS_TOP, ROUND_DAYS, moversFromFile, moversOf, newestKickoff } from '../src/app/data/leagueExtras.mjs';

let failures = 0;
const check = (label, ok, detail = '') => { console.log(`${ok ? 'pass' : 'FAIL'}  ${label}${ok || !detail ? '' : `  — ${detail}`}`); if (!ok) failures++; };

const NEWEST = '2026-12-30T20:00:00Z';
const daysBefore = n => new Date(Date.parse(NEWEST) - n * 86400000).toISOString();
const row = (name, rank, rankBefore, { played = true, days = 0 } = {}) =>
  ({ name, rank, change: { rankBefore, played, matchKickoff: daysBefore(days) } });
const run = (list, players = true) => moversOf(list, { players, newest: Date.parse(NEWEST) });
const names = rows => (rows ?? []).map(m => m.entry.name).join();

// ── The four cases ─────────────────────────────────────────────────────────
{
  const found = run([row('Riser', 2, 7), row('Faller', 9, 4)]);
  check('played and moved: a rise and a fall are shown, with the rank before and the places', names(found?.rises) === 'Riser' && names(found?.falls) === 'Faller' && found.rises[0].before === 7 && found.rises[0].places === 5 && found.falls[0].places === -5);
  check('moved without playing (did not play in the latest match): not shown', run([row('Benched', 3, 8, { played: false })]) === null);
  check('moved without playing (no match since the latest round, so others or a correction moved them): not shown', run([row('Idle', 3, 8, { days: ROUND_DAYS + 1 })]) === null);
  check('a match exactly at the edge of the latest round still counts', names(run([row('Edge', 3, 8, { days: ROUND_DAYS })])?.rises) === 'Edge');
  check('played and did not move: not shown', run([row('Steady', 4, 4)]) === null);
  check('new to the top 20 with no rank before: not a move, not shown', run([row('New', 12, null)]) === null && run([row('New', 12, undefined)]) === null);
  check('into the top 20 from a rank below it, after playing: a rise from that rank', names(run([row('Climber', 18, 31)])?.rises) === 'Climber');
  check('a row with no change block at all: not shown', run([{ name: 'Old data', rank: 1 }]) === null);
  check('a club is not asked whether it "played": its latest match is its own', names(run([{ name: 'Club', rank: 1, change: { rankBefore: 3, matchKickoff: NEWEST } }], false)?.rises) === 'Club');
}

// ── Limits ─────────────────────────────────────────────────────────────────
{
  const list = Array.from({ length: MOVERS_TOP + 5 }, (_, i) => row(`p${i + 1}`, i + 1, i + 1));
  list[MOVERS_TOP] = row('Outside', MOVERS_TOP + 1, 40);
  check(`only the current top ${MOVERS_TOP} are looked at`, run(list) === null);
  const many = [row('a', 1, 3), row('b', 2, 9), row('c', 3, 5), row('d', 4, 20), row('e', 5, 6)];
  check(`at most ${MOVERS_PER_SIDE} rises, the biggest first`, names(run(many)?.rises) === 'd,b,a' || names(run(many)?.rises) === 'd,b,c', names(run(many)?.rises));
}

// ── From the scores file ───────────────────────────────────────────────────
{
  const scores = { categories: { striker: { spain: [row('Old round', 1, 4, { days: 7 })] }, club: { spain: [row('Club', 1, 1)] } } };
  check('the latest round is the competition\'s (from its clubs), not the newest match among the listed players', moversFromFile(scores, 'striker', 'spain') === null);
  check('the date the block states is that newest match', moversFromFile({ categories: { striker: { spain: [row('R', 1, 2)] } } }, 'striker', 'spain')?.through === new Date(NEWEST).toISOString());
  check('no list, no block', moversFromFile({ categories: {} }, 'striker', 'spain') === null && newestKickoff([]) === null);
}

// ── The plain pages ────────────────────────────────────────────────────────
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
if (existsSync(`${dist}data/scores.json`)) {
  const { buildPages } = await import('../src/app/data/staticPages.mjs');
  const { readSiteData } = await import('../scripts/read-site-data.mjs');
  const data = readSiteData(`${dist}data/`);
  const lastKickoff = Math.max(...Object.values(data.scores.categories).flatMap(views => (views.spain ?? []).map(e => Date.parse(e.change?.matchKickoff ?? '') || 0)));
  // The real La Liga strikers, with made-up changes.
  const withChanges = change => {
    const scores = structuredClone(data.scores);
    for (const e of scores.categories.striker.spain) e.change = change(e);
    return buildPages({ ...data, scores });
  };
  const moversOfPage = (pages, path) => /<section><h2>[^<]*<\/h2><p>[^<]*<\/p>(?:<h3>[^<]*<\/h3><ul>.*?<\/ul>)+<\/section>/.exec(pages.find(p => p.path === path).main)?.[0] ?? null;
  const still = withChanges(e => ({ rankBefore: e.rank, played: true, matchKickoff: new Date(lastKickoff).toISOString() }));
  const moved = withChanges(e => ({ rankBefore: e.rank === 1 ? 6 : e.rank, played: true, matchKickoff: new Date(lastKickoff).toISOString() }));
  const first = data.scores.categories.striker.spain.find(e => e.rank === 1);
  for (const [path, heading] of [['/la-liga/strikers/', 'movers'], ['/es/la-liga/delanteros/', 'movimientos']]) {
    check(`${path}: nobody moved, so there is no ${heading} block at all`, moversOfPage(still, path) === null);
    const block = moversOfPage(moved, path);
    check(`${path}: one mover, so the block names that player only`, block !== null && block.includes(first.name) && (block.match(/<li>/g) ?? []).length === 1, String(block));
  }
} else console.log('skip  the plain pages (no built data in dist/)');

console.log(failures === 0 ? '\nThe movers rule is right.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
