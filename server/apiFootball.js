// Shared helpers for talking to API-Football (v3): the league and status
// tables, the per-minute and daily limits, the only code that makes upstream
// calls, and the list of fixture ids this server has handed out.
//
// Everything passed on from API-Football goes through plainText or plainNumber,
// so logos, crests, flags, photos and any other field are never forwarded.

export const MINUTE_MS = 60 * 1000;
export const HOUR_MS = 60 * MINUTE_MS;

const AF_BASE = 'https://v3.football.api-sports.io';
const DEFAULT_DAILY_BUDGET = 3000;
const DEFAULT_PER_MINUTE = 150;
const LIVE_RESERVE = 20;           // of the per-minute cap, kept for /api/live
const ACCOUNT_DAILY_STOP = 6500;   // stop when the whole account has used this many today

// Season used for every API-Football request. The site uses the same value in
// src/app/services/season.ts (CURRENT_SEASON); keep the two in step.
export const SEASON = 2026;

// API-Football league id -> our competition code.
export const LEAGUES = new Map([
  [39, 'PL'],   // England, Premier League
  [140, 'PD'],  // Spain, La Liga
  [135, 'SA'],  // Italy, Serie A
  [78, 'BL1'],  // Germany, Bundesliga
  [61, 'FL1'],  // France, Ligue 1
  [2, 'CL'],    // UEFA Champions League
]);
export const LEAGUE_IDS = [...LEAGUES.keys()];
export const LEAGUE_ID_BY_CODE = new Map([...LEAGUES].map(([id, code]) => [code, id]));

// API-Football status short code -> our phase. Only matches that have started
// or finished appear here; the live list uses this table on its own.
export const PHASE_BY_STATUS = new Map([
  ['1H', 'in_play'], ['2H', 'in_play'], ['LIVE', 'in_play'],
  ['HT', 'half_time'],
  ['ET', 'extra_time'],
  ['BT', 'extra_time_break'],
  ['P', 'penalties'],
  ['FT', 'finished'], ['AET', 'finished'], ['PEN', 'finished'],
  ['SUSP', 'suspended'], ['INT', 'suspended'],
  ['PST', 'postponed'],
  ['CANC', 'cancelled'], ['ABD', 'cancelled'], ['AWD', 'cancelled'], ['WO', 'cancelled'],
]);
export const LIVE_PHASES = new Set(['in_play', 'half_time', 'extra_time', 'extra_time_break', 'penalties']);

// Phase for a single match, including matches not yet played (listed by date
// and by id). Returns null for a status we do not know.
export function phaseOf(statusShort) {
  if (statusShort === 'NS' || statusShort === 'TBD') return 'not_started';
  return PHASE_BY_STATUS.get(statusShort) ?? null;
}

export function plainNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function plainText(value) {
  return typeof value === 'string' ? value : null;
}

// ── Limits ────────────────────────────────────────────────────────────────────
// Settings are read at call time, because dotenv loads the .env file after the
// modules are imported.
function setting(name, fallback) {
  const raw = process.env[name];
  const value = raw === undefined || raw.trim() === '' ? fallback : Number(raw);
  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : fallback;
}

export function dailyBudget() {
  return setting('AF_DAILY_BUDGET', DEFAULT_DAILY_BUDGET);
}

export function perMinuteCap() {
  return setting('AF_PER_MINUTE', DEFAULT_PER_MINUTE);
}

// Thrown when API-Football cannot give an answer. Callers turn it into their
// last saved answer or { available: false }.
export class Unavailable extends Error {}

// Thrown when we are holding back for a short while: the per-minute counter is
// full, or API-Football said "too many requests". Nothing is wrong with the
// match or date asked for, so callers must not remember it as failed.
export class Busy extends Unavailable {}

let usage = { day: '', count: 0 };    // this server's own calls today (UTC)
let account = { day: '', used: 0 };   // the whole account's calls today, from /status plus ours since
let recent = [];                      // { at, priority } of every request sent in the last 60 seconds
let pausedUntil = 0;                  // no requests at all before this time
let fullLoggedAt = 0;

function todayUtc() {
  return new Date().toISOString().slice(0, 10);
}

function startNewDayIfNeeded() {
  const day = todayUtc();
  if (usage.day !== day) usage = { day, count: 0 };
  if (account.day !== day) account = { day, used: 0 };
}

// Takes one place in the last-60-seconds counter, or throws Busy. There is no
// queue. Priority requests (/api/live and the status check) may use the whole
// cap; all others together may use at most the cap minus LIVE_RESERVE.
function takeMinuteSlot(priority) {
  const now = Date.now();
  if (now < pausedUntil) throw new Busy('paused after API-Football said "too many requests"');

  recent = recent.filter(request => now - request.at < MINUTE_MS);
  const cap = perMinuteCap();
  const full = recent.length >= cap
    || (!priority && recent.filter(request => !request.priority).length >= cap - LIVE_RESERVE);
  if (full) {
    if (now - fullLoggedAt >= MINUTE_MS) {
      fullLoggedAt = now;
      console.warn(`[af] per-minute limit reached (${recent.length} sent in the last 60s, cap ${cap}); holding back`);
    }
    throw new Busy(`per-minute limit of ${cap} calls reached`);
  }
  recent.push({ at: now, priority });
}

function pauseAll() {
  pausedUntil = Date.now() + MINUTE_MS;
  console.warn('[af] API-Football said "too many requests"; sending nothing for 60 seconds');
}

// ── Upstream calls ────────────────────────────────────────────────────────────
// The only fetch to API-Football. Every caller takes a minute slot first.
async function send(path, query) {
  const search = new URLSearchParams(query).toString();
  const response = await fetch(`${AF_BASE}/${path}${search ? `?${search}` : ''}`, {
    headers: { 'x-apisports-key': process.env.AF_TOKEN },
  });
  if (response.status === 429) {
    pauseAll();
    throw new Busy('API-Football answered HTTP 429 (too many requests)');
  }
  if (!response.ok) throw new Unavailable(`API-Football answered HTTP ${response.status}`);

  const body = await response.json().catch(() => null);
  if (!body) throw new Unavailable('API-Football answer was not JSON');

  // API-Football reports problems (such as a bad key) inside a 200 answer.
  const errors = body.errors;
  const errorCount = Array.isArray(errors) ? errors.length : Object.keys(errors || {}).length;
  if (errorCount > 0) {
    const text = JSON.stringify(errors);
    if (errors.rateLimit || /too many requests/i.test(text)) {
      pauseAll();
      throw new Busy(`API-Football said too many requests: ${text}`);
    }
    throw new Unavailable(`API-Football reported an error: ${text}`);
  }
  return body;
}

// Makes one call to GET /{path} on API-Football and returns its list of results.
// A call that is refused here is not sent and not counted against the day.
export async function callApiFootball(label, path, query, { live = false } = {}) {
  startNewDayIfNeeded();
  if (usage.count >= dailyBudget()) {
    throw new Unavailable(`daily budget of ${dailyBudget()} calls used up for today (UTC)`);
  }
  if (account.used >= ACCOUNT_DAILY_STOP) {
    throw new Unavailable(`the account has used ${account.used} calls today (UTC); stopping at ${ACCOUNT_DAILY_STOP}`);
  }
  takeMinuteSlot(live);
  usage.count += 1;
  account.used += 1;
  console.log(`[af] API-Football call ${usage.count} of ${dailyBudget()} today (UTC): ${label}`);

  const body = await send(path, query);
  return Array.isArray(body.response) ? body.response : [];
}

// ── The account's real daily use ──────────────────────────────────────────────
// Our own count is lost on restart and does not include other users of the same
// key, so ask API-Football. This request takes a minute slot but is not counted
// against AF_DAILY_BUDGET.
export async function readAccountUsage() {
  if (!process.env.AF_TOKEN) return;
  try {
    takeMinuteSlot(true);
    const body = await send('status', {});
    const used = Number(body.response?.requests?.current ?? NaN);
    if (!Number.isFinite(used)) throw new Unavailable('the status answer had no daily request count');
    startNewDayIfNeeded();
    account.used = used;
    console.log(`[af] account has used ${used} calls today (UTC); we stop at ${ACCOUNT_DAILY_STOP}`);
  } catch (error) {
    console.warn(`[af] could not read the account status: ${error.message}`);
  }
}

// Reads the account's use now and then once an hour.
export function startAccountChecks() {
  readAccountUsage();
  setInterval(readAccountUsage, HOUR_MS).unref();
}

// ── Fixture ids this server has handed out ────────────────────────────────────
// Only ids in this list may be looked up at /api/match/<id>. Every id is added
// when it goes out in an /api/live or /api/fixtures-on answer, and dropped once
// its match is more than 9 days old, so the list cannot grow without limit.
const ID_MEMORY_MS = 9 * 24 * HOUR_MS;
const handedOutIds = new Map(); // fixture id -> kick-off time
let idsPrunedAt = 0;

// kickoff: ISO time, or null (the time now is used instead).
export function rememberFixtureId(id, kickoff) {
  const now = Date.now();
  if (now - idsPrunedAt >= HOUR_MS) {
    idsPrunedAt = now;
    for (const [other, at] of handedOutIds) if (now - at > ID_MEMORY_MS) handedOutIds.delete(other);
  }
  handedOutIds.set(id, Date.parse(kickoff) || now);
}

export function hasHandedOutFixtureId(id) {
  return handedOutIds.has(id);
}
