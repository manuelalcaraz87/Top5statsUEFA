// football-data.org v4 — primary data source
// Free tier: top 5 European leagues + Champions League, 10 req/min, no daily cap
//
// Using backend proxy server to handle CORS and keep tokens secure.
// The proxy server routes requests to the real API with proper authentication.
import { CURRENT_SEASON } from './season';
import { formatTime } from '../text/format.mjs';
import { pageLanguage } from '../text/text.mjs';

export const API_BASE = import.meta.env.VITE_API_PROXY_URL ||
  (import.meta.env.DEV ? 'http://localhost:3001' : '');

// ── League mapping ─────────────────────────────────────────────────────────

export const LEAGUE_CODES: Record<string, string> = {
  'la-liga':    'PD',
  'epl':        'PL',
  'serie-a':    'SA',
  'bundesliga': 'BL1',
  'ligue-1':    'FL1',
  'ucl':        'CL',
};

export const COMP_CODE_TO_LEAGUE: Record<string, { name: string; id: string; color: string }> = {
  'PL':  { name: 'Premier League',        id: 'epl',        color: '#94a3b8' },
  'PD':  { name: 'La Liga',    id: 'la-liga',    color: '#94a3b8' },
  'SA':  { name: 'Serie A',    id: 'serie-a',    color: '#94a3b8' },
  'BL1': { name: 'Bundesliga', id: 'bundesliga', color: '#94a3b8' },
  'FL1': { name: 'Ligue 1',   id: 'ligue-1',    color: '#94a3b8' },
  'CL':  { name: 'Champions League',        id: 'ucl',        color: '#94a3b8' },
};

// ── Team name normalization ────────────────────────────────────────────────────

const TEAM_MAP: Record<string, string> = {
  // La Liga
  'Real Madrid CF': 'Real Madrid',
  'FC Barcelona': 'Barcelona',
  'Club Atlético de Madrid': 'Atletico Madrid',
  'Atlético de Madrid': 'Atletico Madrid',
  'Villarreal CF': 'Villarreal',
  'Real Sociedad de Fútbol': 'Real Sociedad',
  'Real Betis Balompié': 'Betis',
  'Real Betis': 'Betis',
  'Sevilla FC': 'Sevilla',
  'Valencia CF': 'Valencia',
  'Athletic Club': 'Athletic Bilbao',
  'Girona FC': 'Girona',
  'Getafe CF': 'Getafe',
  'Rayo Vallecano': 'Rayo',
  'UD Las Palmas': 'Las Palmas',
  'Deportivo Alavés': 'Alaves',
  'RCD Mallorca': 'Mallorca',
  'CA Osasuna': 'Osasuna',
  'Celta de Vigo': 'Celta Vigo',
  'RC Celta de Vigo': 'Celta Vigo',
  // Premier League
  'Manchester City FC': 'Man City',
  'Manchester City': 'Man City',
  'Arsenal FC': 'Arsenal',
  'Liverpool FC': 'Liverpool',
  'Chelsea FC': 'Chelsea',
  'Tottenham Hotspur FC': 'Tottenham',
  'Tottenham Hotspur': 'Tottenham',
  'Manchester United FC': 'Man United',
  'Manchester United': 'Man United',
  'Newcastle United FC': 'Newcastle',
  'Newcastle United': 'Newcastle',
  'Aston Villa FC': 'Aston Villa',
  'West Ham United FC': 'West Ham',
  'West Ham United': 'West Ham',
  'Brighton & Hove Albion FC': 'Brighton',
  'Brighton & Hove Albion': 'Brighton',
  'Wolverhampton Wanderers FC': 'Wolves',
  'Wolverhampton Wanderers': 'Wolves',
  'Fulham FC': 'Fulham',
  'Brentford FC': 'Brentford',
  'Crystal Palace FC': 'Crystal Palace',
  'AFC Bournemouth': 'Bournemouth',
  'Everton FC': 'Everton',
  'Nottingham Forest FC': 'Nottm Forest',
  'Leicester City FC': 'Leicester',
  'Southampton FC': 'Southampton',
  'Ipswich Town FC': 'Ipswich',
  // Serie A
  'FC Internazionale Milano': 'Inter Milan',
  'Inter': 'Inter Milan',
  'Internazionale': 'Inter Milan',
  'AC Milan': 'AC Milan',
  'Juventus FC': 'Juventus',
  'SSC Napoli': 'Napoli',
  'AS Roma': 'Roma',
  'SS Lazio': 'Lazio',
  'Atalanta BC': 'Atalanta',
  'ACF Fiorentina': 'Fiorentina',
  'Bologna FC 1909': 'Bologna',
  'Torino FC': 'Torino',
  'Udinese Calcio': 'Udinese',
  'Genoa CFC': 'Genoa',
  'Empoli FC': 'Empoli',
  'Hellas Verona FC': 'Verona',
  'Cagliari Calcio': 'Cagliari',
  'US Lecce': 'Lecce',
  'Venezia FC': 'Venezia',
  'Parma Calcio 1913': 'Parma',
  'Como 1907': 'Como',
  'Monza': 'Monza',
  // Bundesliga
  'FC Bayern München': 'Bayern Munich',
  'Bayern München': 'Bayern Munich',
  'FC Bayern Munich': 'Bayern Munich',
  'Borussia Dortmund': 'Dortmund',
  'Bayer 04 Leverkusen': 'Leverkusen',
  'RB Leipzig': 'RB Leipzig',
  'Eintracht Frankfurt': 'Frankfurt',
  'VfB Stuttgart': 'Stuttgart',
  'VfL Wolfsburg': 'Wolfsburg',
  'Borussia Mönchengladbach': 'Gladbach',
  'SC Freiburg': 'Freiburg',
  '1. FC Union Berlin': 'Union Berlin',
  'Union Berlin': 'Union Berlin',
  'TSG 1899 Hoffenheim': 'Hoffenheim',
  'SV Werder Bremen': 'Werder Bremen',
  'FC Augsburg': 'Augsburg',
  'VfL Bochum 1848': 'Bochum',
  '1. FSV Mainz 05': 'Mainz',
  'FC Heidenheim 1846': 'Heidenheim',
  'Holstein Kiel': 'Kiel',
  'FC St. Pauli 1910': 'St. Pauli',
  // Ligue 1
  'Paris Saint-Germain FC': 'PSG',
  'Paris Saint-Germain': 'PSG',
  'AS Monaco FC': 'Monaco',
  'AS Monaco': 'Monaco',
  'Olympique Lyonnais': 'Lyon',
  'LOSC Lille': 'Lille',
  'OGC Nice': 'Nice',
  'Olympique de Marseille': 'Marseille',
  'RC Lens': 'Lens',
  'Stade Rennais FC 1901': 'Rennes',
  'Stade Rennais FC': 'Rennes',
  'Stade Brestois 29': 'Brest',
  'Toulouse FC': 'Toulouse',
  'RC Strasbourg Alsace': 'Strasbourg',
  'FC Nantes': 'Nantes',
  'Stade de Reims': 'Reims',
  'Le Havre AC': 'Le Havre',
  'Montpellier HSC': 'Montpellier',
};

export function normalizeTeamName(raw: string, shortName?: string): string {
  // Try full name first, then short name, then raw
  return TEAM_MAP[raw] || (shortName ? TEAM_MAP[shortName] || shortName : raw);
}

// ── Types ───────────────────────────────────────────────────────────

/**
 * Which part of a match is being played, or why it is not being played.
 * football-data.org only ever gives the first four; API-Football's live list
 * can also give the rest.
 */
export type LivePhase =
  | 'in_play' | 'half_time' | 'extra_time' | 'extra_time_break' | 'penalties'
  | 'finished' | 'suspended' | 'postponed' | 'cancelled';

const LIVE_PHASES: Record<string, LivePhase> = {
  LIVE: 'in_play',
  IN_PLAY: 'in_play',
  PAUSED: 'half_time',
  EXTRA_TIME: 'extra_time',
  PENALTY_SHOOTOUT: 'penalties',
};

// football-data.org statuses that mean the match is not being played (it stays 'upcoming').
const STOPPED_PHASES: Record<string, LivePhase> = {
  POSTPONED: 'postponed',
  SUSPENDED: 'suspended',
  CANCELLED: 'cancelled',
};

export interface NormalizedMatch {
  id: number;
  homeTeam: string;
  awayTeam: string;
  homeScore: number | null;
  awayScore: number | null;
  status: 'live' | 'finished' | 'upcoming';
  minute: number | null;
  /** Added minutes, e.g. 2 for "45+2'". Null unless the provider sends it. */
  injuryTime: number | null;
  /** Part of the match being played; null when football-data.org gives none and there is no live entry. */
  livePhase: LivePhase | null;
  /** Where the live minute comes from: the provider, a worked-out guess from kick-off, or null (no minute shown). */
  minuteSource: 'provider' | 'estimate' | null;
  time: string | undefined;
  leagueCode: string;
  leagueName: string;
  leagueColor: string;
  leagueId: string;
  utcDate: string;
  /**
   * True when football-data.org has not fixed the kick-off yet (status
   * SCHEDULED: only "a rough date" is set). utcDate is then midnight UTC on that
   * rough date, so its clock time must never be shown.
   */
  timeTbc: boolean;
  /** Goals in the penalty shootout, when there was (or is) one; never part of homeScore and awayScore. */
  penalties: { home: number; away: number } | null;
  /** Round number within the competition (null for knockout games). On an extra card added to another round's row, that row's number. */
  matchday: number | null;
  /** When football-data.org last changed this record (ISO time); null when it sends none. */
  lastUpdated: string | null;
}

export interface NormalizedStanding {
  position: number;
  team: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  form: ('W' | 'D' | 'L')[];
}

export interface NormalizedScorer {
  rank: number;
  name: string;
  team: string;
  goals: number;
  assists: number;
}

// ── HTTP helper with error handling ─────────────────────────────────────────

const REQUEST_TIMEOUT_MS = 90_000;

async function get<T>(path: string, params?: Record<string, string>): Promise<T> {
  try {
    if (!API_BASE) {
      throw new Error('VITE_API_PROXY_URL is not configured for this deployment.');
    }

    const url = new URL(`${API_BASE}/api/fd/${path}`);
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        url.searchParams.append(key, value);
      });
    }

    // A request that never answers would never be retried, so give up after
    // 90 s (the server can take about a minute to wake up and queue calls).
    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });

    if (res.status === 429) {
      throw new Error('Rate limited by Football Data API. Please try again later.');
    }

    if (!res.ok) {
      throw new Error(`API error: ${res.status} ${res.statusText}`);
    }

    return res.json() as Promise<T>;
  } catch (error) {
    console.error(`Football Data API Error (${path}):`, error);
    throw error;
  }
}

// ── Date helpers ─────────────────────────────────────────────────────────

function formatKickoff(utcDate: string): string {
  return formatTime(pageLanguage(), utcDate);
}

function parseForm(form: string | null | undefined): ('W' | 'D' | 'L')[] {
  if (!form) return [];
  return form.split(',').slice(-5).map(f => f.trim() as 'W' | 'D' | 'L');
}

// ── Normalizers ─────────────────────────────────────────────────────────

function normalizeMatch(m: Record<string, unknown>): NormalizedMatch {
  const statusRaw = m.status as string;
  const livePhase: LivePhase | null = LIVE_PHASES[statusRaw] ?? STOPPED_PHASES[statusRaw] ?? null;
  const status: NormalizedMatch['status'] =
    LIVE_PHASES[statusRaw] ? 'live'
    : statusRaw === 'FINISHED' || statusRaw === 'AWARDED' ? 'finished'
    : 'upcoming';

  const score = m.score as Record<string, Record<string, number | null>> | undefined;
  const comp = m.competition as Record<string, string> | undefined;
  const home = m.homeTeam as Record<string, string> | undefined;
  const away = m.awayTeam as Record<string, string> | undefined;
  const code = comp?.code ?? '';
  const leagueInfo = COMP_CODE_TO_LEAGUE[code] ?? { name: code, id: '', color: '#666' };

  const timeTbc = statusRaw === 'SCHEDULED';

  // For a match with a shootout, the provider's "fullTime" adds the shootout goals to the score. The match score is
  // what was scored in normal and extra time; the shootout is kept apart.
  const shootout = (m.score as { duration?: string } | undefined)?.duration === 'PENALTY_SHOOTOUT';
  const penalties = shootout && score?.penalties?.home != null && score?.penalties?.away != null
    ? { home: score.penalties.home, away: score.penalties.away } : null;
  const matchGoals = (side: 'home' | 'away'): number | null => {
    const full = score?.fullTime?.[side] ?? null;
    if (!shootout) return full;
    const normal = score?.regularTime?.[side];
    if (normal != null) return normal + (score?.extraTime?.[side] ?? 0);
    return full === null ? null : full - (penalties?.[side] ?? 0);
  };
  const homeScore = matchGoals('home');
  const awayScore = matchGoals('away');

  return {
    id: m.id as number,
    homeTeam: normalizeTeamName(home?.name ?? '', home?.shortName),
    awayTeam: normalizeTeamName(away?.name ?? '', away?.shortName),
    homeScore,
    awayScore,
    status,
    minute: typeof m.minute === 'number' ? m.minute : null,
    injuryTime: typeof m.injuryTime === 'number' ? m.injuryTime : null,
    livePhase,
    minuteSource: livePhase === 'in_play' ? (typeof m.minute === 'number' ? 'provider' : 'estimate') : null,
    time: status === 'upcoming' && !timeTbc ? formatKickoff(m.utcDate as string) : undefined,
    leagueCode: code,
    leagueName: leagueInfo.name,
    leagueColor: leagueInfo.color,
    leagueId: leagueInfo.id,
    utcDate: m.utcDate as string,
    timeTbc,
    penalties,
    matchday: (m.matchday as number | null) ?? null,
    lastUpdated: typeof m.lastUpdated === 'string' ? m.lastUpdated : null,
  };
}

// ── Which round to show (the five leagues) ───────────────────────────────────
// Decided from match dates only, never from football-data.org's "current
// matchday", which jumps ahead when a few matches of a later round are played
// early. The home page and the league pages both use pickRound.

const DAY_MS = 86_400_000;
/** A match is a stray when fewer than half of its round is played within this long of it. */
const STRAY_NEAR_MS = 4 * DAY_MS;
/** How long a finished match still counts. */
const RECENT_MS = 2 * DAY_MS;
/** A stray joins the row this long before kick-off. */
const STRAY_SOON_MS = DAY_MS;
/** football-data.org gives no full-time time, so it is taken as this long after kick-off. */
const MATCH_LENGTH_MS = 2 * 60 * 60_000;

const kickoffMs = (m: NormalizedMatch) => new Date(m.utcDate).getTime();
/** Milliseconds since full time (negative before it). */
const sinceFullTime = (m: NormalizedMatch, now: number) => now - (kickoffMs(m) + MATCH_LENGTH_MS);
const isCalledOff = (m: NormalizedMatch) => m.status === 'upcoming' && m.livePhase != null;

/**
 * How near a match is to now: 0 when live, the time since full time when that
 * was within 2 days, the time to kick-off when still to come. Null when it
 * does not count (finished longer ago, or postponed, suspended or cancelled).
 * A match past kick-off that the list still calls "upcoming" is treated as played.
 * One whose time is to be confirmed never is: it is still to come, and once its
 * provisional day is over it ranks behind every match with a nearer claim.
 */
function distanceFromNow(m: NormalizedMatch, now: number): number | null {
  if (m.status === 'live') return 0;
  if (isCalledOff(m)) return null;
  if (m.status === 'upcoming' && m.timeTbc) {
    return now < kickoffMs(m) + DAY_MS ? Math.max(kickoffMs(m) - now, 0) : Number.MAX_SAFE_INTEGER;
  }
  if (m.status === 'upcoming' && kickoffMs(m) > now) return kickoffMs(m) - now;
  const since = sinceFullTime(m, now);
  return since <= RECENT_MS ? Math.max(since, 0) : null;
}

/** True when a stray match belongs in the row now: live, kicking off within 24 hours, or finished within 2 days. */
function strayIsDue(m: NormalizedMatch, now: number): boolean {
  return m.status === 'live' || (kickoffMs(m) - now <= STRAY_SOON_MS && sinceFullTime(m, now) <= RECENT_MS);
}

/**
 * The cards to show for one league, from its whole season's matches: every
 * match of one round, plus any stray from another round that is due, in
 * kick-off order.
 *
 * Strays are ignored when choosing the round. A round with a live match wins.
 * Otherwise it is the round of the nearest match that finished within 2 days or
 * is still to come, so in a long break it is the next round.
 */
function pickRound(season: NormalizedMatch[], now: number): NormalizedMatch[] {
  const rounds = new Map<number, NormalizedMatch[]>();
  for (const m of season) {
    if (m.matchday == null) continue;
    const round = rounds.get(m.matchday);
    if (round) round.push(m);
    else rounds.set(m.matchday, [m]);
  }

  const strays = new Set<NormalizedMatch>();
  for (const round of rounds.values()) {
    for (const m of round) {
      const near = round.filter(o => Math.abs(kickoffMs(o) - kickoffMs(m)) <= STRAY_NEAR_MS).length;
      if (near < round.length / 2) strays.add(m);
    }
  }

  const candidates = [...rounds.values()].flat()
    .filter(m => !strays.has(m))
    .flatMap(m => {
      const distance = distanceFromNow(m, now);
      return distance === null ? [] : [{ m, distance, live: m.status === 'live' }];
    })
    .sort((a, b) => Number(b.live) - Number(a.live) || a.distance - b.distance || kickoffMs(b.m) - kickoffMs(a.m));
  const shown = candidates[0]?.m.matchday ?? null;

  const row = shown === null ? [] : rounds.get(shown) ?? [];
  const extras = [...strays]
    .filter(m => m.matchday !== shown && strayIsDue(m, now))
    // The row's heading reads the round number off its first card, so an extra card carries the row's.
    .map(m => ({ ...m, matchday: shown }));
  return [...row, ...extras].sort((a, b) => kickoffMs(a) - kickoffMs(b));
}

// ── Whole-season lists ───────────────────────────────────────────────────────
// Telling a stray apart needs every date of its round, so each league's whole
// season is fetched in one request. Every page shares one copy for 5 minutes
// (as long as the server keeps its own); the date-range list keeps recent and
// live matches fresh in between.
const SEASON_TTL_MS = 5 * 60_000;
const seasonCache = new Map<string, { matches: NormalizedMatch[]; at: number }>();
const seasonInFlight = new Map<string, Promise<NormalizedMatch[]>>();

function fetchSeason(code: string): Promise<NormalizedMatch[]> {
  const cached = seasonCache.get(code);
  if (cached && Date.now() - cached.at < SEASON_TTL_MS) return Promise.resolve(cached.matches);
  let pending = seasonInFlight.get(code);
  if (!pending) {
    pending = get<{ matches: Record<string, unknown>[] }>(
      `competitions/${code}/matches`,
      { season: CURRENT_SEASON.toString() },
    )
      .then(data => {
        const matches = (data.matches ?? []).map(normalizeMatch);
        seasonCache.set(code, { matches, at: Date.now() });
        return matches;
      })
      .finally(() => { seasonInFlight.delete(code); });
    seasonInFlight.set(code, pending);
  }
  return pending;
}

/** One league's cards: its season list, brought up to date from the date-range list, then pickRound. */
async function fetchLeagueRound(leagueId: string, range: Promise<NormalizedMatch[] | null>): Promise<NormalizedMatch[]> {
  const [season, fresher] = await Promise.all([fetchSeason(LEAGUE_CODES[leagueId]), range]);
  return pickRound(fresher ? withFresherRecords(season, fresher) : season, Date.now());
}

// ── Public API ──────────────────────────────────────────────────────────

// The Champions League has no usable round numbers in its knockout stage, so it
// does not use pickRound: it keeps the two functions below and "current matchday".
const CHAMPIONS_LEAGUE = 'ucl';

function isToday(utcDate: string): boolean {
  const d = new Date(utcDate);
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}

/** All matches of one matchday of one competition. */
async function fetchMatchday(code: string, matchday: number): Promise<NormalizedMatch[]> {
  const data = await get<{ matches: Record<string, unknown>[] }>(
    `competitions/${code}/matches`,
    { matchday: matchday.toString(), season: CURRENT_SEASON.toString() },
  );
  return (data.matches ?? []).map(normalizeMatch).filter(m => m.matchday === matchday);
}

// football-data.org's free plan allows at most 10 days in one date range.
const HOME_DAYS_BEFORE = 2;
const HOME_DAYS_AFTER = 7;

const isoDay = (daysFromToday: number) =>
  new Date(Date.now() + daysFromToday * 86_400_000).toISOString().slice(0, 10);

// ── The date-range answer, shared by every page ─────────────────────────────
// One request lists every match of all six competitions from 2 days ago to 7
// days ahead. The home page uses it to see which competitions have anything to
// show, and every page uses it to check the season and matchday lists: those
// can be stale (one match still "TIMED" hours after full time) while this
// list already has the result.
// Every page shares one copy, kept for 30 seconds, so a league page costs at
// most one extra football-data.org request per 30 seconds (2 a minute), and
// none while the home page's copy is fresh.
const RANGE_TTL_MS = 30_000;
let rangeCache: { matches: NormalizedMatch[]; at: number } | null = null;
let rangeInFlight: Promise<NormalizedMatch[]> | null = null;

async function fetchRangeMatches(): Promise<NormalizedMatch[]> {
  if (rangeCache && Date.now() - rangeCache.at < RANGE_TTL_MS) return rangeCache.matches;
  if (!rangeInFlight) {
    rangeInFlight = get<{ matches: Record<string, unknown>[] }>('matches', {
      competitions: Object.values(LEAGUE_CODES).join(','),
      dateFrom: isoDay(-HOME_DAYS_BEFORE),
      dateTo: isoDay(HOME_DAYS_AFTER),
    })
      .then(data => {
        const matches = (data.matches ?? []).map(normalizeMatch);
        rangeCache = { matches, at: Date.now() };
        return matches;
      })
      .finally(() => { rangeInFlight = null; });
  }
  return rangeInFlight;
}

const STATUS_ORDER: Record<NormalizedMatch['status'], number> = { upcoming: 0, live: 1, finished: 2 };
const stamp = (m: NormalizedMatch) => (m.lastUpdated ? new Date(m.lastUpdated).getTime() || 0 : 0);

/**
 * Each match of a matchday list, replaced by the date-range list's record for
 * the same id when that record is more advanced (finished beats live beats
 * upcoming) or, at the same stage, was updated later. A record that would move
 * a match back to an earlier stage is never used.
 */
function withFresherRecords(matches: NormalizedMatch[], range: NormalizedMatch[]): NormalizedMatch[] {
  const byId = new Map(range.map(m => [m.id, m]));
  return matches.map(m => {
    const other = byId.get(m.id);
    if (!other) return m;
    const a = STATUS_ORDER[m.status];
    const b = STATUS_ORDER[other.status];
    return b > a || (b === a && stamp(other) > stamp(m)) ? other : m;
  });
}

/** The range list, or null when it cannot be had (the matchday list is then used as it is). */
async function rangeOrNull(): Promise<NormalizedMatch[] | null> {
  try {
    return await fetchRangeMatches();
  } catch {
    return null;
  }
}

/**
 * The Champions League page's round: every match of a single matchday.
 * Uses the competition's "current matchday" from football-data.org. If that
 * round is already over (nothing live, finished today or still to play),
 * the next matchday is used instead.
 */
async function fetchChampionsLeagueRound(): Promise<NormalizedMatch[]> {
  const code = LEAGUE_CODES[CHAMPIONS_LEAGUE];
  const { currentMatchday } = await getStandings(CHAMPIONS_LEAGUE);
  if (currentMatchday == null) return [];

  for (const matchday of [currentMatchday, currentMatchday + 1]) {
    const matches = await fetchMatchday(code, matchday);
    const stillRelevant = matches.some(m => m.status !== 'finished' || isToday(m.utcDate));
    if (stillRelevant) {
      const range = await rangeOrNull();
      return range ? withFresherRecords(matches, range) : matches;
    }
  }
  return [];
}

/** Matches plus the competitions whose request failed (the caller keeps what it already had for those). */
export interface MatchesResult {
  matches: NormalizedMatch[];
  failedLeagueIds: string[];
}

/**
 * Current round for the given competitions (a league page asks for just its
 * own). The five leagues are chosen by pickRound; the Champions League page
 * uses its standings' current matchday.
 * Throws if all of them fail, so callers don't mistake an error for "no matches".
 */
export async function fetchCurrentMatchdays(leagueIds: string[]): Promise<MatchesResult> {
  const results = await Promise.allSettled(leagueIds.map(leagueId =>
    leagueId === CHAMPIONS_LEAGUE ? fetchChampionsLeagueRound()
    : LEAGUE_CODES[leagueId] ? fetchLeagueRound(leagueId, rangeOrNull())
    : Promise.resolve([])));
  const failed = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
  if (failed.length === results.length) {
    console.error('Failed to fetch current matchdays:', failed[0]?.reason);
    throw failed[0]?.reason ?? new Error('Failed to fetch matches');
  }
  failed.forEach(r => console.warn('[matches] one competition failed:', r.reason));
  return {
    matches: results.flatMap(r => (r.status === 'fulfilled' ? r.value : [])),
    failedLeagueIds: leagueIds.filter((_, i) => results[i].status === 'rejected'),
  };
}

/** The Champions League round for the home page: that of its earliest match that is live, to come, or finished today. */
async function fetchChampionsLeagueHomeRound(all: NormalizedMatch[]): Promise<NormalizedMatch[]> {
  const first = all
    .filter(m => m.leagueId === CHAMPIONS_LEAGUE && m.matchday != null)
    .filter(m => m.status !== 'finished' || isToday(m.utcDate))
    .sort((a, b) => kickoffMs(a) - kickoffMs(b))[0];
  if (!first) return [];
  return withFresherRecords(await fetchMatchday(LEAGUE_CODES[CHAMPIONS_LEAGUE], first.matchday as number), all);
}

/**
 * The home page's matches for all six competitions. The shared date-range list
 * (2 days ago to 7 days ahead) says which competitions have anything to show.
 * Each of those leagues then gets exactly what its own page gets (see
 * fetchLeagueRound), so both show the same round. A league with nothing in that
 * window shows no matches here; its own page shows the next round to come.
 */
export async function fetchHomeMatches(): Promise<MatchesResult> {
  const all = await fetchRangeMatches();
  const now = Date.now();

  const wanted = Object.keys(LEAGUE_CODES).filter(leagueId =>
    all.some(m => m.leagueId === leagueId &&
      (leagueId === CHAMPIONS_LEAGUE
        ? m.matchday != null && (m.status !== 'finished' || isToday(m.utcDate))
        : distanceFromNow(m, now) !== null || strayIsDue(m, now))));

  const results = await Promise.allSettled(wanted.map(leagueId =>
    leagueId === CHAMPIONS_LEAGUE ? fetchChampionsLeagueHomeRound(all) : fetchLeagueRound(leagueId, Promise.resolve(all))));
  const failed = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
  if (wanted.length > 0 && failed.length === wanted.length) throw failed[0].reason;
  // A competition that could not be fetched in full is left out rather than shown half-empty
  // (the caller keeps the earlier cards for it).
  failed.forEach(r => console.warn('[matches] one competition failed:', r.reason));
  return {
    matches: results.flatMap(r => (r.status === 'fulfilled' ? r.value : [])),
    failedLeagueIds: wanted.filter((_, i) => results[i].status === 'rejected'),
  };
}

export interface StandingsResult {
  standings: NormalizedStanding[];
  currentMatchday: number | null;
  totalMatchdays: number | null;
}

/** Fetch standings for one league. Also returns the current matchday. */
export async function fetchStandings(leagueId: string): Promise<StandingsResult> {
  try {
    const code = LEAGUE_CODES[leagueId];
    if (!code) return { standings: [], currentMatchday: null, totalMatchdays: null };

    const data = await get<{
      competition?: { numberOfAvailableSeasons?: number };
      season?: { currentMatchday?: number };
      standings: { type: string; table: Record<string, unknown>[] }[];
    }>(
      `competitions/${code}/standings`,
      { season: CURRENT_SEASON.toString() }
    );

    const table = data.standings?.find(s => s.type === 'TOTAL')?.table ?? [];
    const standings = table.map(r => {
      const team = r.team as Record<string, string>;
      return {
        position: r.position as number,
        team: normalizeTeamName(team?.name ?? '', team?.shortName),
        played: r.playedGames as number,
        won:    r.won as number,
        drawn:  r.draw as number,
        lost:   r.lost as number,
        gf:     r.goalsFor as number,
        ga:     r.goalsAgainst as number,
        gd:     r.goalDifference as number,
        points: r.points as number,
        form:   parseForm(r.form as string),
      };
    });

    const currentMatchday = (data as Record<string, unknown>).season
      ? ((data as Record<string, unknown>).season as Record<string, unknown>).currentMatchday as number | null ?? null
      : null;

    return { standings, currentMatchday, totalMatchdays: null };
  } catch (error) {
    // Re-throw so the caller can retry instead of caching an empty table.
    console.error('Failed to fetch standings for league:', leagueId, error);
    throw error;
  }
}

// One shared standings request per competition: the match strip and the league
// table both need it, so they share the answer (and a request already on its
// way) instead of each asking the server. Only successes are remembered.
const STANDINGS_TTL = 10 * 60_000;
const standingsCache = new Map<string, { data: StandingsResult; timestamp: number }>();
const standingsInFlight = new Map<string, Promise<StandingsResult>>();

export function getStandings(leagueId: string): Promise<StandingsResult> {
  const cached = standingsCache.get(leagueId);
  if (cached && Date.now() - cached.timestamp < STANDINGS_TTL) return Promise.resolve(cached.data);
  let pending = standingsInFlight.get(leagueId);
  if (!pending) {
    pending = fetchStandings(leagueId)
      .then(data => {
        standingsCache.set(leagueId, { data, timestamp: Date.now() });
        return data;
      })
      .finally(() => { standingsInFlight.delete(leagueId); });
    standingsInFlight.set(leagueId, pending);
  }
  return pending;
}

/** Fetch top scorers for one league (also includes assists). */
export async function fetchTopScorers(leagueId: string, limit = 10): Promise<NormalizedScorer[]> {
  try {
    const code = LEAGUE_CODES[leagueId];
    if (!code) return [];

    const data = await get<{ scorers: Record<string, unknown>[] }>(
      `competitions/${code}/scorers`,
      { limit: limit.toString(), season: CURRENT_SEASON.toString() }
    );

    return (data.scorers ?? []).map((s, i) => {
      const player = s.player as Record<string, string>;
      const team   = s.team   as Record<string, string>;
      return {
        rank:    i + 1,
        name:    player?.name ?? 'Unknown',
        team:    normalizeTeamName(team?.name ?? '', team?.shortName),
        goals:   (s.goals   as number) ?? 0,
        assists: (s.assists as number) ?? 0,
      };
    });
  } catch (error) {
    // Re-throw so the caller can retry instead of caching an empty list.
    console.error('Failed to fetch top scorers for league:', leagueId, error);
    throw error;
  }
}
