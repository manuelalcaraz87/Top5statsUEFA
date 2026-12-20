// The Clubs table on a competition page: Top5 order, sorting and matches played.
// Plain JavaScript so the page and the tests share it. Sorting happens in the
// browser only; nothing here reads or writes an address or any storage.
//
// A row is { entry, rank }: `entry` is the club as the page builds it, `rank`
// its Top5 rank (1 = highest Top5 Score), or null when it has no score.
// A column is named by a key: 'score', 'position', 'matches' or 'stat0', 'stat1'...
// (one per stat the table has, in the table's order; there is no fixed count).

export const DEFAULT_SORT = { key: 'score', direction: 'desc' };

/** How many clubs the Clubs tab shows as cards before the table. */
export const TOP_CLUBS = 5;

const numberOrNull = value => (typeof value === 'number' && Number.isFinite(value) ? value : null);

/** Clubs in Top5 order (highest score first; clubs without a score last; equal scores keep the order given), with their Top5 rank. */
export function top5Rows(entries) {
  const sorted = entries
    .map((entry, i) => ({ entry, i, score: numberOrNull(entry.top5Score) }))
    .sort((a, b) => (a.score === null) - (b.score === null) || (b.score ?? 0) - (a.score ?? 0) || a.i - b.i);
  let rank = 0;
  return sorted.map(({ entry, score }) => ({ entry, rank: score === null ? null : ++rank }));
}

/** Matches played, from a "won–drawn–lost" record such as "17–0–1"; null when it cannot be read. */
export function playedFromRecord(record) {
  const parts = typeof record === 'string' ? record.match(/\d+/g) : null;
  return parts && parts.length === 3 ? parts.reduce((sum, n) => sum + Number(n), 0) : null;
}

/** The number a stat cell is sorted by: the number itself, or for a "won–drawn–lost" record the wins; null when there is none. */
function statNumber(value) {
  if (typeof value === 'number') return numberOrNull(value);
  if (typeof value !== 'string') return null;
  const record = value.match(/^\s*(\d+)\D+\d+\D+\d+\s*$/);
  if (record) return Number(record[1]);
  return value.trim() === '' ? null : numberOrNull(Number(value));
}

/** The number a row is sorted by in this column, or null when it has none. */
export function sortValue(entry, key) {
  if (key === 'score') return numberOrNull(entry.top5Score);
  if (key === 'position') return numberOrNull(entry.position);
  if (key === 'matches') return numberOrNull(entry.played);
  const stat = /^stat(\d+)$/.exec(key);
  return stat ? statNumber(entry.stats?.[Number(stat[1])]) : null;
}

/** The direction a column starts in: league position from 1 upwards, every other column highest first. */
export function firstDirection(key) {
  return key === 'position' ? 'asc' : 'desc';
}

/** The sort after pressing a column header: the same column reverses, another column starts in its first direction. */
export function nextSort(current, key) {
  if (current.key === key) return { key, direction: current.direction === 'desc' ? 'asc' : 'desc' };
  return { key, direction: firstDirection(key) };
}

/**
 * The rows in the chosen order. A club with no number in the column goes last
 * in either direction. Equal numbers keep Top5 order (best Top5 rank first),
 * whichever way the column is sorted. `rows` come from top5Rows().
 */
export function sortRows(rows, sort = DEFAULT_SORT) {
  const sign = sort.direction === 'asc' ? 1 : -1;
  return rows
    .map((row, i) => ({ row, i, value: sortValue(row.entry, sort.key) }))
    .sort((a, b) => (a.value === null) - (b.value === null) || (a.value === null ? 0 : sign * (a.value - b.value)) || a.i - b.i)
    .map(x => x.row);
}

/** The aria-sort value for a column header. */
export function ariaSort(sort, key) {
  if (sort.key !== key) return 'none';
  return sort.direction === 'asc' ? 'ascending' : 'descending';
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
