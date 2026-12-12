// Checks the player page's rules that need no screen (src/app/data/playerPage.mjs):
//   node tests/player-page-test.mjs
import {
  mainCategory, viewFromParam, viewSlug, METRICS, buildSeries, stepSeries, monthStarts, threeLetterCode, darken, matchesOfView, sharedZeroScales, metricsFor,
} from '../src/app/data/playerPage.mjs';
import { clickChoosesCard } from '../src/app/data/cardClick.mjs';
import { parseEntityAddress, entityPath } from '../src/app/data/addresses.mjs';

let failures = 0;
const check = (label, ok) => { console.log(`${ok ? 'pass' : 'FAIL'}  ${label}`); if (!ok) failures++; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

check('main role: F, D, G, M and no position', same(['F', 'D', 'G', 'M', null].map(mainCategory), ['striker', 'defender', 'goalkeeper', 'creator', 'creator']));
check('?c= word picks a view he has; unknown or missing = overall',
  viewFromParam('serie-a', ['overall', 'italy']) === 'italy' && viewFromParam('serie-a', ['overall', 'spain']) === 'overall' && viewFromParam(null, ['overall']) === 'overall' && viewFromParam('nonsense', ['overall', 'italy']) === 'overall');
check('view words', viewSlug('england') === 'premier-league' && viewSlug('champions-league') === 'champions-league' && viewSlug('overall') === '');
check('addresses', same(parseEntityAddress('/players/donyell-malen-249/'), { kind: 'player', addressName: 'donyell-malen-249' }) && parseEntityAddress('/clubs/roma')?.kind === 'club' && parseEntityAddress('/players/') === null && parseEntityAddress('/serie-a/') === null && entityPath('club', 'roma') === '/clubs/roma/');
check('opponent codes', same(['Real Madrid', 'Paris Saint Germain', 'Lyon', 'Sporting CP', 'Bayern München'].map(threeLetterCode), ['RMA', 'PSG', 'LYO', 'SCP', 'BMU']));
check('darker shade', darken('#ffffff', 0.5) === '#808080');

const m = (kickoff, stats, extra = {}) => ({ kickoff, competition: 'italy', views: ['overall', 'italy'], opponent: { name: 'X', addressName: 'x' }, home: true, goalsFor: 1, goalsAgainst: 0, minutes: 90, stats, ...extra });
const goals = METRICS.striker.find(x => x.id === 'goals');
const s = buildSeries([m('2026-08-01', { goals: 2 }), m('2026-08-08', { goals: 0 }), m('2026-08-15', { goals: 1 })], goals);
check('running total for a count', same(s.bars.map(b => b.running), [2, 2, 3]) && s.total === 3);
const acc = METRICS.creator.find(x => x.id === 'passAccuracy');
const p = buildSeries([m('a', { accuratePasses: 8, totalPasses: 10 }), m('b', { accuratePasses: 0, totalPasses: 0 }), m('c', { accuratePasses: 2, totalPasses: 10 })], acc);
check('a percentage: each bar its own, the line the season so far, empty matches left out', same(p.bars.map(b => b.value), [80, 20]) && same(p.bars.map(b => b.running), [80, 50]) && p.skipped === 1);
const save = METRICS.goalkeeper.find(x => x.id === 'savePct');
const k = buildSeries([m('a', { saves: 3, goalsConceded: 1, twoGoalkeepers: false }), m('b', { saves: 5, goalsConceded: 0, twoGoalkeepers: true }), m('c', { saves: 1, goalsConceded: 1, twoGoalkeepers: false })], save);
check('save %: two-goalkeeper matches are left out', same(k.bars.map(b => b.value), [75, 50]) && k.skipped === 1 && k.total === (100 * 4) / 6);
check('only the matches of the chosen view', matchesOfView([m('2026-01-02', {}), m('2026-01-01', {}, { views: ['overall', 'champions-league'] })], 'italy').length === 1);

const st = stepSeries([['2026-08-24', 70], ['2026-09-10', 75], ['2026-10-18', null], ['2026-10-25', 60]], '2026-11-01');
check('a null leaves a gap: two runs, the first ends where the gap begins, the last reaches the end',
  st.segments.length === 2 && st.segments[0].until === Date.parse('2026-10-18T00:00:00Z') && st.segments[1].until === st.end && st.points.length === 3);
check('months', monthStarts(st.start, st.end).length === 4 && st.start === Date.UTC(2026, 7, 1));

// ── The club page's chart numbers ───────────────────────────────────────────
const cm = (kickoff, goalsFor, goalsAgainst, points, competition = 'spain') => ({ kickoff, competition, views: competition === 'spain' ? ['overall', 'spain'] : [competition], opponent: { name: 'X', addressName: 'x' }, home: true, goalsFor, goalsAgainst, result: 'W', points });
check('club buttons after Top5 Score', same(metricsFor('club').map(x => x.id), ['points', 'goalDifference', 'goalsScored', 'goalsConceded']));
const club = id => METRICS.club.find(x => x.id === id);
const games = [cm('2026-08-01', 2, 0, 3), cm('2026-08-08', 0, 3, 0), cm('2026-08-15', 1, 1, 1)];
const gd = buildSeries(games, club('goalDifference'));
check('goal difference per match, below zero allowed, with its running total', same(gd.bars.map(b => b.value), [2, -3, 0]) && same(gd.bars.map(b => b.running), [2, -1, -1]));
check('points, goals scored and goals conceded', same(buildSeries(games, club('points')).bars.map(b => b.value), [3, 0, 1]) && buildSeries(games, club('goalsScored')).total === 3 && buildSeries(games, club('goalsConceded')).total === 4);
check('club matches of a view: league matches for overall, Champions League matches for its own view',
  matchesOfView([cm('2026-08-01', 1, 0, 3), cm('2026-09-01', 1, 0, 3, 'champions-league')], 'overall').length === 1 && matchesOfView([cm('2026-08-01', 1, 0, 3), cm('2026-09-01', 1, 0, 3, 'champions-league')], 'champions-league').length === 1);
const zero = sharedZeroScales([{ min: -3, max: 2 }, { min: -1, max: 2 }]);
const heightOfZero = sc => (0 - sc.min) / (sc.max - sc.min);
check('zero sits at the same height on the bars and the running line', Math.abs(heightOfZero(zero[0]) - heightOfZero(zero[1])) < 1e-9 && zero[0].min <= -3 + 1e-9 && zero[1].min <= -1);
check('nothing below zero: scales run from 0 to the highest value (at least 1)', same(sharedZeroScales([{ min: 0, max: 5 }, { min: 0, max: 0 }]), [{ min: 0, max: 5 }, { min: 0, max: 1 }]));

// Ranked cards: a click on a name link (any kind of click) must not also choose the card.
const el = (inside) => ({ closest: sel => sel.split(',').map(x => x.trim()).some(x => inside.includes(x)) ? {} : null });
check('card click: plain click on the card chooses it', clickChoosesCard(el([]), { button: 0 }));
check('card click: click on a name link does not choose', !clickChoosesCard(el(['a']), { button: 0 }));
check('card click: Ctrl-click on a link does not choose', !clickChoosesCard(el(['a']), { button: 0, ctrlKey: true }));
check('card click: middle-click does not choose', !clickChoosesCard(el([]), { button: 1 }));
check('card click: the info button does not choose', !clickChoosesCard(el(['[data-keep-choice]']), { button: 0 }));
check('card click: Ctrl-click elsewhere on the card still chooses', clickChoosesCard(el([]), { button: 0, ctrlKey: true }));

if (failures) { console.log(`\n${failures} check(s) failed.`); process.exit(1); }
console.log('\nAll player page checks pass.');
