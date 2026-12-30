// Checks the player page's rules that need no screen (src/app/data/playerPage.mjs):
//   node tests/player-page-test.mjs
import {
  noEntryReason, mainCategory, viewFromParam, viewSlug, METRICS, buildSeries, stepSeries, monthStarts, darken, matchesOfView, sharedZeroScales, metricsFor,
  rolesOf, defaultRole, roleFromParam, viewsOf, pageSearch, roleLinkSearch, workedOutStats, withDidNotPlay,
} from '../src/app/data/playerPage.mjs';
import { codeFromName } from '../src/app/data/clubCodes.mjs';
import { clickChoosesCard } from '../src/app/data/cardClick.mjs';
import { formatGrouped } from '../src/app/text/format.mjs';
import { parseEntityAddress, entityPath } from '../src/app/data/addresses.mjs';

let failures = 0;
const check = (label, ok) => { console.log(`${ok ? 'pass' : 'FAIL'}  ${label}`); if (!ok) failures++; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

check('main role: F, D, G, M and no position', same(['F', 'D', 'G', 'M', null].map(mainCategory), ['striker', 'defender', 'goalkeeper', 'creator', 'creator']));
check('?c= word picks a view he has; unknown or missing = overall',
  viewFromParam('serie-a', ['overall', 'italy']) === 'italy' && viewFromParam('serie-a', ['overall', 'spain']) === 'overall' && viewFromParam(null, ['overall']) === 'overall' && viewFromParam('nonsense', ['overall', 'italy']) === 'overall');
check('view words', viewSlug('england') === 'premier-league' && viewSlug('champions-league') === 'champions-league' && viewSlug('overall') === '');
check('addresses', same(parseEntityAddress('/players/donyell-malen-249/'), { kind: 'player', addressName: 'donyell-malen-249' }) && parseEntityAddress('/clubs/roma')?.kind === 'club' && parseEntityAddress('/players/') === null && parseEntityAddress('/serie-a/') === null && entityPath('club', 'roma') === '/clubs/roma/');
check('opponent codes', same(['Real Madrid', 'Paris Saint Germain', 'Lyon', 'Sporting CP', 'Bayern München'].map(codeFromName), ['RMA', 'PSG', 'LYO', 'SCP', 'BMU']));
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

// ── Round 2: competitions he is not ranked in ───────────────────────────────
const entryOf = (...roles) => Object.fromEntries(roles.map(r => [r, { ranked: true }]));
const file = { views: { overall: entryOf('striker', 'creator'), spain: entryOf('striker', 'creator') } };
const arda = m => ({ ...m('2026-10-14', { assists: 2, keyPasses: 3, successfulDribbles: 1, accuratePasses: 20, totalPasses: 25 }, { competition: 'champions-league', views: ['overall', 'champions-league'], minutes: 31 }) });
check('competition buttons: every competition with a match, even without an entry; all-competitions only from the file',
  same(viewsOf(file, [arda(m), m('2026-08-01', {})]), ['overall', 'spain', 'italy', 'champions-league'])
  && same(viewsOf({ views: { spain: entryOf('creator') } }, [arda(m)]), ['spain', 'champions-league'])
  && same(viewsOf(file, null), ['overall', 'spain']));
const guts = workedOutStats('creator', [arda(m), m('2026-11-01', { assists: 0, keyPasses: 1, successfulDribbles: 2, accuratePasses: 5, totalPasses: 25 }, { minutes: 90 })]);
check('stats worked out from his matches: counts, minutes, and percentages from their two counts',
  guts.assists === 2 && guts.keyPasses === 4 && guts.successfulDribbles === 3 && guts.minutesPlayed === 121 && guts.passAccuracyPct === 50);
check('stats that cannot be worked out are left out (no goals in a creator-only file; minutes per goal and goals conceded per match never)',
  same(Object.keys(workedOutStats('striker', [arda(m)])), ['assists', 'minutesPlayed']) && !('goalsConcededPerMatch' in workedOutStats('goalkeeper', [m('a', { saves: 3, goalsConceded: 1, cleanSheet: 0, twoGoalkeepers: false })])));
check('goalkeeper: save % from saves and goals conceded, matches played', same(workedOutStats('goalkeeper', [m('a', { saves: 3, goalsConceded: 1, cleanSheet: 0, twoGoalkeepers: false }), m('b', { saves: 1, goalsConceded: 0, cleanSheet: 1, twoGoalkeepers: false })]), { saves: 4, savePct: 80, cleanSheets: 1, matchesPlayed: 2 }));

// ── Round 2: roles ──────────────────────────────────────────────────────────
check('roles he has, in the page order', same(rolesOf(file), ['striker', 'creator']) && same(rolesOf({ views: { spain: entryOf('goalkeeper') } }), ['goalkeeper']));
check('default role: main role, or the first he has if none as the main role', defaultRole('F', ['striker', 'creator']) === 'striker' && defaultRole('M', ['striker']) === 'striker' && defaultRole(null, ['creator']) === 'creator' && defaultRole('G', []) === 'goalkeeper');
check('?r= picks a role he has; a role he lacks or nonsense falls to the default',
  roleFromParam('creator', 'F', ['striker', 'creator']) === 'creator' && roleFromParam('defender', 'F', ['striker', 'creator']) === 'striker' && roleFromParam(null, 'M', ['striker', 'creator']) === 'creator' && roleFromParam('x', 'D', ['defender']) === 'defender');
check('address search: ?c= and ?r= side by side; the default role and all competitions add nothing',
  pageSearch('spain', 'creator', 'striker') === '?c=la-liga&r=creator' && pageSearch('overall', 'creator', 'striker') === '?r=creator' && pageSearch('overall', 'striker', 'striker') === '' && pageSearch('champions-league', 'striker', 'striker') === '?c=champions-league');
check('a link from a list carries ?r= of that list; clubs and unknown lists carry nothing', roleLinkSearch('creators') === '?r=creator' && roleLinkSearch('goalkeepers') === '?r=goalkeeper' && roleLinkSearch('clubs') === '');

check('no entry for the role: another role there -> point to it (a ranked one first); no entry of any role -> the minutes notice',
  same(noEntryReason({ views: { spain: { striker: { ranked: false }, creator: { ranked: true } } } }, 'spain', 'defender'), { type: 'otherRole', role: 'creator' })
  && same(noEntryReason({ views: { spain: { striker: { ranked: true } } } }, 'spain', 'creator'), { type: 'otherRole', role: 'striker' })
  && same(noEntryReason(file, 'champions-league', 'creator'), { type: 'minutes' })
  && noEntryReason(file, 'spain', 'creator') === null);

// ── Round 2: gaps in the score line ─────────────────────────────────────────
const gapped = stepSeries([['2026-08-24', 70], ['2026-09-10', 75], ['2026-10-18', null], ['2026-10-25', 60], ['2026-11-10', null]], '2026-11-20');
check('a gap is drawn at the last score before it, from where the null begins to the next ranked day; a trailing gap runs to the end',
  gapped.gaps.length === 2 && gapped.gaps[0].score === 75 && gapped.gaps[0].from === Date.parse('2026-10-18T00:00:00Z') && gapped.gaps[0].to === Date.parse('2026-10-25T00:00:00Z')
  && gapped.gaps[1].score === 60 && gapped.gaps[1].to === gapped.end);
check('no gaps with no nulls, or a null before any score', stepSeries([['2026-08-01', 70]]).gaps.length === 0 && stepSeries([['2026-08-01', null], ['2026-08-09', 60]]).gaps.length === 0);

// ── Round 2: a club's league total next to its Champions League matches ─────
const mixed = [cm('2026-08-01', 2, 0, 3), cm('2026-08-05', 1, 1, 1, 'champions-league'), cm('2026-08-08', 1, 0, 3)];
const leagueOnly = buildSeries(mixed, club('points'), { counts: x => x.competition !== 'champions-league' });
check('every match is a bar, but the running total counts league matches only',
  same(leagueOnly.bars.map(b => b.value), [3, 1, 3]) && same(leagueOnly.bars.map(b => b.running), [3, 3, 6]) && leagueOnly.total === 6 && same(leagueOnly.bars.map(b => b.counted), [true, false, true]));
check('the club total equals the league cards: points and goals for league matches only', buildSeries(mixed, club('goalsScored'), { counts: x => x.competition !== 'champions-league' }).total === 3);
check('without the option every match counts', buildSeries(mixed, club('points')).total === 7);

// ── Round 2: matches he missed ──────────────────────────────────────────────
const cmx = (day, opp, comp = 'spain') => ({ ...cm(`2026-${day}T19:00:00.000Z`, 1, 0, 3, comp), opponent: { name: opp, addressName: opp.toLowerCase() } });
const clubList = [cmx('08-01', 'A'), cmx('08-08', 'B'), cmx('09-14', 'C', 'champions-league'), cmx('09-20', 'D'), cmx('10-03', 'E', 'champions-league'), cmx('10-10', 'F')];
const own = (day, opp, comp = 'spain') => ({ ...cmx(day, opp, comp), views: comp === 'spain' ? ['overall', 'spain'] : ['overall', comp], minutes: 30, stats: {} });
const hisAll = [own('08-08', 'B'), own('09-20', 'D'), own('10-10', 'F'), { ...own('07-01', 'Z'), views: ['overall', 'spain'] }];
const inOverall = matchesOfView(hisAll, 'overall');
const outAll = withDidNotPlay(hisAll, inOverall, clubList, 'overall');
check('did not play: starts at his first appearance for the club (A is before it); other competitions count in all-competitions',
  same(outAll.filter(x => x.didNotPlay).map(x => x.opponent.name), ['C', 'E']) && outAll.length === inOverall.length + 2);
check('did not play: oldest first, the slot keeps the club\'s result', same(outAll.map(x => x.opponent.name), ['Z', 'B', 'C', 'D', 'E', 'F']) && outAll.find(x => x.didNotPlay).goalsFor === 1);
const clOnly = withDidNotPlay(hisAll, matchesOfView(hisAll, 'champions-league'), clubList, 'champions-league');
check('did not play: a competition view lists only that competition\'s missing matches, counted from his first appearance in any competition',
  same(clOnly.map(x => x.opponent.name), ['C', 'E']) && clOnly.every(x => x.didNotPlay));
check('a match of a former club (no club match with that kick-off and opponent) is no appearance and gets no row',
  withDidNotPlay([own('07-01', 'Z')], [own('07-01', 'Z')], clubList, 'overall').length === 1);
check('same kick-off but another opponent is not the same match', withDidNotPlay([{ ...own('08-08', 'Q') }], [own('08-08', 'Q')], clubList, 'overall').length === 1);
check('club file not loaded: his own matches as they are', withDidNotPlay(hisAll, inOverall, null, 'overall') === inOverall && withDidNotPlay(hisAll, inOverall, [], 'overall') === inOverall);
const dnpSeries = buildSeries(outAll, METRICS.creator.find(x => x.id === 'minutes'));
check('an empty slot has no value, keeps its place, and the line carries on level through it',
  dnpSeries.bars.length === 6 && dnpSeries.bars[2].value === null && dnpSeries.bars[2].running === dnpSeries.bars[1].running && dnpSeries.total === 120 && dnpSeries.skipped === 0);

// ── Round 2: thousands separator ────────────────────────────────────────────
check('1,000 and over get a separator; smaller numbers and decimals are left alone', formatGrouped('en', 1313) === '1,313' && formatGrouped('en', 999) === '999' && formatGrouped('en', 12.5) === '12.5' && formatGrouped('en', -2500) === '-2,500');

// Ranked cards: a click on a name link (any kind of click) must not also choose the card.
const el = (inside) => ({ closest: sel => sel.split(',').map(x => x.trim()).some(x => inside.includes(x)) ? {} : null });
check('card click: plain click on the card chooses it', clickChoosesCard(el([]), { button: 0 }));
check('card click: click on a name link does not choose', !clickChoosesCard(el(['a']), { button: 0 }));
check('card click: Ctrl-click on a link does not choose', !clickChoosesCard(el(['a']), { button: 0, ctrlKey: true }));
check('card click: middle-click does not choose', !clickChoosesCard(el([]), { button: 1 }));
check('card click: the info button does not choose', !clickChoosesCard(el(['[data-keep-choice]']), { button: 0 }));
check('card click: Ctrl-click elsewhere on the card still chooses', clickChoosesCard(el([]), { button: 0, ctrlKey: true }));

// The rank line of the redesigned page: Europe first, then the league, and the Champions League when it is the one shown.
{
  const { rankViewsOf } = await import('../src/app/data/playerPage.mjs');
  const ranks = { overall: 1, spain: 2, 'champions-league': 7 };
  const of = v => ranks[v];
  const line = (league, view) => rankViewsOf(of, league, view).map(x => `${x.view}:${x.rank}`).join();
  const ok = line('spain', 'overall') === 'overall:1,spain:2' && line('spain', 'spain') === 'overall:1,spain:2'
    && line('spain', 'champions-league') === 'overall:1,spain:2,champions-league:7' && line(undefined, 'overall') === 'overall:1'
    && rankViewsOf(() => undefined, 'spain', 'overall').length === 0;
  console.log(`${ok ? 'pass' : 'FAIL'}  rank line: in Europe, in the league, and in the Champions League when it is shown`);
  if (!ok) failures++;
}

if (failures) { console.log(`\n${failures} check(s) failed.`); process.exit(1); }
console.log('\nAll player page checks pass.');
