// Checks which round of matches the site shows, against La Liga's real 2026-27
// schedule as saved on 5 December 2026. Run from the project folder:
//   node tests/round-test.mjs
// la-liga-schedule-2026.json is frozen: nothing may update it. This test only
// reads it, and fails if its contents have changed.
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCHEDULE_SHA256 = '334f20cb859cc866c24433da1683403537679e7a93b3530cfaddd737a5b30732';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const bytes = readFileSync(here('./la-liga-schedule-2026.json'));
let failures = 0;
function check(label, ok, detail = '') {
  console.log(`${ok ? 'pass' : 'FAIL'}  ${label}${ok || !detail ? '' : `  (${detail})`}`);
  if (!ok) failures++;
}
check('the saved schedule is unchanged', createHash('sha256').update(bytes).digest('hex') === SCHEDULE_SHA256);
const schedule = JSON.parse(bytes).matches;

// Build the real service with esbuild (which comes with Vite) into a temporary folder.
const fromVite = createRequire(createRequire(import.meta.url).resolve('vite/package.json'));
const esbuild = fromVite('esbuild');
const out = mkdtempSync(join(tmpdir(), 'round-test-'));
const bundle = join(out, 'service.mjs');
await esbuild.build({
  entryPoints: [here('../src/app/services/footballDataService.ts')],
  bundle: true, format: 'esm', outfile: bundle, logLevel: 'warning',
  define: { 'import.meta.env.VITE_API_PROXY_URL': '"http://test.invalid"', 'import.meta.env.DEV': 'false' },
});

// A pretend clock, and a pretend server that answers from the saved schedule.
// Nothing here goes over the internet.
const RealDate = Date;
let now = 0;
globalThis.Date = class extends RealDate {
  constructor(...args) { if (args.length) super(...args); else super(now); }
  static now() { return now; }
};
const HOUR = 3_600_000;
/** A match as it would read at the pretend time: finished 2 hours after kick-off. */
function asOfNow(m) {
  const kickoff = RealDate.parse(m.utcDate);
  return { ...m, status: kickoff + 2 * HOUR <= now ? 'FINISHED' : kickoff <= now ? 'IN_PLAY' : 'TIMED' };
}
globalThis.fetch = async (address) => {
  const url = new URL(address);
  const path = url.pathname.replace('/api/fd/', '');
  let matches;
  if (path === 'matches') {
    const from = url.searchParams.get('dateFrom');
    const to = url.searchParams.get('dateTo');
    matches = schedule.filter(m => m.utcDate.slice(0, 10) >= from && m.utcDate.slice(0, 10) <= to);
  } else if (path === 'competitions/PD/matches') {
    matches = schedule;
  } else {
    return { ok: false, status: 404, statusText: `unexpected request ${path}`, json: async () => ({}) };
  }
  return { ok: true, status: 200, json: async () => ({ matches: matches.map(asOfNow) }) };
};

const service = await import(pathToFileURL(bundle).href);
async function cardsAt(time) {
  now = time;
  const league = (await service.fetchCurrentMatchdays(['la-liga'])).matches;
  const home = (await service.fetchHomeMatches()).matches.filter(m => m.leagueId === 'la-liga');
  return { league, home };
}
const fingerprint = (cards) => cards.map(m => `${m.id}:${m.matchday}:${m.status}`).join();

// ── The agreed dates, at midday Eastern (17:00 UTC) ─────────────────────────
// `extras`: the cards expected from other rounds, as [round, home club, status].
const EXPECTED = [
  { day: '2026-12-03', round: 15, extras: [[23, 'Real Sociedad', 'finished'], [23, 'Barcelona', 'finished']] },
  { day: '2026-12-05', round: 15, extras: [] },
  { day: '2026-12-08', round: 15, extras: [] },
  { day: '2026-12-09', round: 15, extras: [[8, 'Rayo', 'upcoming']] },
  { day: '2026-12-10', round: 16, extras: [[8, 'Rayo', 'finished']] },
];
const realRound = new Map(schedule.map(m => [m.id, m.matchday]));
for (const { day, round, extras } of EXPECTED) {
  const { league, home } = await cardsAt(RealDate.parse(`${day}T17:00:00Z`));
  const own = league.filter(m => realRound.get(m.id) === round);
  const others = league.filter(m => realRound.get(m.id) !== round)
    .map(m => [realRound.get(m.id), m.homeTeam, m.status]);
  check(`${day}: all 10 matches of round ${round}`, own.length === 10, `${own.length} cards`);
  check(`${day}: ${extras.length} extra card(s)`, JSON.stringify(others) === JSON.stringify(extras), JSON.stringify(others));
  check(`${day}: home page matches the league page`, fingerprint(home) === fingerprint(league));
}

// ── The whole season, every 3 hours ─────────────────────────────────────────
console.log('Checking the whole season, this takes a minute or so...');
const different = [];
const backwards = [];
let lastRound = 0;
const kickoffs = schedule.map(m => RealDate.parse(m.utcDate));
for (let time = Math.min(...kickoffs) - 72 * HOUR; time <= Math.max(...kickoffs) + 72 * HOUR; time += 3 * HOUR) {
  const { league, home } = await cardsAt(time);
  const when = new RealDate(time).toISOString();
  // In a long break the home page shows nothing while the league page shows the next round.
  if (home.length && fingerprint(home) !== fingerprint(league)) different.push(when);
  const round = league[0]?.matchday;
  if (round == null) continue;
  if (round < lastRound) backwards.push(`${when}: ${lastRound} to ${round}`);
  lastRound = round;
}
check('home page and league page never disagree', different.length === 0, different.slice(0, 3).join(', '));
check('the row never goes back a round', backwards.length === 0, backwards.slice(0, 3).join(', '));

rmSync(out, { recursive: true, force: true });
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
