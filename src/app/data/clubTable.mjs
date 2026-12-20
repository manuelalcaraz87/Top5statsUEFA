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

const stat = (entry, i) => numberOrNull(entry.stats?.[i]);

/**
 * The rows in one of the two orders. `rows` come from top5Rows() (Top5 order).
 *  - 'score': Top5 order, highest Top5 Score first (clubs with no score last).
 *  - 'points': the league table: points, then goal difference, then goals scored,
 *    each highest first. A club with no points goes last. Clubs equal on all three
 *    keep Top5 order. There is no reverse order.
 * Stats are read by position: 0 points, 2 goals scored, 3 goals conceded.
 */
export function orderRows(rows, order = DEFAULT_ORDER) {
  if (order !== 'points') return [...rows];
  const key = ({ entry }) => {
    const points = stat(entry, 0), gf = stat(entry, 2), ga = stat(entry, 3);
    return [points, gf !== null && ga !== null ? gf - ga : null, gf];
  };
  return rows
    .map((row, i) => ({ row, i, k: key(row) }))
    .sort((a, b) => {
      for (let n = 0; n < 3; n++) {
        const [x, y] = [a.k[n], b.k[n]];
        if (x === y) continue;
        if (x === null) return 1;
        if (y === null) return -1;
        return y - x;
      }
      return a.i - b.i;
    })
    .map(x => x.row);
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
