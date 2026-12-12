// Checks the player page's rules that need no screen (src/app/data/playerPage.mjs):
//   node tests/player-page-test.mjs
import {
  mainCategory, viewFromParam, viewSlug, METRICS, buildSeries, stepSeries, monthStarts, threeLetterCode, darken, matchesOfView,
} from '../src/app/data/playerPage.mjs';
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

if (failures) { console.log(`\n${failures} check(s) failed.`); process.exit(1); }
console.log('\nAll player page checks pass.');
