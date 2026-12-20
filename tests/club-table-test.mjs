// Checks the Clubs table of a competition page (src/app/data/clubTable.mjs): Top5 order,
// the two orders it offers, ties, the open and closed states, and the wording:
//   node tests/club-table-test.mjs
import { readFileSync } from 'node:fs';
import * as clubTable from '../src/app/data/clubTable.mjs';
import { DEFAULT_ORDER, ORDERS, TOP_CLUBS, clubsView, orderRows, playedFromRecord, insertIntoTable, rankColumns, top5Rows, withTablePositions } from '../src/app/data/clubTable.mjs';
import { t } from '../src/app/text/text.mjs';

let failures = 0;
const check = (label, ok) => { console.log(`${ok ? 'pass' : 'FAIL'}  ${label}`); if (!ok) failures++; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Eight clubs in an arbitrary "table" order (A first). stats: points, record, goals scored, goals conceded, clean sheets.
const club = (name, position, top5Score, points, record, gf, ga, cs) => ({
  name, position, top5Score, played: playedFromRecord(record), stats: [points, record, gf, ga, cs],
});
const table = [
  club('A', 1, 80, 30, '9–3–0', 30, 10, 6),    // goal difference +20
  club('B', 2, 90, 28, '9–1–2', 25, 12, 5),    // 28 points, +13, 25 scored
  club('C', 3, 70, 28, '8–4–0', 22, 9, 5),     // 28 points, +13, 22 scored: same difference as B, fewer scored
  club('D', 4, 60, 28, '8–4–1', 20, 10, 3),    // 28 points, +10, 20 scored
  club('E', 5, 90, 28, '8–4–2', 18, 8, 2),     // 28 points, +10, 18 scored; same Top5 Score as B
  club('F', 6, null, 19, '5–4–4', 10, 10, null), // no score; identical to G on points, difference and goals
  club('G', 7, 50, 19, '5–4–4', 10, 10, 1),
  club('H', 8, 40, null, '1–2–9', 8, 30, 0),   // no points
];
const names = rows => rows.map(r => r.entry.name).join('');
const rows = top5Rows(table);
// The same clubs with no league position known: the Points order then works the position out itself.
const noPos = list => list.map(({ position, ...c }) => c);
const bare = top5Rows(noPos(table));

// ── Top5 order and rank ────────────────────────────────────────────────────
check('Top5 order: highest score first, equal scores in table order, no score last', names(rows) === 'BEACDGHF');
check('Top5 rank is 1..n in that order; a club with no score has none', same(rows.map(r => r.rank), [1, 2, 3, 4, 5, 6, 7, null]));
check('the clubs are not changed by ordering', table.map(c => c.name).join('') === 'ABCDEFGH');

// ── The two orders ──────────────────────────────────────────────────────────
check('exactly two orders, Top5 Score first and the default', same(ORDERS, ['score', 'points']) && DEFAULT_ORDER === 'score');
check('Top5 Score order: highest first; B and E tie on 90 and keep Top5 order; no score last', names(orderRows(rows, 'score')) === 'BEACDGHF' && names(orderRows(rows)) === 'BEACDGHF');
// A 30; then the 28s: B and C level on difference (+13), B has more goals; D and E level on difference (+10), D has more goals;
// then F and G identical on all three, so Top5 order (G has a score, F has none); H has no points and is last.
check('Points order with no league positions: points, then goal difference, then goals scored; equal on all three keeps Top5 order; no points last', names(orderRows(bare, 'points')) === 'ABCDEGFH');
check('the Top5 rank follows each club into the other order', same(orderRows(bare, 'points').map(r => r.rank), [3, 1, 4, 5, 2, 6, null, 7]));
check('an unknown order falls back to Top5 order (there is no third order)', names(orderRows(rows, 'matches')) === 'BEACDGHF');
check('there is no reverse: a "points" order is the same every time', names(orderRows(orderRows(bare, 'points'), 'points')) === 'ABCDEGFH');
check('ordering keeps every club once and does not change the input', orderRows(bare, 'points').length === 8 && names(rows) === 'BEACDGHF');

// goal difference decides before goals scored: X has fewer goals but a better difference
const pair = top5Rows(noPos([club('X', 1, 60, 10, '3–1–0', 9, 2, 1), club('Y', 2, 70, 10, '3–1–0', 12, 8, 1)]));
check('goal difference comes before goals scored (X +7 beats Y +4 although Y scored more)', names(orderRows(pair, 'points')) === 'XY' && names(orderRows(pair, 'score')) === 'YX');
check('any number of stats: extra stat columns change nothing', names(orderRows(top5Rows(noPos(table).map(c => ({ ...c, stats: [...c.stats, 1, 2, 3] }))), 'points')) === 'ABCDEGFH');

// ── Equal displayed scores: rank and order come from the scores file ──────
// The file ranks on the unrounded score, so two clubs can show the same rounded score and
// still be ranked one above the other. Rank and order must follow the file, whatever order
// the live table lists the clubs in. (Real case, Champions League list: VfB Stuttgart is 19th and
// Club Brugge KV 20th, both 48.7, while the live table has Brugge, 15th, above Stuttgart, 23rd.)
const filed = (name, fileRank, top5Score, position, points, gf, ga) => ({ ...club(name, position, top5Score, points, '3–0–3', gf, ga, 1), fileRank });
const ucl = [
  filed('Sporting CP', 10, 60.3, 8, 11, 10, 6),
  filed('Aston Villa', 11, 60.3, 10, 10, 13, 8),
  filed('Club Brugge KV', 20, 48.7, 15, 9, 12, 12),   // table position 15, file rank 20
  filed('VfB Stuttgart', 19, 48.7, 23, 7, 7, 7),      // table position 23, file rank 19
  filed('Lille', 18, 44.9, 27, 7, 7, 11),
];
const uclRows = top5Rows(ucl);
check('Stuttgart (file rank 19) is above Club Brugge (20) although both show 48.7 and the table lists Brugge first',
  uclRows.map(r => r.entry.name).join('|') === 'Sporting CP|Aston Villa|Lille|VfB Stuttgart|Club Brugge KV');
check('their ranks are the file\'s ranks (19 and 20), not recomputed', same(uclRows.map(r => r.rank), [10, 11, 18, 19, 20]));
check('the same in the other order of the input', same(top5Rows([...ucl].reverse()).map(r => [r.entry.name, r.rank]), uclRows.map(r => [r.entry.name, r.rank])));
check('the Top5 Score order is the file order', same(orderRows(uclRows, 'score').map(r => r.rank), [10, 11, 18, 19, 20]));
check('Points order keeps each club\'s file rank (Brugge 9 points above Stuttgart 7 and Lille 7; Stuttgart ahead of Lille on goal difference)',
  same(orderRows(uclRows, 'points').map(r => [r.entry.name, r.rank]), [['Sporting CP', 10], ['Aston Villa', 11], ['Club Brugge KV', 20], ['VfB Stuttgart', 19], ['Lille', 18]]));
check('Points order: two clubs equal on points, difference and goals keep the file order (Stuttgart before Brugge)',
  same(orderRows(top5Rows(noPos([filed('Club Brugge KV', 20, 48.7, 15, 9, 7, 7), filed('VfB Stuttgart', 19, 48.7, 23, 9, 7, 7)])), 'points').map(r => r.entry.name), ['VfB Stuttgart', 'Club Brugge KV']));
// La Liga: Levante (16th) and Celta Vigo (17th) both show 39.9.
const liga = top5Rows([filed('Celta Vigo', 17, 39.9, 12, 13, 13, 15), filed('Levante', 16, 39.9, 16, 11, 12, 20)]);
check('La Liga pair on 39.9: Levante 16th above Celta Vigo 17th, as in the file', same(liga.map(r => [r.entry.name, r.rank]), [['Levante', 16], ['Celta Vigo', 17]]));
check('file ranks are kept even when a club of the list is missing from the table (no renumbering)', same(top5Rows([filed('X', 3, 70, 1, 5, 1, 0), filed('Y', 5, 60, 2, 4, 1, 0)]).map(r => r.rank), [3, 5]));

// The real scores file, when given (SCORES_FILE=path/to/scores.json): every list, clubs shuffled, must come back in the file's order and rank.
if (process.env.SCORES_FILE) {
  const file = JSON.parse(readFileSync(process.env.SCORES_FILE, 'utf8'));
  for (const [list, entries] of Object.entries(file.categories.club)) {
    const clubs = entries.map(e => ({ name: e.name, top5Score: e.score, fileRank: e.rank, stats: [e.stats?.points ?? null, e.stats?.wonDrawnLost ?? null, e.stats?.goalsScored ?? null, e.stats?.goalsConceded ?? null, null] }));
    const shuffled = clubs.map((c, i) => ({ c, k: (i * 7919) % 101 })).sort((a, b) => a.k - b.k).map(x => x.c);
    const out = top5Rows(shuffled);
    check(`real file, ${list}: ${entries.length} clubs come back in the file's order with the file's ranks`, same(out.map(r => [r.entry.name, r.rank]), entries.map(e => [e.name, e.rank])));
  }
}

// ── The first column and the "other rank" column, in both orders ───────────
// Real positions (the live table's) differ from the points/goal-difference order here on purpose:
// C is 2nd in the live table (a tie-break), B 3rd. The Points order follows the live positions.
const live = [
  filed('Alpha', 3, 70, 2, 30, 20, 10),   // Top5 rank 3, league position 2
  filed('Beta', 1, 90, 3, 30, 20, 10),    // Top5 rank 1, league position 3 (level with Alpha: live tie-break)
  filed('Gamma', 2, 80, 1, 33, 25, 10),   // Top5 rank 2, league position 1
  filed('Delta', 4, 60, 4, 20, 10, 12),
];
const liveRows = top5Rows(live);
const firstCol = (list, order) => orderRows(list, order).map(r => rankColumns(r, order).first);
const otherCol = (list, order) => orderRows(list, order).map(r => rankColumns(r, order).other);
check('Top5 Score order: first column is the Top5 rank 1, 2, 3, 4 and the other column the league position', same(orderRows(liveRows, 'score').map(r => r.entry.name), ['Beta', 'Gamma', 'Alpha', 'Delta']) && same(firstCol(liveRows, 'score'), [1, 2, 3, 4]) && same(otherCol(liveRows, 'score'), [3, 1, 2, 4]));
check('Points order: first column is the league position 1, 2, 3, 4 and the other column the Top5 rank', same(orderRows(liveRows, 'points').map(r => r.entry.name), ['Gamma', 'Alpha', 'Beta', 'Delta']) && same(firstCol(liveRows, 'points'), [1, 2, 3, 4]) && same(otherCol(liveRows, 'points'), [2, 3, 1, 4]));
check('only the Top5 Score order has the change marker and the gold outline (on Top5 rank 1)', rankColumns(liveRows[0], 'score').marker && rankColumns(liveRows[0], 'score').gold && !rankColumns(liveRows[0], 'points').marker && !rankColumns(liveRows[0], 'points').gold && !rankColumns(liveRows[1], 'score').gold);
check('a club with no score has no Top5 rank in either column, but keeps its league position', (() => {
  const r = top5Rows([filed('P', 1, 50, 1, 9, 1, 0), { ...filed('Q', 2, null, 2, 3, 1, 1), fileRank: null }]);
  return same(r.map(x => x.entry.name), ['P', 'Q']) && rankColumns(r[1], 'score').first === null && rankColumns(r[1], 'score').other === 2 && rankColumns(r[1], 'points').first === 2 && rankColumns(r[1], 'points').other === null;
})());
check('ties on the displayed score still follow the file in both orders (Stuttgart 19, Brugge 20)', same(firstCol(uclRows, 'score'), [10, 11, 18, 19, 20]) && same(orderRows(uclRows, 'points').map(r => [r.entry.name, rankColumns(r, 'points').first, rankColumns(r, 'points').other]), [['Sporting CP', 8, 10], ['Aston Villa', 10, 11], ['Club Brugge KV', 15, 20], ['VfB Stuttgart', 23, 19], ['Lille', 27, 18]]));

// ── League position worked out from the file (no live table, or a club the live table leaves out) ──
const fromFile = [
  filed('Live A', 4, 70, 1, 30, 20, 10),
  filed('Live B', 2, 80, 2, 28, 22, 10),
  { ...filed('Left out', 1, 90, null, 29, 30, 10), position: undefined },   // the live table does not list this club
  filed('Live C', 3, 75, 3, 20, 10, 10),
];
const placed = withTablePositions(fromFile);
check('positions from the file: points, then goal difference, then goals scored; every club gets one', same(placed.map(c => [c.name, c.position]), [['Live A', 1], ['Left out', 2], ['Live B', 3], ['Live C', 4]]));
check('equal points, difference and goals keep the order given', same(withTablePositions([filed('M', 1, 50, null, 9, 5, 5), filed('N', 2, 50, null, 9, 5, 5)]).map(c => [c.name, c.position]), [['M', 1], ['N', 2]]));
check('no points: placed last', withTablePositions([filed('M', 1, 50, null, null, 5, 5), filed('N', 2, 50, null, 3, 1, 5)]).map(c => c.name).join() === 'N,M');
check('a club filled in from the file appears in both orders with its position and Top5 rank', (() => {
  const r = top5Rows(placed);
  const byPoints = orderRows(r, 'points');
  return same(byPoints.map(x => rankColumns(x, 'points').first), [1, 2, 3, 4]) && byPoints[1].entry.name === 'Left out' && rankColumns(byPoints[1], 'points').other === 1
    && same(orderRows(r, 'score').map(x => rankColumns(x, 'score').first), [1, 2, 3, 4]) && orderRows(r, 'score')[0].entry.name === 'Left out' && rankColumns(orderRows(r, 'score')[0], 'score').other === 2;
})());

// ── A club missing from the live table: live order always wins ─────────────
// La Liga case: Alavés and Espanyol are level on points; the live table puts Alavés above Espanyol
// (a tie-break) although Espanyol has the better goal difference. "Missing" is not in the live table at all.
const liveTable = [
  filed('Leader', 1, 90, 1, 40, 30, 10),
  filed('Alavés', 4, 60, 2, 30, 15, 15),      // 30 points, difference 0, live position 2
  filed('Espanyol', 5, 55, 3, 30, 20, 10),    // 30 points, difference +10, live position 3
  filed('Low', 6, 40, 4, 10, 5, 20),
];
const missing = filed('Missing', 3, 70, null, 30, 25, 20);   // 30 points, difference +5: between Espanyol (+10) and Alavés (0) by the numbers
const merged = insertIntoTable(liveTable, [{ ...missing, position: undefined }]);
check('live order wins: Alavés stays above Espanyol, although the numbers would put Espanyol first', merged.map(c => c.name).join() === 'Leader,Missing,Alavés,Espanyol,Low' && merged.findIndex(c => c.name === 'Alavés') < merged.findIndex(c => c.name === 'Espanyol'));
check('the missing club is inserted once, just above the first club lower than it on the numbers (Alavés: 30 points, difference 0)', merged.filter(c => c.name === 'Missing').length === 1 && merged.map(c => c.name).join() === 'Leader,Missing,Alavés,Espanyol,Low');
check('positions are 1, 2, 3... with no gaps or repeats', same(merged.map(c => c.position), [1, 2, 3, 4, 5]));
check('live clubs keep their relative order whatever the missing club is', [missing, filed('Missing', 3, 70, null, 5, 1, 1), filed('Missing', 3, 70, null, 99, 9, 0)].every(m => {
  const names = insertIntoTable(liveTable, [m]).map(c => c.name).filter(n => n !== 'Missing').join();
  return names === 'Leader,Alavés,Espanyol,Low';
}));
check('a missing club better than everyone goes first, worse than everyone last, equal to a live club on all three goes below that club', insertIntoTable(liveTable, [filed('Missing', 3, 70, null, 99, 9, 0)])[0].name === 'Missing' && insertIntoTable(liveTable, [filed('Missing', 3, 70, null, 1, 0, 9)]).at(-1).name === 'Missing' && insertIntoTable(liveTable, [filed('Missing', 3, 70, null, 10, 5, 20)]).map(c => c.name).join() === 'Leader,Alavés,Espanyol,Low,Missing');
check('two missing clubs are both placed, once each, with no gaps', (() => {
  const r = insertIntoTable(liveTable, [missing, filed('Gone', 2, 80, null, 5, 1, 1)]);
  return r.length === 6 && same(r.map(c => c.position), [1, 2, 3, 4, 5, 6]) && r.map(c => c.name).join() === 'Leader,Missing,Alavés,Espanyol,Low,Gone' && new Set(r.map(c => c.name)).size === 6;
})());
check('through the Points order: first column 1..n and Alavés above Espanyol; Top5 order unchanged', (() => {
  const r = top5Rows(merged);
  const pts = orderRows(r, 'points');
  return same(pts.map(x => rankColumns(x, 'points').first), [1, 2, 3, 4, 5]) && pts.map(x => x.entry.name).join() === 'Leader,Missing,Alavés,Espanyol,Low'
    && same(orderRows(r, 'score').map(x => rankColumns(x, 'score').first), [1, 3, 4, 5, 6]);
})());

// ── No header is a sort control ─────────────────────────────────────────────
const exported = Object.keys(clubTable).sort().join();
check('the module offers no per-column sorting', !/sort|nextSort|ariaSort|firstDirection/i.test(exported.replace('orderRows', '')));
const view = readFileSync(new URL('../src/app/components/top5/shared.tsx', import.meta.url), 'utf8');
const tableCode = view.slice(view.indexOf('export function CategoryTable'));
const head = tableCode.slice(tableCode.indexOf('<thead>'), tableCode.indexOf('</thead>'));
check('table headers have no button, aria-sort or arrow', head.length > 0 && !/<button|aria-sort|<SortHeader|▲|▼|onClick/.test(head) && !/aria-sort/.test(view));
const control = view.slice(view.indexOf('function OrderControl'), view.indexOf('export function CategoryTable'));
check('the first column header names what it shows in each order, and the other-rank header follows the order', /order === 'points' \? 'table\.tablePosition' : 'table\.top5Rank'/.test(head) && /order === 'points' \? 'table\.top5Rank' : 'table\.position'/.test(head));
check('the order control is two buttons with aria-pressed, 44 px tall, and no address or storage', (control.match(/<button/g) ?? []).length === 1 && /aria-pressed=\{on\}/.test(control) && /min-h-\[44px\]/.test(control) && !/location|history|localStorage|sessionStorage|navigate/.test(view));

// ── Open and closed ─────────────────────────────────────────────────────────
const closed = clubsView(20, false);
check('closed (the start): five cards, the button says "show all", no table', closed.cards === 5 && closed.button && !closed.expanded && !closed.table && closed.labelKey === 'clubsTable.showAll');
const open = clubsView(20, true);
check('open: the same five cards, the button says "show top 5", the table is shown', open.cards === 5 && open.button && open.expanded && open.table && open.labelKey === 'clubsTable.showTop');
check('pressing again closes it', clubsView(20, false).table === false && TOP_CLUBS === 5);
check('six clubs is enough for the button', clubsView(6, false).button && clubsView(6, true).table);
for (const n of [0, 3, 5]) check(`${n} clubs: no button, no table, even if "open"`, !clubsView(n, false).button && !clubsView(n, true).table && !clubsView(n, true).expanded && clubsView(n, true).cards === n);

// ── Matches played ──────────────────────────────────────────────────────────
check('matches played from a record; unreadable gives none', playedFromRecord('17–0–1') === 18 && playedFromRecord('6-0-0') === 6 && playedFromRecord(null) === null && playedFromRecord('x') === null);

// ── Wording ─────────────────────────────────────────────────────────────────
const en = (k, p = { count: 20 }) => t(k, p, 'en');
const es = (k, p = { count: 20 }) => t(k, p, 'es');
check('wording of the two rank columns', en('table.top5Rank') === 'Top5 rank' && en('table.tablePosition') === 'Table position' && es('table.top5Rank') === 'Lugar Top5' && es('table.tablePosition') === 'Posición en la tabla' && es('table.position') === 'Posición');
check('English wording', en('clubsTable.showAll') === 'Show all 20 clubs' && en('clubsTable.showTop') === 'Show top 5 only' && en('table.position') === 'Position' && en('table.matches') === 'Matches' && en('table.orderBy') === 'Order by' && en('common.topScore') === 'Top5 Score' && en('table.orderPoints') === 'Points');
check('Spanish wording', es('clubsTable.showAll') === 'Ver los 20 clubes' && es('clubsTable.showTop') === 'Ver solo los 5 mejores' && es('table.position') === 'Posición' && es('table.matches') === 'Partidos' && es('table.orderBy') === 'Ordenar por' && es('common.topScore') === 'Top5 Score' && es('table.orderPoints') === 'Puntos');

if (failures) { console.error(`${failures} check(s) failed`); process.exit(1); }
console.log('all club table checks passed');
