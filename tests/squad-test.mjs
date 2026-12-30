// Checks the club page's Squad rules (src/app/data/squad.mjs) and their wording:
//   node tests/squad-test.mjs
import { existsSync, readFileSync } from 'node:fs';
import { squadGroups, squadRow, unscoredCount, shareOf, squadInOrder, squadTotalsOf, squadTotalsFile, deriveSquadTotals } from '../src/app/data/squad.mjs';
import { t } from '../src/app/text/text.mjs';

let failures = 0;
const check = (label, ok) => { console.log(`${ok ? 'pass' : 'FAIL'}  ${label}`); if (!ok) failures++; };

const p = (role, extra = {}) => ({ id: 1, addressName: 'x-1', name: 'X', position: 'F', role, ranked: true, score: 80, rank: 2, minutes: 1313, minutesShare: 88, ...extra });

const ranked = squadRow(p('striker'), 'champions-league');
check('ranked: score, rank, no date, no creator link', ranked.state === 'ranked' && ranked.score === 80 && ranked.rank === 2 && ranked.lastRankedDate === null && ranked.creatorScore === null);
check('the link carries ?c= for the view', squadRow(p('striker'), 'spain').search === '?c=la-liga' && squadRow(p('striker'), 'overall').search === '' && ranked.search === '?c=champions-league');

const off = squadRow(p('defender', { ranked: false, rank: null, score: 78.3, lastRankedDate: '2026-11-21', minutesShare: 35 }), 'overall');
check('not ranked: last score and date, no rank', off.state === 'unranked' && off.score === 78.3 && off.rank === null && off.lastRankedDate === '2026-11-21' && off.share === 35);

const never = squadRow(p('creator', { ranked: false, rank: null, score: null, lastRankedDate: null, minutesShare: 45 }), 'overall');
check('null score: dash state, no rank, no date', never.state === 'never' && never.score === null && never.rank === null && never.lastRankedDate === null);

const withCreator = squadRow(p('striker', { creatorScore: 88.2, creatorRank: 2 }), 'spain');
check('creator link opens his creator view in the same competition', withCreator.creatorScore === 88.2 && withCreator.creatorSearch === '?c=la-liga&r=creator' && squadRow(p('striker', { creatorScore: 50, creatorRank: 9 }), 'overall').creatorSearch === '?r=creator');
check('no creator rank (not ranked as a creator now): no creator link', squadRow(p('striker', { creatorScore: 48.7, creatorRank: null }), 'overall').creatorScore === null && squadRow(p('striker', { creatorScore: 48.7 }), 'overall').creatorScore === null);
check('a creator never gets a creator link', squadRow(p('creator', { creatorScore: 70, creatorRank: 3 }), 'overall').creatorScore === null);

check('share is a whole number from 0 to 100', shareOf({ minutesShare: 100 }) === 100 && shareOf({ minutesShare: 140 }) === 100 && shareOf({ minutesShare: -3 }) === 0 && shareOf({}) === 0);

const entry = { squad: [p('goalkeeper', { id: 1 }), p('defender', { id: 2 }), p('defender', { id: 3 }), p('striker', { id: 4 })], unscoredPlayers: 9 };
const g = squadGroups(entry);
check('four groups in the given order, empty groups left out, file order kept', g.groups.map(x => x.role).join() === 'goalkeeper,defender,striker' && g.groups[1].players.map(x => x.id).join() === '2,3' && g.count === 4);
check('an old file (no squad) or an empty one shows nothing', squadGroups({}) === null && squadGroups(null) === null && squadGroups({ squad: [] }) === null && squadGroups({ squad: 'x' }) === null);

const sentence = n => t('clubPage.squad.unscored', { count: n });
check('count sentence: plural', unscoredCount({ unscoredPlayers: 9 }) === 9 && sentence(9) === '9 more have played this season but not enough to be scored.');
check('count sentence: singular', sentence(1) === '1 more has played this season but not enough to be scored.');
check('count sentence: left out for 0 or a missing number', unscoredCount({ unscoredPlayers: 0 }) === 0 && unscoredCount({}) === 0 && unscoredCount({ unscoredPlayers: null }) === 0);
check('wording: rule line and rank lines', t('clubPage.squad.rule') === "A player is ranked once he has played at least half of his team's minutes."
  && t('clubPage.squad.rank.europe', { rank: 2, inCompetition: t('in.europe') }) === 'No. 2 in Europe' && t('clubPage.squad.rank.league', { rank: 3, inCompetition: t('in.la-liga') }) === 'No. 3 in La Liga'
  && t('clubPage.squad.rank.championsLeague', { rank: 4 }) === 'No. 4 in the Champions League' && t('clubPage.squad.players', { count: 17 }) === '17 players');

// The list: one order, ranked first; the season totals are the player's own.
const mixedSquad = { squad: [p('goalkeeper', { id: 1, ranked: false, rank: null }), p('defender', { id: 2 }), p('striker', { id: 3, addressName: 'y-3' }), p('striker', { id: 4, ranked: false, rank: null, score: null })] };
check('one list: everyone ranked first, then the others, both in group order', squadInOrder(mixedSquad).map(x => x.id).join() === '2,3,1,4' && squadInOrder({}).length === 0);
const playerFile = { rulesVersion: '3.1', views: { overall: { striker: { ranked: true, stats: { goals: 9, assists: 3, minutesPlayed: 900 } } }, spain: { striker: { ranked: false, stats: { goals: 1 } } } } };
check('totals are the player file\'s card stats, without minutes', JSON.stringify(squadTotalsOf(playerFile, 'overall', 'striker')) === '{"goals":9,"assists":3}');
check('no totals where he is not ranked in that role', squadTotalsOf(playerFile, 'spain', 'striker') === null && squadTotalsOf(playerFile, 'overall', 'creator') === null && squadTotalsOf(null, 'overall', 'striker') === null);
const derived = deriveSquadTotals({ rulesVersion: '3.1', views: { overall: mixedSquad } }, name => (name === 'y-3' ? playerFile : null));
check('the club\'s totals file holds one entry per ranked player with a page file', JSON.stringify(Object.keys(derived.views.overall)) === '["y-3"]' && derived.views.overall['y-3'].goals === 9 && squadTotalsFile('roma') === 'data-derived/squad-totals/roma.json');

// The built totals files (after the build and make-pages): every number equals the player's own file.
const distDir = new URL('../dist/', import.meta.url);
if (existsSync(new URL('data/clubs-index.json', distDir))) {
  const read = path => { try { return JSON.parse(readFileSync(new URL(path, distDir), 'utf8')); } catch { return null; } };
  let clubs = 0, values = 0, wrong = 0;
  for (const { addressName } of read('data/clubs-index.json').clubs) {
    const club = read(`data/clubs/${addressName}.json`);
    if (!club) continue;
    const file = read(squadTotalsFile(addressName));
    clubs++;
    for (const [view, e] of Object.entries(club.views)) {
      for (const member of squadInOrder(e)) {
        const want = squadTotalsOf(read(`data/players/${member.addressName}.json`), view, member.role);
        values += Object.keys(want ?? {}).length;
        if (JSON.stringify(file?.views?.[view]?.[member.addressName] ?? null) !== JSON.stringify(want)) wrong++;
      }
    }
  }
  check(`built squad totals: ${clubs} clubs, ${values} numbers, all equal to the players' own files`, clubs > 0 && values > 0 && wrong === 0);
}

// The real files, when they were downloaded next to the test (SQUAD_FILES=a.json,b.json).
for (const file of (process.env.SQUAD_FILES ?? '').split(',').filter(Boolean)) {
  const club = JSON.parse(readFileSync(file, 'utf8'));
  for (const [view, e] of Object.entries(club.views)) {
    const groups = squadGroups(e);
    check(`${club.addressName} ${view}: squad groups`, groups && groups.count === e.squad.length && e.squad.every(x => { const r = squadRow(x, view); return r.share === x.minutesShare && (r.state === 'ranked') === (x.ranked && x.score !== null); }));
  }
}

if (failures) { console.error(`${failures} check(s) failed`); process.exit(1); }
console.log('all squad checks passed');
