// A stand-in for the live-data server (the small Express proxy in server/), for the headless checks.
// It answers the same addresses the site asks for, with football-data.org-shaped answers after a delay, so a page can be
// measured without any key, any internet or the real server:
//   /api/fd/matches?...                       matches in a date range (all six competitions)
//   /api/fd/competitions/<code>/matches       a whole season, or one matchday (?matchday=)
//   /api/fd/competitions/<code>/standings     the league table
//   /api/live                                 API-Football's live list (nothing live)
//   /api/match/<id>                           one match's details (none)
//
// The clubs and their order come from the site's own scores file (dist/data/scores.json), so the names are real. The
// round, the dates and the table numbers are made up for the test, anchored on today: one round finished yesterday
// and the next one coming in five days. They are only ever shown to the test page, never to a visitor.
//
// Scenarios (the second argument of startStandIn):
//   normal  a full round for every competition
//   empty   no match in the date range, so every competition says "no matches"
//   error   every request fails with 503 (the "No current data" state)
//   state:<name>  one Champions League match in that state (see STATES), with both clubs spelled the provider's way;
//                 state:names serves a match for every pair of PROVIDER_CLUBS, to check the names the site shows for them
import http from 'node:http';
import { readFileSync } from 'node:fs';

const CODES = { PD: ['spain', 'La Liga'], PL: ['england', 'Premier League'], SA: ['italy', 'Serie A'], BL1: ['germany', 'Bundesliga'], FL1: ['france', 'Ligue 1'], CL: ['champions-league', 'Champions League'] };
const DAY = 86_400_000;

function clubsOf(scores, list) {
  return (scores.categories.club[list] ?? []).map(e => e.name);
}

/** The scores file of a built site: the clubs of every competition, in the file's order. */
function readClubs(dataDir) {
  const scores = JSON.parse(readFileSync(dataDir + 'scores.json', 'utf8'));
  const clubs = {};
  for (const [code, [list]] of Object.entries(CODES)) clubs[code] = clubsOf(scores, list);
  return clubs;
}

function team(name, id) { return { id, name, shortName: name, tla: name.slice(0, 3).toUpperCase() }; }

/** Two rounds of a competition: matchday `round` finished yesterday, `round + 1` still to come in five days. */
function roundsOf(code, clubs, now) {
  const [, name] = CODES[code];
  const out = [];
  const perRound = Math.floor(clubs.length / 2);
  const round = code === 'CL' ? 6 : 18;
  let id = (Object.keys(CODES).indexOf(code) + 1) * 100_000;
  for (const [offset, matchday] of [[-1, round], [5, round + 1]]) {
    for (let i = 0; i < perRound; i++) {
      const finished = offset < 0;
      const kickoff = new Date(now + offset * DAY + (i % 4) * 3_600_000);
      kickoff.setUTCMinutes(0, 0, 0);
      const home = clubs[(i * 2 + matchday) % clubs.length];
      const away = clubs[(i * 2 + 1 + matchday * 3) % clubs.length];
      if (home === away) continue;
      out.push({
        id: id++, utcDate: kickoff.toISOString(), status: finished ? 'FINISHED' : 'TIMED', matchday, lastUpdated: new Date(now - 3_600_000).toISOString(),
        competition: { code, name },
        homeTeam: team(home, 1000 + i), awayTeam: team(away, 2000 + i),
        score: { fullTime: finished ? { home: (i * 3) % 4, away: (i * 5) % 3 } : { home: null, away: null } },
      });
    }
  }
  return out;
}

function standingsOf(clubs, spellings = {}) {
  const table = clubs.map((file, i) => {
    const name = spellings[file] ?? file; // the live feed may spell a club its own way ("Man City")
    const played = 17, won = Math.max(2, 13 - Math.floor(i / 2)), draw = 3, lost = played - won - draw;
    return {
      position: i + 1, team: team(name, 3000 + i), playedGames: played, won, draw, lost,
      points: won * 3 + draw, goalsFor: 30 - i, goalsAgainst: 10 + i, goalDifference: 20 - 2 * i,
      form: ['W', 'W', 'D', 'L', 'W'].join(','),
    };
  });
  return table;
}

/** Clubs the way football-data.org spells them (name, shortName), with the name the site must show. */
export const PROVIDER_CLUBS = [
  ['Borussia Mönchengladbach', "M'gladbach", 'Borussia Mönchengladbach'],
  ['RC Deportivo La Coruña', 'Deportivo', 'Deportivo La Coruña'],
  ['Paris Saint-Germain FC', 'PSG', 'Paris Saint-Germain'],
  ['Real Racing Club de Santander', 'Santander', 'Racing Santander'],
  ['FC Internazionale Milano', 'Inter', 'Inter'],
  ['Club Atlético de Madrid', 'Atleti', 'Atlético Madrid'],
];

const goals = (home, away) => ({ home, away });
const MINUTE = 60_000;
/** Each state as the provider would send it. `at`: kick-off, from now. */
export const STATES = {
  live: { status: 'IN_PLAY', at: -40 * MINUTE, minute: 38, score: { duration: 'REGULAR', fullTime: goals(2, 1) } },
  halfTime: { status: 'PAUSED', at: -50 * MINUTE, minute: 45, score: { duration: 'REGULAR', fullTime: goals(1, 1) } },
  extraTime: { status: 'EXTRA_TIME', at: -125 * MINUTE, minute: 104, score: { duration: 'EXTRA_TIME', fullTime: goals(2, 2) } },
  penalties: { status: 'PENALTY_SHOOTOUT', at: -150 * MINUTE, score: { duration: 'PENALTY_SHOOTOUT', fullTime: goals(5, 4), regularTime: goals(1, 1), extraTime: goals(0, 0), penalties: goals(4, 3) } },
  fullTime: { status: 'FINISHED', at: -150 * MINUTE, score: { duration: 'PENALTY_SHOOTOUT', fullTime: goals(7, 6), regularTime: goals(1, 1), extraTime: goals(0, 0), penalties: goals(6, 5) } },
  fullTimePlain: { status: 'FINISHED', at: -150 * MINUTE, score: { duration: 'REGULAR', fullTime: goals(3, 0) } },
  notStarted: { status: 'TIMED', at: 2 * DAY },
  timeToBeConfirmed: { status: 'SCHEDULED', at: 3 * DAY },
  postponed: { status: 'POSTPONED', at: 1 * DAY },
  suspended: { status: 'SUSPENDED', at: -40 * MINUTE },
  cancelled: { status: 'CANCELLED', at: 1 * DAY },
  awaitingScore: { status: 'TIMED', at: -30 * MINUTE },
};

function stateMatches(name, now) {
  const side = ([full, short], id) => ({ id, name: full, shortName: short, tla: short.slice(0, 3).toUpperCase() });
  const pairs = name === 'names' ? [[0, 1], [2, 3], [4, 5]] : [[0, 1]];
  const state = name === 'names' ? STATES.notStarted : STATES[name];
  if (!state) throw new Error('stand-in: unknown state ' + name);
  // A finished match only counts on the day it was played, so it never slips back to yesterday.
  const startOfToday = new Date(now).setHours(0, 0, 0, 0);
  const kickoff = state.status === 'FINISHED' ? Math.max(startOfToday + MINUTE, now + state.at) : now + state.at;
  return pairs.map(([h, a], i) => ({
    id: 900_000 + i, utcDate: new Date(kickoff).toISOString(), status: state.status, matchday: 7, lastUpdated: new Date(now - MINUTE).toISOString(),
    ...(state.minute ? { minute: state.minute } : {}),
    competition: { code: 'CL', name: 'Champions League' },
    homeTeam: side(PROVIDER_CLUBS[h], 1000 + i), awayTeam: side(PROVIDER_CLUBS[a], 2000 + i),
    score: state.score ?? { duration: 'REGULAR', fullTime: goals(null, null) },
  }));
}

/** Starts the stand-in on `port` (0 = any free port). Resolves to { url, close }. */
/** `spellings`: { 'Manchester City': 'Man City' } makes the league tables spell those clubs the way the real feed does. */
export async function startStandIn({ dataDir, delayMs = 1200, scenario = 'normal', port = 0, spellings = {} }) {
  const clubs = readClubs(dataDir);
  const now = Date.now();
  const all = scenario.startsWith('state:') ? stateMatches(scenario.slice(6), now) : Object.keys(CODES).flatMap(code => roundsOf(code, clubs[code], now));
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    const headers = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' };
    const send = (status, body) => setTimeout(() => { res.writeHead(status, headers); res.end(JSON.stringify(body)); }, delayMs);
    if (req.method === 'OPTIONS') { res.writeHead(204, { ...headers, 'access-control-allow-headers': '*' }); res.end(); return; }
    if (scenario === 'error') return send(503, { error: 'stand-in: error scenario' });
    let m;
    if (url.pathname === '/api/live') return send(200, { available: true, matches: [] });
    if ((m = url.pathname.match(/^\/api\/match\/\d+$/))) return send(404, { error: 'no details' });
    if (url.pathname === '/api/fd/matches') {
      if (scenario === 'empty') return send(200, { matches: [] });
      const from = new Date(url.searchParams.get('dateFrom') + 'T00:00:00Z').getTime();
      const to = new Date(url.searchParams.get('dateTo') + 'T23:59:59Z').getTime();
      return send(200, { matches: all.filter(x => { const t = new Date(x.utcDate).getTime(); return t >= from && t <= to; }) });
    }
    if ((m = url.pathname.match(/^\/api\/fd\/competitions\/(\w+)\/matches$/))) {
      const own = scenario === 'empty' ? [] : all.filter(x => x.competition.code === m[1]);
      const day = url.searchParams.get('matchday');
      return send(200, { matches: day ? own.filter(x => x.matchday === Number(day)) : own });
    }
    if ((m = url.pathname.match(/^\/api\/fd\/competitions\/(\w+)\/standings$/))) {
      const code = m[1];
      return send(200, { season: { currentMatchday: code === 'CL' ? 7 : 19 }, standings: [{ type: 'TOTAL', table: standingsOf(clubs[code] ?? [], spellings) }] });
    }
    send(404, { error: 'stand-in: unknown address ' + url.pathname });
  });
  await new Promise(ok => server.listen(port, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}
