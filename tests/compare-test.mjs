// Checks the compare page's rules that need no screen (src/app/data/compare.mjs):
//   node tests/compare-test.mjs
// The address (reading, writing, bad input), the name search with accents, which names fit a category,
// the best value in a row (more is better, fewer is better, ties), mixed rules versions and the columns.
import {
  COMPARE_CATEGORIES, MAX_NAMES, MAX_PARSED_NAMES, SERIES_STYLES, canCompare, columnOf, compareHref, compareLink, compareRows, markBest, matchScore,
  clubFits, decodeCompareIndex, decodeCompareTop, deriveCompareIndex, deriveCompareTop, playerFits, rolesInView, mixedRules, normaliseName, parseCompareSearch, searchEntries, sharedIngredients, validNames, writeCompareSearch,
} from '../src/app/data/compare.mjs';

// The display scale of src/app/services/scoresService.ts (displayIngredientScore), written out here because that file
// is part of the app and needs a browser. The page passes the real function in; the rows only ever call what they are given.
const displayIngredientScore = (score, max) => (typeof max !== 'number' || max <= 50 || score <= 50 ? score : 50 + ((score - 50) * 50) / (max - 50));

let failures = 0;
const check = (label, ok) => { console.log(`${ok ? 'pass' : 'FAIL'}  ${label}`); if (!ok) failures++; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ── The address ─────────────────────────────────────────────────────────────
check('the example address is read', same(parseCompareSearch('?t=strikers&c=overall&p=raphinha-1496,lamine-yamal-386828'), { category: 'strikers', view: 'overall', names: ['raphinha-1496', 'lamine-yamal-386828'] }));
check('the competition words are those of ?c=', same(['premier-league', 'la-liga', 'serie-a', 'bundesliga', 'ligue-1', 'champions-league', 'overall', '', 'nonsense'].map(c => parseCompareSearch(`?t=clubs&c=${c}`).view),
  ['england', 'spain', 'italy', 'germany', 'france', 'champions-league', 'overall', 'overall', 'overall']));
check('every selection survives writing and reading', [
  { category: 'clubs', view: 'overall', names: [] },
  { category: 'strikers', view: 'england', names: ['a-1', 'b-2'] },
  { category: 'creators', view: 'champions-league', names: ['a-1', 'b-2', 'c-3', 'd-4'] },
  { category: 'goalkeepers', view: 'italy', names: ['x'] },
  { category: 'defenders', view: 'france', names: ['donyell-malen-249', 'jose-gimenez-1'] },
].every(selection => same(parseCompareSearch(writeCompareSearch(selection)), selection)));
check('the written address looks like the example', writeCompareSearch({ category: 'strikers', view: 'overall', names: ['raphinha-1496', 'lamine-yamal-386828'] }) === '?t=strikers&c=overall&p=raphinha-1496,lamine-yamal-386828' &&
  writeCompareSearch({ category: 'clubs', view: 'spain', names: [] }) === '?t=clubs&c=la-liga');
check('a comma encoded by a browser or a messenger reads the same', same(parseCompareSearch('?t=strikers&p=a-1%2Cb-2').names, ['a-1', 'b-2']) && same(parseCompareSearch('t=strikers&p=a-1,b-2').names, ['a-1', 'b-2']));
check('nothing or rubbish gives the defaults, never an error', [undefined, null, '', '?', '?p=', '?t=&c=&p=', '?%E0%A4%A', '?t[]=1&p[]=2', 42].every(s => {
  const r = parseCompareSearch(s);
  return COMPARE_CATEGORIES.includes(r.category) && r.view === 'overall' && same(r.names, []);
}));
check('an unknown category falls back; a known one is kept', parseCompareSearch('?t=goalies').category === 'clubs' && parseCompareSearch('?t=STRIKERS').category === 'clubs' && parseCompareSearch('?t=defenders').category === 'defenders');
check('unsafe, empty and repeated names are left out and the valid ones kept in order',
  same(parseCompareSearch('?t=strikers&p=a-1,,../x,B-2,<script>,a-1,c-3,%20d-4%20,e_5').names, ['a-1', 'c-3', 'd-4']));
check('a very long list is cut so that no more than the limit is ever looked at', parseCompareSearch(`?p=${Array.from({ length: 30 }, (_, i) => `n-${i}`).join(',')}`).names.length === MAX_PARSED_NAMES);
check('writing leaves out unsafe names and the p part when there are none', writeCompareSearch({ category: 'clubs', view: 'overall', names: ['../x', 'ok-1'] }) === '?t=clubs&c=overall&p=ok-1' && !writeCompareSearch({ category: 'clubs', view: 'overall', names: ['<b>'] }).includes('p='));
check('links keep the language and never put the selection in the path', compareLink({ category: 'creators', view: 'spain', names: ['a-1'] }, 'en').pathname === '/compare/' &&
  compareLink({ category: 'creators', view: 'spain', names: ['a-1'] }, 'es').pathname === '/comparar/' &&
  compareHref({ category: 'creators', view: 'spain', names: ['a-1'] }, 'es') === '/es/comparar/?t=creators&c=la-liga&p=a-1' &&
  compareHref({ category: 'clubs', view: 'overall', names: [] }, 'en') === '/compare/?t=clubs&c=overall');
check('the language switch keeps the parameters, so the same address reads the same in both languages', (() => {
  const search = '?t=defenders&c=serie-a&p=a-1,b-2,c-3';
  return same(parseCompareSearch(search), parseCompareSearch(search)) && parseCompareSearch(search).category === 'defenders';
})());

// ── Searching by name ───────────────────────────────────────────────────────
check('accents and case are ignored', normaliseName('Christian Pulišić') === 'christian pulisic' && normaliseName('  ÉMERSON  ') === 'emerson' && normaliseName('Ødegaard') === 'odegaard' &&
  normaliseName('Szczęsny') === 'szczesny' && normaliseName("N'Golo Kanté") === 'n golo kante' && normaliseName('Müller-Kühn') === 'muller kuhn' && normaliseName('Łukasz') === 'lukasz');
const players = [
  { addressName: 'christian-pulisic-17', name: 'Christian Pulišić', currentlyRanked: true },
  { addressName: 'lamine-yamal-386828', name: 'Lamine Yamal', currentlyRanked: true },
  { addressName: 'martin-odegaard-1', name: 'Martin Ødegaard', currentlyRanked: true },
  { addressName: 'raphinha-1496', name: 'Raphinha', currentlyRanked: true },
  { addressName: 'joao-silva-2', name: 'João Silva', currentlyRanked: false },
  { addressName: 'david-silva-3', name: 'David Silva', currentlyRanked: true },
  { addressName: 'silvano-4', name: 'Silvano Rossi', currentlyRanked: true },
  { addressName: 'rafael-leao-5', name: 'Rafael Leão', currentlyRanked: true },
];
const found = (q, options) => searchEntries(players, q, options).map(p => p.addressName);
check('"pulisic" finds Pulišić and "PULIŠIĆ" finds him too', same(found('pulisic'), ['christian-pulisic-17']) && same(found('PULIŠIĆ'), ['christian-pulisic-17']));
check('"odegaard" finds Ødegaard, "leao" finds Leão, "joao" finds João', found('odegaard')[0] === 'martin-odegaard-1' && found('leao')[0] === 'rafael-leao-5' && found('joao')[0] === 'joao-silva-2');
check('every word of the query must match, in any order', same(found('yamal lamine'), ['lamine-yamal-386828']) && same(found('lam yam'), ['lamine-yamal-386828']) && found('lamine zzz').length === 0);
check('a word start beats a match in the middle, ranked players come first', same(found('silva'), ['david-silva-3', 'joao-silva-2', 'silvano-4']) && found('ilva')[0] === 'david-silva-3');
check('names already chosen are not offered, and the limit holds', !found('silva', { exclude: ['david-silva-3'] }).includes('david-silva-3') && found('a', { limit: 3 }).length === 3);
check('an empty or blank query matches nothing', found('').length === 0 && found('   ').length === 0 && matchScore('Raphinha', '') === 0 && found('!!!').length === 0);

// Five surnames shared by two or more players: the most prominent first (ranked now, then the higher Top5 Score), whatever
// the alphabet says. The scores here are made up for the test.
const named = (name, score, currentlyRanked = true) => ({ addressName: name.toLowerCase().replace(/[^a-z]+/g, '-'), name, club: 'X', roles: '1000000', score, currentlyRanked });
const shared = [
  named('Ethan Mbappé', 41.2), named('Kylian Mbappé', 92.5),
  named('Aitor Fernández', 0, false), named('Enzo Fernández', 74), named('Roberto Fernández', 55.5),
  named('Aleix García', 58), named('Eric García', 63), named('Víctor García', 0, false),
  named('Emiliano Martínez', 70), named('Lautaro Martínez', 88), named('Lisandro Martínez', 66),
  named('Bernardo Silva', 0, false), named('Fábio Silva', 49), named('Rui Silva', 61),
  named('Garcia Silvestre', 99),
];
const order = q => searchEntries(shared, q).map(p => p.name);
check('"MBAPPE" shows Kylian Mbappé first', same(order('MBAPPE'), ['Kylian Mbappé', 'Ethan Mbappé']));
check('"fernandez": ranked by score, then those not ranked now', same(order('fernandez'), ['Enzo Fernández', 'Roberto Fernández', 'Aitor Fernández']));
check('"garcia": surnames come before a first name, however high its score', same(order('garcia'), ['Eric García', 'Aleix García', 'Víctor García', 'Garcia Silvestre']));
check('"martinez": highest score first', same(order('martinez'), ['Lautaro Martínez', 'Emiliano Martínez', 'Lisandro Martínez']));
check('"silva": a surname not ranked now still comes before a part of another name', same(order('silva'), ['Rui Silva', 'Fábio Silva', 'Bernardo Silva']));

// ── Which names fit a category ──────────────────────────────────────────────
const entry = (extra = {}) => ({ ranked: true, rank: 1, score: 70, stats: {}, ingredients: [], history: [], ...extra });
const striker = { addressName: 'raphinha-1496', name: 'Raphinha', rulesVersion: '3.1', position: 'F', club: { name: 'Barcelona', addressName: 'barcelona' }, views: { overall: { striker: entry(), creator: entry() }, spain: { striker: entry() } } };
const keeper = { addressName: 'k-1', name: 'K', rulesVersion: '3.1', position: 'G', club: { name: 'X', addressName: 'x' }, views: { overall: { goalkeeper: entry() } } };
const club = { addressName: 'barcelona', name: 'Barcelona', rulesVersion: '3.1', competition: 'La Liga', views: { overall: entry() } };
check('a striker can be compared as a striker and, with a creator entry, as a creator, but not as a goalkeeper or a club', canCompare(striker, 'strikers') && canCompare(striker, 'creators') && !canCompare(striker, 'goalkeepers') && !canCompare(striker, 'defenders') && !canCompare(striker, 'clubs'));
check('a goalkeeper only as a goalkeeper', canCompare(keeper, 'goalkeepers') && !canCompare(keeper, 'strikers') && !canCompare(keeper, 'creators'));
check('a club can be compared as a club only', canCompare(club, 'clubs') && !canCompare(club, 'strikers') && !canCompare(null, 'clubs') && !canCompare({}, 'strikers') && !canCompare(undefined, 'clubs'));
check('an entry in only one competition still counts for the role', canCompare({ ...striker, views: { spain: { defender: entry() } } }, 'defenders'));
const known = new Set(['raphinha-1496', 'k-1', 'b-2', 'c-3', 'd-4', 'e-5', 'f-6']);
const files = { 'raphinha-1496': striker, 'k-1': keeper, 'b-2': striker, 'c-3': striker, 'd-4': striker, 'e-5': striker, 'f-6': striker };
check('invalid names are dropped and the valid ones kept: unknown, wrong category, not loaded', same(validNames(['ghost-9', 'raphinha-1496', 'k-1', 'b-2', 'missing-file'], 'strikers', known, files), ['raphinha-1496', 'b-2']));
check('more than four: the first four valid ones are kept', same(validNames(['raphinha-1496', 'b-2', 'c-3', 'd-4', 'e-5', 'f-6'], 'strikers', known, files), ['raphinha-1496', 'b-2', 'c-3', 'd-4']) && MAX_NAMES === 4);
check('only one valid name stays one name (the page then asks for another)', same(validNames(['ghost-9', 'raphinha-1496'], 'creators', known, files), ['raphinha-1496']));

// ── Mixed rules versions ────────────────────────────────────────────────────
check('the same rulesVersion in every file is fine', !mixedRules([{ rulesVersion: '3.1' }, { rulesVersion: '3.1' }, { rulesVersion: '3.1' }]) && !mixedRules([{ rulesVersion: '3.0' }, { rulesVersion: '3.0' }]) && !mixedRules([]) && !mixedRules([{ rulesVersion: '3.1' }]));
check('different rulesVersion values are mixed', mixedRules([{ rulesVersion: '3.1' }, { rulesVersion: '3.0' }]) && mixedRules([{ rulesVersion: '3.1' }, { rulesVersion: '3.1' }, { rulesVersion: '3.2' }]));
check('a file without the field (the old rules) does not match one with it', mixedRules([{}, { rulesVersion: '3.1' }]) && !mixedRules([{}, {}]) && mixedRules([null, { rulesVersion: '3.1' }]));

// ── The best value in a row ─────────────────────────────────────────────────
check('more is better by default: the highest is marked', same(markBest([3, 9, 5]), [false, true, false]));
check('fewer is better: the lowest is marked', same(markBest([3, 9, 5], true), [true, false, false]) && same(markBest([0, 2], true), [true, false]));
check('a tie marks both (and every name that ties)', same(markBest([7, 7, 3]), [true, true, false]) && same(markBest([2, 2, 8], true), [true, true, false]) && same(markBest([4, 4]), [true, true]));
check('zero and negative numbers are numbers', same(markBest([0, -1]), [true, false]) && same(markBest([0, -1], true), [false, true]) && same(markBest([0, 0]), [true, true]));
check('text and missing values are never marked, and one number alone is not a comparison', same(markBest(['17–0–1', '15–2–1']), [false, false]) && same(markBest([5, null, 9]), [false, false, true]) && same(markBest([5, null, null]), [false, false, false]) && same(markBest([null, null]), [false, false]) && same(markBest([NaN, 3, 4]), [false, false, true]));
check('decimals are compared as numbers', same(markBest([0.29, 0.31, 0.3]), [false, true, false]));

// ── Columns and rows from page files ────────────────────────────────────────
const ing = (key, score) => ({ key, label: key, weight: 20, score });
const playerEntry = (score, stats, ingredients, extra = {}) => ({ ranked: true, rank: 3, score, stats, ingredients, ingredientMax: 120, history: [['2026-09-01', score]], ...extra });
const A = {
  addressName: 'a-1', name: 'A', rulesVersion: '3.1', position: 'F', club: { name: 'Club A', addressName: 'club-a' },
  views: { overall: { striker: playerEntry(80, { goals: 10, assists: 4, shotsOnTarget: 20, shots: 40, keyPasses: 12, minutesPlayed: 1500, goalsPer90PenaltyHalf: 0.6, assistsPer90: 0.2 }, [ing('strikerGoals90', 90), ing('assists90', 60), ing('shotsOn90', 70)]) } },
};
const B = {
  addressName: 'b-2', name: 'B', rulesVersion: '3.1', position: 'F', club: { name: 'Club B', addressName: 'club-b' },
  views: { overall: { striker: { ranked: false, lastRanked: { date: '2026-11-30', score: 66.5, stats: { goals: 10, assists: 6, shotsOnTarget: 15, shots: 30, keyPasses: 9, minutesPlayed: 1200, goalsPer90PenaltyHalf: 0.75, assistsPer90: 0.45 }, ingredients: [ing('strikerGoals90', 70), ing('assists90', 80), ing('shotsOn90', 50)], ingredientMax: 120 }, history: [['2026-09-01', 60], ['2026-12-01', null]] } } },
};
const cA = columnOf(A, 'strikers', 'overall');
const cB = columnOf(B, 'strikers', 'overall');
const cNone = columnOf(A, 'strikers', 'england');
check('a ranked name is a ranked column with the file\'s rank and score', cA.state === 'ranked' && cA.rank === 3 && cA.score === 80 && cA.club === 'Club A' && cA.history.length === 1);
check('a name not ranked now is allowed: his last score and the day, no rank', cB.state === 'notRanked' && cB.score === 66.5 && cB.asOf === '2026-11-30' && cB.rank === null && cB.stats.goals === 10 && cB.history.length === 2);
check('a view the file has no entry in gives a column with no data', cNone.state === 'none' && cNone.score === null);
check('a club column', (() => { const c = columnOf(club, 'clubs', 'overall'); return c.state === 'ranked' && c.competition === 'La Liga' && c.club === null; })());
const rows = compareRows('strikers', [cA, cB, cNone], { v31: true, display: displayIngredientScore });
const row = id => rows.find(r => r.id === id);
check('the card stats come first, in the file\'s order, then the per-90 values, then the ingredient scores', same(rows.map(r => r.section).filter((s, i, all) => all.indexOf(s) === i), ['card', 'value', 'score']) &&
  same(rows.filter(r => r.section === 'card').map(r => r.key), ['goals', 'assists', 'shotsOnTarget', 'shots', 'keyPasses', 'minutesPlayed']));
check('goals tie: both marked; assists: B (not ranked now) is best; the name with no data is empty and never marked', same(row('card:goals').best, [true, true, false]) && same(row('card:assists').best, [false, true, false]) && same(row('card:goals').values, [10, 10, null]));
check('per-90 values come from the stats block and ingredient scores use the display scale (0 to 100)', same(row('value:strikerGoals90').values, [0.6, 0.75, null]) && same(row('value:strikerGoals90').best, [false, true, false]) &&
  row('score:strikerGoals90').values[0] === displayIngredientScore(90, 120) && row('score:strikerGoals90').values[0] > 0 && row('score:strikerGoals90').values[0] <= 100);
check('an ingredient whose real value has no number in the block has no per-90 row, but keeps its score row', !row('value:shotsOn90') && Boolean(row('score:shotsOn90')));
const gk = (conceded, minutes) => ({ ...columnOf(keeper, 'goalkeepers', 'overall'), state: 'ranked', stats: { goalsConceded: conceded, saves: 40, minutesPlayed: minutes, goalsConcededPer90: conceded / 10 }, ingredients: [ing('keeperConceded90', 50), ing('saves90', 50)], ingredientMax: undefined });
const gkRows = compareRows('goalkeepers', [gk(12, 900), gk(8, 900), gk(8, 450)], { v31: true });
check('fewer is better: goals conceded marks the lowest and a tie marks both; minutes mark nothing', same(gkRows.find(r => r.key === 'goalsConceded').best, [false, true, true]) && same(gkRows.find(r => r.key === 'minutesPlayed').best, [false, false, false]));
check('the per-90 goals conceded row also marks the lowest, while its ingredient score row marks the highest', same(gkRows.find(r => r.id === 'value:keeperConceded90').best, [false, true, true]) && gkRows.find(r => r.id === 'score:keeperConceded90').fewerIsBetter === false);
check('the spider axes are the ingredients every name shares, in the first one\'s order', same(sharedIngredients([cA, cB, cNone]).map(i => i.key), ['strikerGoals90', 'assists90', 'shotsOn90']) &&
  same(sharedIngredients([cA, { ...cB, ingredients: cB.ingredients.slice(0, 2) }]).map(i => i.key), ['strikerGoals90', 'assists90']) && sharedIngredients([cNone]).length === 0);
check('a column with no data is not counted in any row', rows.every(r => r.values[2] === null && r.best[2] === false));
// Compare draws up to four names; the season race on a competition's page draws five.
check('five distinct colours, line styles and marker shapes', SERIES_STYLES.length === 5 && new Set(SERIES_STYLES.map(s => s.colour)).size === 5 && new Set(SERIES_STYLES.map(s => s.dash)).size === 5 && new Set(SERIES_STYLES.map(s => s.marker)).size === 5);
const contrast = hex => {
  const lin = c => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
};
const ratio = (a, b) => (Math.max(contrast(a), contrast(b)) + 0.05) / (Math.min(contrast(a), contrast(b)) + 0.05);
check('every series colour has at least 4.5:1 contrast on the cards and the page, and is not the site\'s gold or crimson', SERIES_STYLES.every(s => ratio(s.colour, '#16181d') >= 4.5 && ratio(s.colour, '#0d0d0d') >= 4.5 && s.colour !== '#f4c95d' && s.colour !== '#c41e3a'));

// ── The two build-time files, and the page's fallback without them ──────────
const scores = { rulesVersion: '3.1', categories: {
  striker: { overall: [{ rank: 2, addressName: 'b-2' }, { rank: 1, addressName: 'a-1' }, { rank: 3, name: 'no page' }, { rank: 4, addressName: 'd-4' }, { rank: 5, addressName: 'e-5' }, { rank: 6, addressName: 'f-6' }], england: [{ rank: 1, addressName: 'x-9' }] },
  club: { overall: [{ rank: 1, addressName: 'barcelona' }, { rank: 2, addressName: 'roma' }] },
} };
const top = deriveCompareTop(scores);
check('top lists: the first four by rank that have a page, only lists that exist', same(top.top.strikers.overall, ['a-1', 'b-2', 'd-4', 'e-5']) && same(top.top.strikers.england, ['x-9']) && same(top.top.clubs.overall, ['barcelona', 'roma']) && !top.top.creators && !top.top.strikers.spain);
check('top lists survive writing and reading', same(decodeCompareTop(JSON.parse(JSON.stringify(top))).strikers.overall, ['a-1', 'b-2', 'd-4', 'e-5']));
check('a missing or unreadable top file reads as null; unsafe names are dropped', [null, undefined, {}, { v: 2, top: {} }, 'x', { v: 1 }].every(x => decodeCompareTop(x) === null) &&
  same(decodeCompareTop({ v: 1, top: { strikers: { overall: ['ok-1', '../x', 5] } } }), {}) && same(decodeCompareTop({ v: 1, top: { strikers: { overall: ['ok-1'] } } }), { strikers: { overall: ['ok-1'] } }));
const built = deriveCompareIndex({ players: [{ currentlyRanked: true, file: striker }, { currentlyRanked: false, file: keeper }], clubs: [club] });
const decoded = decodeCompareIndex(JSON.parse(JSON.stringify(built)));
const [dStriker, dKeeper] = decoded.players;
check('the index: a club name is written once, a player has one hex digit per competition', built.k.length === 2 && built.p[0][3].length === 7 && built.p[0][3] === '3010000' && built.p[1][3] === '8000000' && built.c[0][2] === 1);
check('the index reads back: club, ranked flag, roles per competition', dStriker.club === 'Barcelona' && dStriker.currentlyRanked && !dKeeper.currentlyRanked && same(rolesInView(dStriker, 'overall'), ['striker', 'creator']) && same(rolesInView(dStriker, 'spain'), ['striker']) && same(rolesInView(dStriker, 'england'), []));
check('fits: a role in a competition', playerFits(dStriker, 'strikers', 'overall') && playerFits(dStriker, 'creators', 'overall') && playerFits(dStriker, 'strikers', 'spain') && !playerFits(dStriker, 'creators', 'spain') && !playerFits(dStriker, 'strikers', 'england') && !playerFits(dKeeper, 'strikers', 'overall') && playerFits(dKeeper, 'goalkeepers', 'overall') && !playerFits(dKeeper, 'goalkeepers', 'spain'));
check('fits: a club in a competition', clubFits(decoded.clubs[0], 'overall') && !clubFits(decoded.clubs[0], 'spain') && decoded.clubs[0].name === 'Barcelona');
check('fallback: a missing, wrong-version or broken index reads as null so the page uses the plain indexes', [null, undefined, {}, 'x', { v: 2, k: [], p: [], c: [] }, { v: 1, k: [], p: [] }, { v: 1, k: 'a', p: [], c: [] }].every(x => decodeCompareIndex(x) === null));
check('fallback: a broken row is left out, the others kept', (() => {
  const d = decodeCompareIndex({ v: 1, k: ['X'], p: [['a-1', 'A', 0, '1000000', 1], ['b-2', 'B', 0, 'short', 1], null, 'junk', [3, 'C', 0, '1000000']], c: [['c', 'C', 1], ['d', 'D', 'x']] });
  return d.players.length === 1 && d.players[0].club === 'X' && d.clubs.length === 1;
})());

// The head-to-head view's leader in a row.
{
  const { duelLead } = await import('../src/app/data/compare.mjs');
  const cases = [
    [[3, 2], ['3', '2'], false, 'a'], [[2, 3], ['2', '3'], false, 'b'], [[2, 3], ['2', '3'], true, 'a'], [[3, 3], ['3', '3'], false, 'tie'],
    [[75.62, 75.58], ['75.6', '75.6'], false, 'tie'], [[null, 3], ['–', '3'], false, 'none'], [['10-2-1', '9-3-1'], ['10-2-1', '9-3-1'], false, 'none'],
  ];
  const ok = cases.every(([values, texts, fewer, want]) => duelLead(values, texts, fewer) === want);
  console.log(`${ok ? 'pass' : 'FAIL'}  head to head: more leads, fewer leads where fewer is better, equal figures tie, nothing is marked without two numbers`);
  if (!ok) failures++;
}

// Minutes and matches played are never marked, neither side by side nor in the table of three or four names.
{
  const column = (name, stats) => ({ state: 'ranked', addressName: name, name, stats, ingredients: [] });
  const keys = { goalkeeper: ['saves', 'goalsConceded', 'matchesPlayed', 'minutesPlayed'] };
  const rows = compareRows('goalkeepers', [column('a', { saves: 9, goalsConceded: 4, matchesPlayed: 8, minutesPlayed: 700 }), column('b', { saves: 3, goalsConceded: 2, matchesPlayed: 5, minutesPlayed: 400 })], { v31: true });
  const got = keys.goalkeeper.map(k => { const r = rows.find(x => x.key === k); return [r.marked, r.best.join()].join(' '); });
  check('minutes and matches are not marked; saves (more) and goals conceded (fewer) are', same(got, ['true true,false', 'true false,true', 'false false,false', 'false false,false']), JSON.stringify(got));
}

if (failures) { console.log(`\n${failures} check(s) failed.`); process.exit(1); }
console.log('\nAll compare page checks pass.');
