// The movers block of a competition's page: the biggest rises and falls in rank, and who is new to the ranking.
//
// Everything comes from movers.json, published next to scores.json by the same run: for each view and list, the window
// of matches (from, to) and for each entry of the top 20 who played in it, the rank now and the rank before (null: not
// ranked before). The site works out no baseline of its own. Names come from the site's indexes, by id.
//
// Plain JavaScript (types in movers.d.ts), shared by the app and the plain pages so that both state the same movers.

import { formatDayMonthUtc } from '../text/format.mjs';

export const MOVERS_FILE = 'data/movers.json';
export const MOVERS_PER_SIDE = 3;

/**
 * The block of one list, or null when there is nothing to show. `file`: movers.json as read (anything). `generatedAt`:
 * of the scores file on screen; a movers file made from other scores is not used. `index`: Map id -> index entry.
 */
export function moversBlock(file, generatedAt, view, category, index) {
  if (!generatedAt || file?.generatedAt !== generatedAt) return null;
  const round = file.views?.[view];
  const entries = round?.lists?.[category];
  if (!round?.from || !round.to || !Array.isArray(entries)) return null;
  const known = entries.flatMap(({ rank, id, rankBefore }) => {
    const found = index.get(id);
    return found ? [{ name: found.name, addressName: found.addressName, club: found.club ?? null, rank, before: rankBefore ?? null }] : [];
  });
  const side = direction => {
    const places = m => (m.before - m.rank) * direction;
    return known.filter(m => m.before !== null && places(m) > 0).sort((a, b) => places(b) - places(a) || a.rank - b.rank).slice(0, MOVERS_PER_SIDE);
  };
  const rises = side(1);
  const falls = side(-1);
  const added = known.filter(m => m.before === null).sort((a, b) => a.rank - b.rank);
  return rises.length || falls.length || added.length ? { from: round.from, to: round.to, rises, falls, added } : null;
}

/** The block's dates line, from the UTC days of the window. `textOf(key, values)` reads the wording file. */
export function moversNote(language, { from, to }, textOf) {
  // Day then month in both languages ("19 Dec", "19 dic").
  const date = iso => (language === 'es'
    ? formatDayMonthUtc(language, Date.parse(iso))
    : `${new Date(iso).getUTCDate()} ${new Date(iso).toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' })}`);
  if (from.slice(0, 10) === to.slice(0, 10)) return textOf('movers.noteDay', { date: date(to) });
  return textOf('movers.note', { from: date(from), to: date(to) });
}
