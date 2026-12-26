// The player page's rules that need no screen: which role is the main one,
// which competition view is chosen, how a match's numbers become chart values,
// and the three-letter code of an opponent. Plain JavaScript so Node tests can
// import it (tests/player-page-test.mjs).

import { LEAGUE_ADDRESSES } from './addresses.mjs';
import { CARD_KEYS, cardStatKeys } from './statsV31.mjs';

/** The file's views, in the order the page lists them. "overall" is all competitions. */
export const VIEWS = ['overall', 'england', 'spain', 'italy', 'germany', 'france', 'champions-league'];

const VIEW_LEAGUE_CODE = {
  england: 'epl', spain: 'la-liga', italy: 'serie-a', germany: 'bundesliga', france: 'ligue-1', 'champions-league': 'ucl',
};

/** The league code (epl, ucl ...) of a view; null for "overall". */
export function leagueCodeOfView(view) {
  return VIEW_LEAGUE_CODE[view] ?? null;
}

/** The word used for a view in the address (?c=serie-a); '' for "overall". */
export function viewSlug(view) {
  const code = leagueCodeOfView(view);
  return code ? LEAGUE_ADDRESSES.find(l => l.code === code).slug : '';
}

/** The view a ?c= word names, if he has that view; otherwise "overall". */
export function viewFromParam(param, available) {
  const view = VIEWS.find(v => v !== 'overall' && viewSlug(v) === param);
  return view && available.includes(view) ? view : 'overall';
}

/** F striker, D defender, G goalkeeper; M or no position creator. */
export function mainCategory(position) {
  if (position === 'F') return 'striker';
  if (position === 'D') return 'defender';
  if (position === 'G') return 'goalkeeper';
  return 'creator';
}

/** The tab id of the lists (strikers ...) for a file category (striker ...). */
export const TAB_OF_CATEGORY = { striker: 'strikers', creator: 'creators', defender: 'defenders', goalkeeper: 'goalkeepers' };

/** The file category (striker ...) of a list's tab id (strikers ...). */
export const CATEGORY_OF_TAB = { strikers: 'striker', creators: 'creator', defenders: 'defender', goalkeepers: 'goalkeeper' };

/** The roles in the order the page lists them. */
export const ROLE_ORDER = ['striker', 'creator', 'defender', 'goalkeeper'];

/** The roles a player file has an entry for, in any competition, in the page's order. */
export function rolesOf(file) {
  return ROLE_ORDER.filter(r => Object.values(file.views).some(roles => roles && roles[r]));
}

/** The role the page opens on: his main role, or (if he has no entry as that) the first role he has. */
export function defaultRole(position, roles) {
  const main = mainCategory(position);
  return roles.length === 0 || roles.includes(main) ? main : roles[0];
}

/** The view the page opens on: the one the ?c= word names if he has it, otherwise "all competitions", otherwise his first view. */
export function chosenView(param, views) {
  const wanted = viewFromParam(param, views);
  return views.includes(wanted) ? wanted : views[0];
}

/**
 * The season stat tiles of the page for one role and view: { entry, source, keys, stats }.
 * `source` is the entry's current numbers, or its last ranked ones; with no entry in this view the tiles are the
 * stats worked out from his matches of the view (`viewMatches`). `v31` is true for rules v3.1 and newer.
 */
export function seasonStats(file, role, view, viewMatches, v31) {
  const entry = file.views[view]?.[role] ?? null;
  const source = entry ? (entry.ranked ? entry : entry.lastRanked) : null;
  const workedOut = workedOutStats(role, viewMatches, v31 ? CARD_KEYS[role] : undefined);
  const keys = v31
    ? (source ? cardStatKeys(role, source.stats) : cardStatKeys(role, null).filter(k => k in workedOut))
    : source ? STAT_KEYS[role] : STAT_KEYS[role].filter(k => k in workedOut);
  return { entry, source, keys, stats: source ? source.stats : workedOut };
}

/** The role a ?r= word names, if he has that role; otherwise the default role. */
export function roleFromParam(param, position, roles) {
  return roles.includes(param) ? param : defaultRole(position, roles);
}

/**
 * The competition buttons: every view his page file has an entry in, plus every
 * competition (not "all competitions") with at least one match in his match file.
 */
export function viewsOf(file, matches) {
  const fromMatches = new Set((matches ?? []).flatMap(m => m.views));
  return VIEWS.filter(v => (file.views[v] && ROLE_ORDER.some(r => file.views[v][r])) || (v !== 'overall' && fromMatches.has(v)));
}

/**
 * Why a view has no entry for the chosen role: null when it has one; { type: 'otherRole', role } when he is
 * ranked (or was) as another role there (a ranked one is preferred); { type: 'minutes' } when he has no entry of any role there.
 */
export function noEntryReason(file, view, role) {
  const roles = file.views[view] ?? {};
  if (roles[role]) return null;
  const others = ROLE_ORDER.filter(r => roles[r]);
  const other = others.find(r => roles[r].ranked) ?? others[0];
  return other ? { type: 'otherRole', role: other } : { type: 'minutes' };
}

/** The address search of a player page: ?c= for a competition and ?r= for a role other than the default; '' for neither. */
export function pageSearch(view, role, fallbackRole) {
  const parts = [];
  if (viewSlug(view)) parts.push(`c=${viewSlug(view)}`);
  if (role && role !== fallbackRole) parts.push(`r=${role}`);
  return parts.length ? `?${parts.join('&')}` : '';
}

/** The address search of a link to a player from a list of a category (a tab id: strikers ...). */
export function roleLinkSearch(tabId) {
  const role = CATEGORY_OF_TAB[tabId];
  return role ? `?r=${role}` : '';
}

/** The five season stats of each category, in the order of the lists' columns. */
export const STAT_KEYS = {
  striker: ['goals', 'minutesPerGoal', 'shotsOnTarget', 'assists', 'minutesPlayed'],
  creator: ['assists', 'keyPasses', 'passAccuracyPct', 'successfulDribbles', 'minutesPlayed'],
  defender: ['tackles', 'interceptions', 'duelsWonPct', 'blocks', 'teamCleanSheets'],
  goalkeeper: ['saves', 'savePct', 'cleanSheets', 'goalsConcededPerMatch', 'matchesPlayed'],
};

// ── The per-match numbers ───────────────────────────────────────────────────
// kind "count": the bar is that match's number and the line is the running total.
// kind "percent": the bar is that match's percentage (num of den) and the line is
// the season's running percentage.

const count = (id, read) => ({ id, kind: 'count', read });
const percent = (id, read) => ({ id, kind: 'percent', read });
const stat = key => m => (typeof m.stats?.[key] === 'number' ? m.stats[key] : null);
const minutes = m => (typeof m.minutes === 'number' ? m.minutes : null);
const ratio = (numKey, denKey) => m => {
  const num = m.stats?.[numKey];
  const den = m.stats?.[denKey];
  return typeof num === 'number' && typeof den === 'number' ? { num, den } : null;
};

/** The chart buttons after "Top5 Score", by role. */
export const METRICS = {
  striker: [count('goals', stat('goals')), count('shotsOnTarget', stat('shotsOnTarget')), count('assists', stat('assists')), count('keyPasses', stat('keyPasses')), count('minutes', minutes)],
  creator: [count('assists', stat('assists')), count('keyPasses', stat('keyPasses')), count('dribbles', stat('successfulDribbles')), percent('passAccuracy', ratio('accuratePasses', 'totalPasses')), count('minutes', minutes)],
  defender: [count('tackles', stat('tackles')), count('interceptions', stat('interceptions')), percent('duelsWonPct', ratio('duelsWon', 'duelsTotal')), count('blocks', stat('blocks')), count('teamCleanSheets', stat('teamCleanSheet')), count('minutes', minutes)],
  goalkeeper: [
    count('saves', stat('saves')),
    percent('savePct', m => {
      if (m.stats?.twoGoalkeepers) return null; // two goalkeepers played: the match is left out
      const saves = m.stats?.saves;
      const conceded = m.stats?.goalsConceded;
      return typeof saves === 'number' && typeof conceded === 'number' ? { num: saves, den: saves + conceded } : null;
    }),
    count('goalsConceded', stat('goalsConceded')),
    count('cleanSheets', stat('cleanSheet')),
    count('minutes', minutes),
  ],
};

// A club's chart buttons after "Top5 Score": one bar per match, from the club's own match list.
const clubNumber = key => m => (typeof m[key] === 'number' ? m[key] : null);
METRICS.club = [
  count('points', clubNumber('points')),
  count('goalDifference', m => (typeof m.goalsFor === 'number' && typeof m.goalsAgainst === 'number' ? m.goalsFor - m.goalsAgainst : null)),
  count('goalsScored', clubNumber('goalsFor')),
  count('goalsConceded', clubNumber('goalsAgainst')),
];

/** The numbers shown in the matches table, by role (minutes have a column of their own). */
export const TABLE_METRICS = {
  striker: ['goals', 'shotsOnTarget', 'assists', 'keyPasses'],
  creator: ['assists', 'keyPasses', 'dribbles', 'passAccuracy'],
  defender: ['tackles', 'interceptions', 'duelsWonPct', 'blocks', 'teamCleanSheets'],
  goalkeeper: ['saves', 'savePct', 'goalsConceded', 'cleanSheets'],
};

// The season stat cards that can be worked out from a match list: counts, minutes,
// and percentages from their two counts. (Minutes per goal and goals conceded per
// match are not among them.) Season stat key -> chart metric id.
const WORKED_OUT = {
  goals: 'goals', shotsOnTarget: 'shotsOnTarget', assists: 'assists', keyPasses: 'keyPasses', minutesPlayed: 'minutes',
  successfulDribbles: 'dribbles', passAccuracyPct: 'passAccuracy',
  tackles: 'tackles', interceptions: 'interceptions', duelsWonPct: 'duelsWonPct', blocks: 'blocks', teamCleanSheets: 'teamCleanSheets',
  saves: 'saves', savePct: 'savePct', cleanSheets: 'cleanSheets',
  goalsConceded: 'goalsConceded',
};

/**
 * The season stats of a role that can be worked out from a player's own matches
 * (never the "did not play" rows): { statKey: number }, only for the keys that can be.
 * A percentage is one decimal. A match with no figure for a stat is left out of it.
 */
export function workedOutStats(role, matches, keys = STAT_KEYS[role]) {
  const played = matches.filter(m => !m.didNotPlay);
  const out = {};
  for (const key of keys) {
    if (key === 'tacklesInterceptions') {
      // Rules v3.1 shows tackles + interceptions together: the two totals of his matches added.
      const total = id => buildSeries(played, METRICS[role].find(m => m.id === id)).total;
      const [tackles, interceptions] = [total('tackles'), total('interceptions')];
      if (tackles !== null && interceptions !== null) out[key] = tackles + interceptions;
      continue;
    }
    if (key === 'matchesPlayed') {
      if (played.length) out[key] = played.length;
      continue;
    }
    const metric = METRICS[role].find(m => m.id === WORKED_OUT[key]);
    if (!metric) continue;
    const { total } = buildSeries(played, metric);
    if (total === null) continue;
    out[key] = metric.kind === 'percent' ? Math.round(total * 10) / 10 : total;
  }
  return out;
}

/** Category is a player role or "club". */
export function metricsFor(category) {
  return METRICS[category] ?? [];
}

/** The matches of one view, oldest first (the file already is; this keeps it so). */
export function matchesOfView(matches, view) {
  return matches.filter(m => m.views.includes(view)).sort((a, b) => new Date(a.kickoff) - new Date(b.kickoff));
}

/**
 * One metric over a list of matches (oldest first): a bar per match that has a
 * value, and the running line.
 * Returns { kind, bars: [{ match, value, num?, den?, running, counted }], total, skipped }
 * where `running` is the running total (count) or the season's running percentage so far,
 * `total` is the last running value (null with no bars), and `skipped` counts matches left out.
 * A "did not play" row (match.didNotPlay) is an empty slot: value null, the line carries on level.
 * `options.counts(match)` false means the match is drawn but not added to the running figure
 * (a club's Champions League matches next to its league total).
 */
export function buildSeries(matches, metric, options = {}) {
  const bars = [];
  let sum = 0;
  let numSum = 0;
  let denSum = 0;
  let skipped = 0;
  let running = null; // the line's last value
  for (const match of matches) {
    if (match.didNotPlay) { bars.push({ match, value: null, running, counted: false }); continue; }
    const read = metric.read(match);
    const counted = options.counts ? options.counts(match) : true;
    if (metric.kind === 'count') {
      if (read === null) { skipped++; continue; }
      if (counted) sum += read;
      running = counted ? sum : (running ?? 0);
      bars.push({ match, value: read, running, counted });
    } else {
      if (read === null || read.den <= 0) { skipped++; continue; }
      if (counted) { numSum += read.num; denSum += read.den; }
      running = denSum > 0 ? (100 * numSum) / denSum : running;
      bars.push({ match, value: (100 * read.num) / read.den, num: read.num, den: read.den, running, counted });
    }
  }
  const last = [...bars].reverse().find(b => b.running !== null);
  return { kind: metric.kind, bars, total: last ? last.running : null, skipped };
}

// ── "Did not play" rows ─────────────────────────────────────────────────────

const matchKey = m => `${m.kickoff}|${m.opponent.addressName}`;

/**
 * A player's matches of a view with a "did not play" row for each match of his
 * club that is missing from his file, from his first appearance for the club on.
 * A match of his counts as an appearance for the club when its kick-off and
 * opponent match a club match. `all` is his whole match file, `inView` the
 * matches of the chosen view (oldest first), `clubMatches` the club's whole list
 * and `view` the chosen view. With no club list, or no appearance for the club,
 * it returns `inView` as it is. The result is oldest first.
 */
export function withDidNotPlay(all, inView, clubMatches, view) {
  if (!clubMatches || clubMatches.length === 0) return inView;
  const clubKeys = new Set(clubMatches.map(matchKey));
  const times = all.filter(m => clubKeys.has(matchKey(m))).map(m => Date.parse(m.kickoff));
  if (times.length === 0) return inView;
  const first = Math.min(...times);
  const have = new Set(all.map(matchKey));
  const inChosenView = view === 'overall' ? clubMatches : clubMatches.filter(c => c.views.includes(view));
  const missing = inChosenView
    .filter(c => Date.parse(c.kickoff) >= first && !have.has(matchKey(c)))
    .map(c => ({
      kickoff: c.kickoff, competition: c.competition, views: ['overall', c.competition], opponent: c.opponent, home: c.home,
      goalsFor: c.goalsFor, goalsAgainst: c.goalsAgainst, minutes: 0, stats: {}, didNotPlay: true,
    }));
  return [...inView, ...missing].sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff));
}

// ── The score history ───────────────────────────────────────────────────────

const DAY = 86_400_000;
export const dayMs = day => Date.parse(`${day}T00:00:00Z`);

/**
 * The stepped line of a history ([[day, score], ...], null score = not ranked from that day).
 * Returns { segments: [{ points: [{ t, score }, ...], until }], points: [...], gaps, start, end } with times in ms (UTC).
 * `gaps` is one { from, to, score } per null stretch that follows a score: from the day the null
 * begins to the next ranked day (or `end`), at the last score before it.
 * Each segment is a run of ranked days; the line holds a score until the next change
 * and then until `until`: the day a null begins a gap, or `end` for the last run. A null leaves a gap.
 * `end` is at least the last day in the history; `lastDay` (a day string) can push it later.
 */
export function stepSeries(history, lastDay) {
  const points = history.map(([day, score]) => ({ t: dayMs(day), score }));
  const times = points.map(p => p.t);
  if (lastDay) times.push(dayMs(lastDay));
  if (!times.length) return { segments: [], points: [], gaps: [], start: 0, end: 0 };
  const first = new Date(Math.min(...times));
  const start = Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1);
  const end = Math.max(...times) + 3 * DAY;
  const segments = [];
  let run = null;
  for (const p of points) {
    if (p.score === null) { if (run) run.until = p.t; run = null; continue; }
    if (!run) { run = { points: [], until: end }; segments.push(run); }
    run.points.push(p);
  }
  const gaps = [];
  segments.forEach((run, i) => {
    if (run.until === end) return;
    const next = segments[i + 1];
    gaps.push({ from: run.until, to: next ? next.points[0].t : end, score: run.points[run.points.length - 1].score });
  });
  return { segments, points: points.filter(p => p.score !== null), gaps, start, end };
}

/**
 * The vertical scales of a bar chart that may go below zero. `ranges` is one
 * { min, max } per series (the bars, the running line). Returns, per series, the
 * lowest and highest value of its scale, chosen so that zero sits at the same
 * height on every series. With nothing below zero every scale runs from 0 up
 * to the series' highest value (at least 1).
 */
export function sharedZeroScales(ranges) {
  const spans = ranges.map(r => ({ lo: Math.min(0, r.min), hi: Math.max(1, r.max) }));
  const below = Math.max(...spans.map(s => -s.lo / (s.hi - s.lo)));
  return spans.map(s => ({ min: below > 0 ? -(below / (1 - below)) * s.hi : 0, max: s.hi }));
}

/** The first day of each month inside [start, end], as ms (UTC). */
export function monthStarts(start, end) {
  const out = [];
  const d = new Date(start);
  let y = d.getUTCFullYear();
  let m = d.getUTCMonth();
  for (;;) {
    const t = Date.UTC(y, m, 1);
    if (t > end) break;
    if (t >= start) out.push(t);
    m++;
    if (m > 11) { m = 0; y++; }
  }
  return out;
}

// ── Opponent codes ──────────────────────────────────────────────────────────

/** "Real Madrid" -> "RMA", "Paris Saint Germain" -> "PSG", "Lyon" -> "LYO". */
export function threeLetterCode(name) {
  const plain = name.normalize('NFD').replace(/[̀-ͯ]/g, '');
  const words = plain.split(/[^A-Za-z]+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  if (words.length === 2) return (words[0][0] + words[1].slice(0, 2)).toUpperCase();
  return words.slice(0, 3).map(w => w[0]).join('').toUpperCase();
}

/** A darker shade of a #rrggbb colour (factor 0-1; 0.6 keeps 60% of each channel). */
export function darken(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const channel = shift => Math.round(((n >> shift) & 255) * factor).toString(16).padStart(2, '0');
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}
