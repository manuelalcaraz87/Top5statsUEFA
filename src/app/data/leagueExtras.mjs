// The league pages' movers and season race: which rows they show. Plain JavaScript, shared by the app, the plain pages
// written at build time and the tests. Nothing here is calculated beyond subtracting two ranks the files give.

/** Movers are looked for among this many of the current list. */
export const MOVERS_TOP = 20;
/** At most this many rises and this many falls. */
export const MOVERS_PER_SIDE = 3;
/** A latest match counts when it kicked off within this many days of the newest one of the competition (its latest round). */
export const ROUND_DAYS = 4;
/** The season race draws the current top five. */
export const RACE_TOP = 5;

const DAY_MS = 24 * 60 * 60 * 1000;
const kickoffOf = entry => Date.parse(entry?.change?.matchKickoff ?? '');

/** The newest match any of these entries changed by (milliseconds), or null. */
export function newestKickoff(entries) {
  const times = entries.map(kickoffOf).filter(Number.isFinite);
  return times.length ? Math.max(...times) : null;
}

/**
 * The biggest rises and falls among the current top 20 of one list: "corrections are not moves".
 * `change.rankBefore` is the rank in the same list, worked out from today's data with only the matches that kicked off
 * before the entry's own latest match; so a corrected or re-published figure is on both sides and cannot show as a move.
 * A row counts only when that player or club played a match in between:
 *  - its latest match is in the competition's latest round (within ROUND_DAYS of the newest kick-off), and
 *  - a player played in it (`change.played`; a club always plays its own match).
 * A row that was not ranked before has no rank to move from and is left out.
 * Returns { rises, falls } of { entry, rank, before, places }, or null when nothing qualifies.
 */
export function moversOf(list, { players, newest }) {
  if (newest === null) return null;
  const moved = [];
  for (const entry of list.slice(0, MOVERS_TOP)) {
    const change = entry.change;
    const kickoff = kickoffOf(entry);
    if (!change || !Number.isFinite(kickoff) || newest - kickoff > ROUND_DAYS * DAY_MS) continue;
    if (players ? change.played !== true : change.played === false) continue;
    const before = change.rankBefore;
    if (typeof before !== 'number' || before === entry.rank) continue;
    moved.push({ entry, rank: entry.rank, before, places: before - entry.rank });
  }
  const side = up => moved.filter(m => (up ? m.places > 0 : m.places < 0))
    .sort((a, b) => Math.abs(b.places) - Math.abs(a.places) || a.rank - b.rank)
    .slice(0, MOVERS_PER_SIDE);
  const rises = side(true), falls = side(false);
  return rises.length || falls.length ? { rises, falls } : null;
}

/**
 * The movers of one list of the scores file. `category` is the file's key (club, striker, ...), `view` its list (spain, ...).
 * `through` is the newest match of the competition, taken from its club list.
 */
export function moversFromFile(scores, category, view) {
  const list = scores?.categories?.[category]?.[view] ?? [];
  const newest = newestKickoff([...(scores?.categories?.club?.[view] ?? []), ...list]);
  const found = moversOf(list, { players: category !== 'club', newest });
  return found ? { ...found, through: new Date(newest).toISOString() } : null;
}

/** The Top5 Score history of one view in a player's or club's page file: [[day, score or null], ...]; empty when there is none. */
export function raceHistory(file, category, view) {
  const entry = category === 'club' ? file?.views?.[view] : file?.views?.[view]?.[category];
  return entry?.history ?? [];
}

/** The race as a table: one row per day any of the histories has, in day order, with each one's score that day (null: none). */
export function raceRows(histories) {
  const days = [...new Set(histories.flatMap(h => h.map(([day]) => day)))].sort();
  const maps = histories.map(h => new Map(h));
  return days.map(day => ({ day, scores: maps.map(m => m.get(day) ?? null) }));
}
