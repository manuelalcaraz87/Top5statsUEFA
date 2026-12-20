// Checks the Clubs table of a competition page (src/app/data/clubTable.mjs): Top5 order,
// sorting by every column both ways, ties, the open and closed states, and the wording:
//   node tests/club-table-test.mjs
import { DEFAULT_SORT, TOP_CLUBS, ariaSort, clubsView, firstDirection, nextSort, playedFromRecord, sortRows, sortValue, top5Rows } from '../src/app/data/clubTable.mjs';
import { t } from '../src/app/text/text.mjs';

let failures = 0;
const check = (label, ok) => { console.log(`${ok ? 'pass' : 'FAIL'}  ${label}`); if (!ok) failures++; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Eight clubs, in league-table order (A first). Scores are not in table order, and B and E tie on score.
const club = (name, position, top5Score, points, record, gf, ga, cs) => ({
  name, position, top5Score, played: playedFromRecord(record), stats: [points, record, gf, ga, cs],
});
const table = [
  club('A', 1, 80, 30, '9–3–0', 30, 10, 6),
  club('B', 2, 90, 28, '9–1–2', 25, 12, 5),
  club('C', 3, 70, 28, '8–4–0', 22, 12, 5),   // same points, same goals against and clean sheets as B
  club('D', 4, 60, 20, '6–2–3', 18, 15, 3),
  club('E', 5, 90, 19, '5–4–3', 20, 15, 2),   // same Top5 Score as B (B is first in table order)
  club('F', 6, null, 15, '4–3–5', 14, 16, null),  // no score
  club('G', 7, 50, 12, '3–3–5', 10, 20, 1),
  club('H', 8, 40, 5, '1–2–9', 8, 30, 0),
];
const names = rows => rows.map(r => r.entry.name).join('');
const rows = top5Rows(table);

// ── Top5 order and rank ────────────────────────────────────────────────────
check('Top5 order: highest score first, equal scores in table order, no score last', names(rows) === 'BEACDGHF');
check('Top5 rank is 1..n in that order; a club with no score has none', same(rows.map(r => r.rank), [1, 2, 3, 4, 5, 6, 7, null]));
check('the table order is not changed by top5Rows', table.map(c => c.name).join('') === 'ABCDEFGH');
check('default: Top5 Score, highest first', same(DEFAULT_SORT, { key: 'score', direction: 'desc' }) && names(sortRows(rows)) === 'BEACDGHF');

// ── Every column, both directions, ties keep Top5 order ────────────────────
// Top5 order is B E A C D G H F. Equal numbers always list the club higher in
// that order first, whichever way the column is sorted; F has no number in some columns.
const order = (key, direction) => names(sortRows(rows, { key, direction }));
const column = (label, key, highest, lowest) =>
  check(`${label}: highest first ${highest}, lowest first ${lowest}`, order(key, 'desc') === highest && order(key, 'asc') === lowest);

column('Top5 Score (B and E tie on 90; F has none and is last both ways)', 'score', 'BEACDGHF', 'HGDCABEF');
column('league position (no ties)', 'position', 'HGFEDCBA', 'ABCDEFGH');
column('matches (12 for A B C E F H, 11 for D G)', 'matches', 'BEACHFDG', 'DGBEACHF');
column('points (B and C tie on 28)', 'stat0', 'ABCDEFGH', 'HGFEDBCA');
column('won–drawn–lost, sorted by wins (A and B tie on 9)', 'stat1', 'BACDEFGH', 'HGFEDCBA');
column('goals scored (no ties)', 'stat2', 'ABCEDFGH', 'HGFDECBA');
column('goals conceded (B and C tie on 12, D and E on 15)', 'stat3', 'HGFEDBCA', 'ABCEDFGH');
column('clean sheets (F has none and is last both ways; B and C tie on 5)', 'stat4', 'ABCDEGHF', 'HGEDBCAF');

// ── Opposite directions are exact reverses, apart from ties and missing numbers ─
for (const key of ['position', 'stat0', 'stat2']) {
  const up = sortRows(rows, { key, direction: 'asc' }).map(r => sortValue(r.entry, key));
  const down = sortRows(rows, { key, direction: 'desc' }).map(r => sortValue(r.entry, key));
  check(`${key}: values rise one way and fall the other`, same(up, [...up].sort((a, b) => a - b)) && same(down, [...down].sort((a, b) => b - a)));
}

// ── What a press does ───────────────────────────────────────────────────────
check('first press on a column: highest first (league position: 1 first)', nextSort(DEFAULT_SORT, 'stat0').direction === 'desc' && nextSort(DEFAULT_SORT, 'position').direction === 'asc' && firstDirection('matches') === 'desc');
check('pressing the active column reverses it, and again reverses back', same(nextSort(DEFAULT_SORT, 'score'), { key: 'score', direction: 'asc' }) && same(nextSort(nextSort(DEFAULT_SORT, 'score'), 'score'), DEFAULT_SORT));
check('aria-sort: the active column says which way, the others "none"', ariaSort(DEFAULT_SORT, 'score') === 'descending' && ariaSort({ key: 'stat0', direction: 'asc' }, 'stat0') === 'ascending' && ariaSort(DEFAULT_SORT, 'stat0') === 'none');

// ── Numbers read from the data ─────────────────────────────────────────────
check('matches played from a record; unreadable gives none', playedFromRecord('17–0–1') === 18 && playedFromRecord('6-0-0') === 6 && playedFromRecord(null) === null && playedFromRecord('x') === null);
check('a column nobody has a number in leaves the order as it was', same(sortRows(rows, { key: 'stat9', direction: 'desc' }).map(r => r.rank), rows.map(r => r.rank)));
check('any number of stats: a sixth stat column sorts too', names(sortRows(top5Rows(table.map((c, i) => ({ ...c, stats: [...c.stats, 10 - i] }))), { key: 'stat5', direction: 'desc' })) === 'ABCDEFGH');
check('sorting does not change the clubs themselves', rows.every(r => r.entry === table.find(c => c.name === r.entry.name)) && names(rows) === 'BEACDGHF');

// ── Open and closed ─────────────────────────────────────────────────────────
const closed = clubsView(20, false);
check('closed (the start): five cards, the button says "show all", no table', closed.cards === 5 && closed.button && !closed.expanded && !closed.table && closed.labelKey === 'clubsTable.showAll');
const open = clubsView(20, true);
check('open: the same five cards, the button says "show top 5", the table is shown and the button says so', open.cards === 5 && open.button && open.expanded && open.table && open.labelKey === 'clubsTable.showTop');
check('pressing again closes it', clubsView(20, false).table === false && TOP_CLUBS === 5);
check('six clubs is enough for the button', clubsView(6, false).button && clubsView(6, true).table);
for (const n of [0, 3, 5]) check(`${n} clubs: no button, no table, even if "open"`, !clubsView(n, false).button && !clubsView(n, true).table && !clubsView(n, true).expanded && clubsView(n, true).cards === n);

// ── Wording ─────────────────────────────────────────────────────────────────
const en = k => t(k, { count: 20 }, 'en');
const es = k => t(k, { count: 20 }, 'es');
check('English wording', en('clubsTable.showAll') === 'Show all 20 clubs' && en('clubsTable.showTop') === 'Show top 5 only' && en('table.position') === 'Position' && en('table.matches') === 'Matches');
check('Spanish wording', es('clubsTable.showAll') === 'Ver los 20 clubes' && es('clubsTable.showTop') === 'Ver solo los 5 mejores' && es('table.position') === 'Posición' && es('table.matches') === 'Partidos');

if (failures) { console.error(`${failures} check(s) failed`); process.exit(1); }
console.log('all club table checks passed');
