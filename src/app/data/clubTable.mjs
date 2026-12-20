// The Clubs table on a competition page: Top5 order, sorting and matches played.
// Plain JavaScript so the page and the tests share it. Sorting happens in the
// browser only; nothing here reads or writes an address or any storage.
//
// A row is { entry, rank }: `entry` is the club as the page builds it, `rank`
// its Top5 rank (1 = highest Top5 Score), or null when it has no score.

/** How many clubs the Clubs tab shows as cards before the table. */
export const TOP_CLUBS = 5;

const numberOrNull = value => (typeof value === 'number' && Number.isFinite(value) ? value : null);

/**
 * Clubs in Top5 order, with their Top5 rank. The scores file has already ranked
 * the clubs (its rank and list order, which use the unrounded score), so an
 * entry that carries `fileRank` is ordered and numbered by it and never by the
 * rounded score shown. Only entries without a file rank (older data) fall back to
 * highest score first, clubs without a score last, equal scores in the order given.
 */
export function top5Rows(entries) {
  const sorted = entries
    .map((entry, i) => ({ entry, i, score: numberOrNull(entry.top5Score), file: numberOrNull(entry.fileRank) }))
    .sort((a, b) => (a.file === null) - (b.file === null)
      || (a.file !== null ? a.file - b.file : (a.score === null) - (b.score === null) || (b.score ?? 0) - (a.score ?? 0))
      || a.i - b.i);
  let rank = 0;
  return sorted.map(({ entry, score, file }) => ({ entry, rank: file !== null ? file : score === null ? null : ++rank }));
}

/** Matches played, from a "won–drawn–lost" record such as "17–0–1"; null when it cannot be read. */
export function playedFromRecord(record) {
  const parts = typeof record === 'string' ? record.match(/\d+/g) : null;
  return parts && parts.length === 3 ? parts.reduce((sum, n) => sum + Number(n), 0) : null;
}

/** The two orders the table offers. The first is the start. */
export const ORDERS = ['score', 'points'];
export const DEFAULT_ORDER = 'score';

// The table's own numbers: `table` when the entry has it (rules v3.1, where `stats` is the card), else `stats`.
const stat = (entry, i) => numberOrNull((entry.table ?? entry.stats)?.[i]);

/** The league table's keys for a club: points, goal difference, goals scored (null when unknown). Stats are read by position: 0 points, 2 goals scored, 3 goals conceded. */
function tableKey(entry) {
  const points = stat(entry, 0), gf = stat(entry, 2), ga = stat(entry, 3);
  return [points, gf !== null && ga !== null ? gf - ga : null, gf];
}

/** Compares two clubs' league table keys: negative when `a` is higher in the table, 0 when equal on all three. Highest first, unknown last. */
function compareKeys(a, b) {
  for (let n = 0; n < 3; n++) {
    const [x, y] = [a[n], b[n]];
    if (x === y) continue;
    if (x === null) return 1;
    if (y === null) return -1;
    return y - x;
  }
  return 0;
}

/** Sorts items { k, i } by the league table keys; equal keys keep the order given (i). */
function byTableKeys(a, b) {
  return compareKeys(a.k, b.k) || a.i - b.i;
}

/**
 * The clubs with a league position worked out from their own numbers: points, then goal
 * difference, then goals scored (highest first; equal on all three keep the order given).
 * Used when there is no live table, or when it leaves a club out. Returns the clubs in table
 * order, each as a copy with `position` 1, 2, 3...
 */
export function withTablePositions(entries) {
  return entries
    .map((entry, i) => ({ entry, i, k: tableKey(entry) }))
    .sort(byTableKeys)
    .map(({ entry }, n) => ({ ...entry, position: n + 1 }));
}

/**
 * The live table with extra clubs filled in. The clubs of the live table keep exactly their
 * live order (it may separate clubs level on points by a tie-break the numbers do not show).
 * Each extra club (taken in the order given) is inserted at the place its points, goal difference
 * and goals scored give it among the clubs already placed: just above the first club that is
 * strictly lower on those numbers, so a club equal on all three stays above the extra one.
 * Every club then gets position 1, 2, 3... with no gaps. `live` is in live order (by its own position).
 */
export function insertIntoTable(live, extra) {
  const placed = live
    .map((entry, i) => ({ entry, i, p: numberOrNull(entry.position) }))
    .sort((a, b) => (a.p === null) - (b.p === null) || (a.p ?? 0) - (b.p ?? 0) || a.i - b.i)
    .map(x => x.entry);
  for (const club of extra) {
    const k = tableKey(club);
    const at = placed.findIndex(other => compareKeys(k, tableKey(other)) < 0);
    placed.splice(at === -1 ? placed.length : at, 0, club);
  }
  return placed.map((entry, n) => ({ ...entry, position: n + 1 }));
}

/**
 * The rows in one of the two orders. `rows` come from top5Rows() (Top5 order).
 *  - 'score': Top5 order (the file's order).
 *  - 'points': the league table. By each club's league position when every club has one
 *    (the live table's own order, which also settles any tie-break); otherwise by points,
 *    then goal difference, then goals scored, highest first, a club with no points last.
 *    Clubs still equal keep Top5 order. There is no reverse order.
 */
export function orderRows(rows, order = DEFAULT_ORDER) {
  if (order !== 'points') return [...rows];
  const positions = rows.map(r => numberOrNull(r.entry.position));
  if (rows.length > 0 && positions.every(p => p !== null)) {
    return rows.map((row, i) => ({ row, i, p: positions[i] })).sort((a, b) => a.p - b.p || a.i - b.i).map(x => x.row);
  }
  return rows
    .map((row, i) => ({ row, i, k: tableKey(row.entry) }))
    .sort(byTableKeys)
    .map(x => x.row);
}

/**
 * What the first column and the "other rank" column show for a row, in the chosen order.
 * Top5 Score order: first column the Top5 rank (with its change marker), other column the league position.
 * Points order: first column the league position (no marker), other column the Top5 rank.
 */
export function rankColumns(row, order) {
  const rank = numberOrNull(row.rank), position = numberOrNull(row.entry.position);
  return order === 'points'
    ? { first: position, other: rank, marker: false, gold: false }
    : { first: rank, other: position, marker: rank !== null, gold: rank === 1 };
}

/** What the Clubs tab shows for `count` clubs, with the table open or closed. The button exists only when there are more clubs than the cards show. */
export function clubsView(count, open) {
  const button = count > TOP_CLUBS;
  return {
    cards: Math.min(count, TOP_CLUBS),
    button,
    expanded: button && open,
    table: button && open,
    labelKey: button && open ? 'clubsTable.showTop' : 'clubsTable.showAll',
  };
}
