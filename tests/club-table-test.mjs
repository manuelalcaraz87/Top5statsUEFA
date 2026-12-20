// Checks the Clubs table of a competition page (src/app/data/clubTable.mjs): Top5 order,
// the two orders it offers, ties, the open and closed states, and the wording:
//   node tests/club-table-test.mjs
import { readFileSync } from 'node:fs';
import * as clubTable from '../src/app/data/clubTable.mjs';
import { DEFAULT_ORDER, ORDERS, TOP_CLUBS, clubsView, orderRows, playedFromRecord, top5Rows } from '../src/app/data/clubTable.mjs';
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

// ── Top5 order and rank ────────────────────────────────────────────────────
check('Top5 order: highest score first, equal scores in table order, no score last', names(rows) === 'BEACDGHF');
check('Top5 rank is 1..n in that order; a club with no score has none', same(rows.map(r => r.rank), [1, 2, 3, 4, 5, 6, 7, null]));
check('the clubs are not changed by ordering', table.map(c => c.name).join('') === 'ABCDEFGH');

// ── The two orders ──────────────────────────────────────────────────────────
check('exactly two orders, Top5 Score first and the default', same(ORDERS, ['score', 'points']) && DEFAULT_ORDER === 'score');
check('Top5 Score order: highest first; B and E tie on 90 and keep Top5 order; no score last', names(orderRows(rows, 'score')) === 'BEACDGHF' && names(orderRows(rows)) === 'BEACDGHF');
// A 30; then the 28s: B and C level on difference (+13), B has more goals; D and E level on difference (+10), D has more goals;
// then F and G identical on all three, so Top5 order (G has a score, F has none); H has no points and is last.
check('Points order: points, then goal difference, then goals scored; equal on all three keeps Top5 order; no points last', names(orderRows(rows, 'points')) === 'ABCDEGFH');
check('the Top5 rank follows each club into the other order', same(orderRows(rows, 'points').map(r => r.rank), [3, 1, 4, 5, 2, 6, null, 7]));
check('an unknown order falls back to Top5 order (there is no third order)', names(orderRows(rows, 'matches')) === 'BEACDGHF');
check('there is no reverse: a "points" order is the same every time', names(orderRows(orderRows(rows, 'points'), 'points')) === 'ABCDEGFH');
check('ordering keeps every club once and does not change the input', orderRows(rows, 'points').length === 8 && names(rows) === 'BEACDGHF');

// goal difference decides before goals scored: X has fewer goals but a better difference
const pair = top5Rows([club('X', 1, 60, 10, '3–1–0', 9, 2, 1), club('Y', 2, 70, 10, '3–1–0', 12, 8, 1)]);
check('goal difference comes before goals scored (X +7 beats Y +4 although Y scored more)', names(orderRows(pair, 'points')) === 'XY' && names(orderRows(pair, 'score')) === 'YX');
check('any number of stats: extra stat columns change nothing', names(orderRows(top5Rows(table.map(c => ({ ...c, stats: [...c.stats, 1, 2, 3] }))), 'points')) === 'ABCDEGFH');

// ── No header is a sort control ─────────────────────────────────────────────
const exported = Object.keys(clubTable).sort().join();
check('the module offers no per-column sorting', !/sort|nextSort|ariaSort|firstDirection/i.test(exported.replace('orderRows', '')));
const view = readFileSync(new URL('../src/app/components/top5/shared.tsx', import.meta.url), 'utf8');
const tableCode = view.slice(view.indexOf('export function CategoryTable'));
const head = tableCode.slice(tableCode.indexOf('<thead>'), tableCode.indexOf('</thead>'));
check('table headers have no button, aria-sort or arrow', head.length > 0 && !/<button|aria-sort|<SortHeader|▲|▼|onClick/.test(head) && !/aria-sort/.test(view));
const control = view.slice(view.indexOf('function OrderControl'), view.indexOf('export function CategoryTable'));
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
check('English wording', en('clubsTable.showAll') === 'Show all 20 clubs' && en('clubsTable.showTop') === 'Show top 5 only' && en('table.position') === 'Position' && en('table.matches') === 'Matches' && en('table.orderBy') === 'Order by' && en('common.topScore') === 'Top5 Score' && en('table.orderPoints') === 'Points');
check('Spanish wording', es('clubsTable.showAll') === 'Ver los 20 clubes' && es('clubsTable.showTop') === 'Ver solo los 5 mejores' && es('table.position') === 'Posición' && es('table.matches') === 'Partidos' && es('table.orderBy') === 'Ordenar por' && es('common.topScore') === 'Top5 Score' && es('table.orderPoints') === 'Puntos');

if (failures) { console.error(`${failures} check(s) failed`); process.exit(1); }
console.log('all club table checks passed');
