// Checks that the server stays within API-Football's limits. Run from the
// project folder (after `npm install` in server/):
//   node tests/af-limit-test.mjs
// The real server runs against a fake API-Football with a clock the test can
// move forward. No key is needed, server/.env is not read, and any request to
// an outside address is blocked.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCENARIOS = { dates, matches, live, 'too-many': tooMany, 'old-ids': oldIds };
const CODES = ['PL', 'PD', 'SA', 'BL1', 'FL1', 'CL'];
const DAY_MS = 86_400_000;

// Each scenario runs in its own process, so it starts with a fresh server.
const [scenario, option] = process.argv.slice(2);
if (!scenario) {
  const runs = [['dates'], ['matches'], ['live'], ['too-many', 'http'], ['too-many', 'body'], ['old-ids']];
  const failed = runs.filter(args =>
    spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...args], { stdio: 'inherit' }).status !== 0);
  console.log(failed.length ? `\n${failed.length} scenario(s) FAILED` : '\nAll scenarios passed');
  process.exit(failed.length ? 1 : 0);
}

// ── Clock ────────────────────────────────────────────────────────────────────
const RealDate = Date;
let now = RealDate.parse('2026-12-07T12:00:00Z');
globalThis.Date = class extends RealDate {
  constructor(...args) { if (args.length) super(...args); else super(now); }
  static now() { return now; }
};
const advance = ms => { now += ms; };
const day = offset => new Date(now + offset * DAY_MS).toISOString().slice(0, 10);

// ── Fake API-Football ────────────────────────────────────────────────────────
const sent = [];                               // every request the fake received
const fake = { tooMany: null, live: [] };
const firstIds = new Map();                    // league + date -> first fixture id
const realFetch = globalThis.fetch;
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });
const answer = response => reply({ errors: [], response });
const fixture = (id, short, date = new Date(now).toISOString()) => ({
  league: { id: 39 },
  fixture: { id, date, status: { short } },
  teams: { home: { id: 1, name: 'H' }, away: { id: 2, name: 'A' } },
  goals: { home: 0, away: 0 },
});

globalThis.fetch = async (input, init) => {
  const url = new URL(input);
  if (url.hostname === '127.0.0.1') return realFetch(input, init);
  if (url.hostname !== 'v3.football.api-sports.io') throw new Error(`blocked: ${url.hostname}`);
  const q = Object.fromEntries(url.searchParams);
  sent.push({ at: now, q });
  const { tooMany } = fake;
  await new Promise(resolve => setTimeout(resolve, 2));
  if (tooMany === 'http') return reply({}, 429);
  if (tooMany === 'body') return reply({ errors: { rateLimit: 'Too many requests.' }, response: [] });
  if (url.pathname === '/status') return answer({ requests: { current: 100, limit_day: 7500 } });
  if (q.live) return answer(fake.live.map(id => fixture(id, '1H')));
  if (q.ids) return answer(q.ids.split('-').map(id => fixture(Number(id), 'FT')));
  if (q.id) return answer([fixture(Number(q.id), '1H')]);
  const key = `${q.league}|${q.date}`;
  if (!firstIds.has(key)) firstIds.set(key, 1000 + firstIds.size * 10);
  return answer(Array.from({ length: 9 }, (_, i) => fixture(firstIds.get(key) + i, 'NS', `${q.date}T15:00:00Z`)));
};

// The most requests the fake received in any 60 seconds.
function mostIn60s(list = sent) {
  let most = 0;
  for (let i = 0, j = 0; i < list.length; i++) {
    while (list[i].at - list[j].at >= 60_000) j++;
    most = Math.max(most, i - j + 1);
  }
  return most;
}

// ── The real server and its visitors ─────────────────────────────────────────
const say = console.log.bind(console);
const check = (ok, text) => { say(`${ok ? 'pass' : 'FAIL'}  ${text}`); if (!ok) process.exitCode = 1; };
let base;
let visitors = 0;

async function startServer() {
  const port = await new Promise(resolve => {
    const probe = createServer().listen(0, () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
  Object.assign(process.env, {
    PORT: String(port), AF_TOKEN: 'fake-key', AF_PER_MINUTE: '150', AF_DAILY_BUDGET: '100000',
  });
  base = `http://127.0.0.1:${port}`;
  console.log = console.warn = () => {};   // keep the server's own log out of the results
  await import('../server/index.js');
  await new Promise(resolve => setTimeout(resolve, 200));
}

// Every request comes from a different visitor address.
async function get(path) {
  const n = ++visitors;
  const ip = `10.${(n >> 16) & 255}.${(n >> 8) & 255}.${n & 255}`;
  const res = await realFetch(base + path, { headers: { 'x-forwarded-for': ip } });
  return { status: res.status, body: await res.json() };
}

async function flood(paths, atOnce = 100) {
  const out = [];
  for (let i = 0; i < paths.length; i += atOnce) out.push(...await Promise.all(paths.slice(i, i + atOnce).map(get)));
  return out;
}

const listPath = (code, offset) => `/api/fixtures-on?competition=${code}&date=${day(offset)}`;

// ── Scenarios ────────────────────────────────────────────────────────────────
async function dates() {
  const paths = [];
  for (let offset = -200; offset < 200; offset++) for (const code of CODES) paths.push(listPath(code, offset));
  const results = await flood(paths);
  say(`\n400 different dates (x 6 competitions): most upstream requests in any 60s = ${mostIn60s()}`);
  check(results.filter(r => r.status === 200).length === 60, '60 accepted (8 days ago to tomorrow)');
  check(results.filter(r => r.status === 400).length === 2340, '2340 refused');
  check(sent.length === 61, `61 sent upstream: 60 lists and the start-up status check (got ${sent.length})`);
}

async function matches() {
  const lists = [];
  for (let offset = -8; offset <= 1; offset++) for (const code of CODES) lists.push(listPath(code, offset));
  const ids = (await flood(lists)).flatMap(r => r.body.fixtures.map(f => f.id)).slice(0, 500);
  advance(120_000);
  const paths = Array.from({ length: 1000 }, (_, i) => `/api/match/${ids[i % 500]}`);
  let from = sent.length;
  const results = await flood(paths);
  say(`\n1,000 requests over ${new Set(ids).size} matches: most upstream requests in any 60s = ${mostIn60s(sent.slice(from))}`);
  check(sent.length - from === 30, '30 sent upstream when they all arrive at once');
  check(results.every(r => r.status === 200), 'nobody gets an error');
  advance(120_000);
  from = sent.length;
  for (const path of paths) { await get(path); advance(300); }
  check(mostIn60s(sent.slice(from)) <= 30, `spread over 5 minutes: never above 30 (most ${mostIn60s(sent.slice(from))})`);
}

async function live() {
  fake.live = Array.from({ length: 45 }, (_, i) => i + 1);
  const results = await flood(Array(1000).fill('/api/live'), 200);
  say(`\n1,000 visitors on /api/live: most upstream requests in any 60s = ${mostIn60s()} (with the start-up status check)`);
  check(sent.length === 2, `one status check and one live request sent (got ${sent.length})`);
  check(results.every(r => r.body.available && r.body.matches.length === 45), 'all 1,000 got the live list');
  advance(61_000);
  fake.live = [];
  const from = sent.length;
  await get('/api/live');
  const groups = sent.slice(from).filter(s => s.q.ids).map(s => s.q.ids.split('-').length);
  check(groups.join() === '20,20,5', `45 matches end at once: asked in groups of ${groups.join(', ')}`);
}

async function tooMany() {
  fake.live = [1, 2];
  const list = listPath('PL', 0);
  const ids = (await get(list)).body.fixtures.map(f => f.id);
  await get('/api/live');
  await get(`/api/match/${ids[0]}`);
  advance(11 * 60_000);
  fake.tooMany = option;
  const first = await get(`/api/match/${ids[0]}`);
  fake.tooMany = null;
  const before = sent.length;
  let last;
  for (let second = 0; second < 59; second++) {
    last = await flood([list, '/api/live', `/api/match/${ids[0]}`, `/api/match/${ids[1]}`, listPath('PD', 0)]);
    advance(1000);
  }
  say(`\n"Too many requests" (${option === 'http' ? 'HTTP 429' : 'inside a normal answer'}): most upstream requests in any 60s = ${mostIn60s()}`);
  check(first.body.available === true, 'the visitor who hit it got the saved answer');
  check(sent.length === before, `295 requests in the next 59s: ${sent.length - before} sent upstream`);
  check(last.slice(0, 3).every(r => r.body.available), 'saved date list, live scores and match still shown');
  check(last.slice(3).every(r => !r.body.available), 'nothing saved: "not available"');
  advance(2000);
  check((await get(`/api/match/${ids[1]}`)).body.available === true, 'after 60s requests start again');
}

async function oldIds() {
  const oldId = (await get(listPath('PL', -8))).body.fixtures[0].id;
  const newId = (await get(listPath('PL', 0))).body.fixtures[0].id;
  advance(2 * DAY_MS);               // the first match is now more than 9 days old
  await get(listPath('PL', 0));      // ids are cleared out when new ones come in
  say('\nRemembered match ids');
  check((await get(`/api/match/${oldId}`)).status === 404, 'a match more than 9 days old is forgotten');
  check((await get(`/api/match/${newId}`)).status === 200, 'a recent match is still known');
}

// Run in an empty folder, so no .env file is picked up.
const empty = mkdtempSync(join(tmpdir(), 'af-limit-test-'));
const startedIn = process.cwd();
process.chdir(empty);
try {
  await startServer();
  await SCENARIOS[scenario]();
} catch (error) {
  say(`FAIL  ${scenario}: ${error.stack}`);
  process.exitCode = 1;
} finally {
  process.chdir(startedIn);
  rmSync(empty, { recursive: true, force: true });
}
// The server has no off switch, so end the process. The short wait lets
// connections finish closing; without it Node can crash on exit on Windows.
await new Promise(resolve => setTimeout(resolve, 500));
process.exit();
