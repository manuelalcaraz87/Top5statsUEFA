// The player page's rules that need no screen: which role is the main one,
// which competition view is chosen, how a match's numbers become chart values,
// and the three-letter code of an opponent. Plain JavaScript so Node tests can
// import it (tests/player-page-test.mjs).

import { LEAGUE_ADDRESSES } from './addresses.mjs';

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
 * Returns { kind, bars: [{ match, value, num?, den?, running }], total, skipped }
 * where `running` is the running total (count) or the season's running percentage so far,
 * `total` is the last running value (null with no bars), and `skipped` counts matches left out.
 */
export function buildSeries(matches, metric) {
  const bars = [];
  let sum = 0;
  let numSum = 0;
  let denSum = 0;
  let skipped = 0;
  for (const match of matches) {
    const read = metric.read(match);
    if (metric.kind === 'count') {
      if (read === null) { skipped++; continue; }
      sum += read;
      bars.push({ match, value: read, running: sum });
    } else {
      if (read === null || read.den <= 0) { skipped++; continue; }
      numSum += read.num;
      denSum += read.den;
      bars.push({ match, value: (100 * read.num) / read.den, num: read.num, den: read.den, running: (100 * numSum) / denSum });
    }
  }
  return { kind: metric.kind, bars, total: bars.length ? bars[bars.length - 1].running : null, skipped };
}

// ── The score history ───────────────────────────────────────────────────────

const DAY = 86_400_000;
export const dayMs = day => Date.parse(`${day}T00:00:00Z`);

/**
 * The stepped line of a history ([[day, score], ...], null score = not ranked from that day).
 * Returns { segments: [{ points: [{ t, score }, ...], until }], points: [...], start, end } with times in ms (UTC).
 * Each segment is a run of ranked days; the line holds a score until the next change
 * and then until `until`: the day a null begins a gap, or `end` for the last run. A null leaves a gap.
 * `end` is at least the last day in the history; `lastDay` (a day string) can push it later.
 */
export function stepSeries(history, lastDay) {
  const points = history.map(([day, score]) => ({ t: dayMs(day), score }));
  const times = points.map(p => p.t);
  if (lastDay) times.push(dayMs(lastDay));
  if (!times.length) return { segments: [], points: [], start: 0, end: 0 };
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
  return { segments, points: points.filter(p => p.score !== null), start, end };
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
