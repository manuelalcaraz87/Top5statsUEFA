// The movers block of a competition's page: the biggest rises and falls in rank over the latest round.
//
// One baseline for everyone: the ranking just before the first match of the latest round's window, compared with the
// ranking now. That earlier ranking is read from each page file's score history, which the data job rebuilds on
// today's data, so a corrected statistic can never show up as a move. Only those who played in the window are listed.
//
// The histories hold scores to one decimal, not ranks. A "before" rank is stated only when it is certain: nobody else
// had the same score on that day (so no two "before" ranks in a block can ever be the same). When someone whose
// earlier rank is not certain could belong on a side, that whole side is left out: it would not be the biggest moves.
//
// There is no block for creators: the data publishes no creator history for a defender or goalkeeper who is outside
// today's creator top 20, so how many stood above a creator on an earlier day cannot be known.
//
// Plain JavaScript (types in movers.d.ts): worked out at build time by scripts/make-pages.mjs, for the app
// (data-derived/movers.json) and for the plain pages.

import { formatDayMonthUtc } from '../text/format.mjs';

export const MOVERS_FILE = 'data-derived/movers.json';
export const MOVERS_TOP = 20;
export const MOVERS_PER_SIDE = 3;
/** A round's matches fall on the day of the newest one and at most this many days before it. */
export const ROUND_DAYS = 4;
export const MOVERS_CATEGORIES = ['club', 'striker', 'defender', 'goalkeeper'];
export const MOVERS_VIEWS = ['england', 'spain', 'italy', 'germany', 'france', 'champions-league'];

const DAY_MS = 86400000;
const dayOf = iso => iso.slice(0, 10);
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

/** The block's one line: which days' matches it is about. `textOf(key, values)` reads the wording file. */
export function moversNote(language, { from, to }, textOf) {
  const date = day => formatDayMonthUtc(language, Date.parse(`${day}T12:00:00Z`));
  if (from === to) return textOf('movers.noteDay', { date: date(to) });
  let first = date(from);
  let last = date(to);
  // Within one month the month is written once: "Dec 19 to 21", "19 al 21 dic".
  if (from.slice(0, 7) === to.slice(0, 7)) {
    if (/^\d/.test(first)) first = String(Number(from.slice(8)));
    else last = String(Number(to.slice(8)));
  }
  return textOf('movers.note', { from: first, to: last });
}

/** The latest round's first and last day, from every match of the competition. null with no match. */
export function roundWindow(kickoffs) {
  const days = kickoffs.map(dayOf).sort();
  if (days.length === 0) return null;
  const to = days.at(-1);
  return { from: days.find(d => d >= addDays(to, -ROUND_DAYS)), to };
}

/** The score a history held on a day: the last point on or before it. null: not ranked then. */
export function scoreOn(history, day) {
  let score = null;
  for (const [d, s] of history ?? []) { if (d > day) break; score = s; }
  return score;
}

/**
 * The two sides of one list. `entries`: the list as ranked now. `before`: Map addressName -> score on the baseline day,
 * for everyone ranked then. `played(entry)`: did they play in the window. null when neither side can be shown.
 */
export function moversOf(entries, before, played) {
  const scores = [...before.values()];
  const exact = [];
  const unsure = [];
  for (const entry of (entries ?? []).slice(0, MOVERS_TOP)) {
    const score = before.get(entry.addressName);
    if (score === undefined || !played(entry)) continue; // not ranked then (so no move), or did not play
    const best = 1 + scores.filter(s => s > score).length;
    const worst = scores.filter(s => s >= score).length;
    if (best === worst) exact.push({ name: entry.name, addressName: entry.addressName, club: entry.club ?? null, rank: entry.rank, before: best });
    else unsure.push({ rank: entry.rank, best, worst });
  }
  const side = direction => {
    const places = m => (m.before - m.rank) * direction;
    const shown = exact.filter(m => places(m) > 0).sort((a, b) => places(b) - places(a) || a.rank - b.rank).slice(0, MOVERS_PER_SIDE);
    const least = shown.length === MOVERS_PER_SIDE ? places(shown.at(-1)) : 1;
    const hidden = unsure.some(u => (direction > 0 ? u.worst - u.rank : u.rank - u.best) >= least);
    return hidden ? [] : shown;
  };
  const rises = side(1);
  const falls = side(-1);
  return rises.length || falls.length ? { rises, falls } : null;
}

/**
 * Every competition's blocks. `data` is the fetched site data (scripts/read-site-data.mjs). A list is left out when a
 * history it needs is missing, or disagrees with the scores file's own "before" score for the round's first kickoff.
 */
export function deriveMovers(data) {
  const clubs = data.clubsIndex.clubs;
  const matches = clubs.flatMap(c => data.readClubMatches(c.addressName)?.matches ?? []);
  const views = {};
  for (const view of MOVERS_VIEWS) {
    const inView = matches.filter(m => m.views.includes(view));
    const round = roundWindow(inView.map(m => m.kickoff));
    if (!round) continue;
    const inRound = m => m.views.includes(view) && dayOf(m.kickoff) >= round.from;
    const firstKickoff = inView.map(m => m.kickoff).filter(k => dayOf(k) >= round.from).sort()[0];
    const baseline = addDays(round.from, -1);
    const lists = {};
    for (const category of MOVERS_CATEGORIES) {
      const club = category === 'club';
      const entries = data.scores.categories[category]?.[view];
      if (!entries?.length) continue;
      const before = new Map();
      for (const { addressName } of club ? clubs : data.playersIndex.players) {
        const file = club ? data.readClub(addressName) : data.readPlayer(addressName);
        const history = club ? file?.views?.[view]?.history : file?.views?.[view]?.[category]?.history;
        const score = scoreOn(history, baseline);
        if (score !== null) before.set(addressName, score);
      }
      const disagrees = entries.slice(0, MOVERS_TOP).some(e => e.change?.matchKickoff === firstKickoff
        && typeof e.change.scoreBefore === 'number' && e.change.scoreBefore !== before.get(e.addressName));
      if (disagrees) continue;
      const played = entry => {
        const log = club ? data.readClubMatches(entry.addressName) : data.readPlayerMatches(entry.addressName);
        return (log?.matches ?? []).some(m => inRound(m) && (club || m.minutes > 0));
      };
      const found = moversOf(entries, before, played);
      if (found) lists[category] = found;
    }
    views[view] = { from: round.from, to: round.to, categories: lists };
  }
  return { v: 1, generatedAt: data.scores.generatedAt, views };
}
