// Checks the two files the build writes for the compare page, against the fetched data:
//   node tests/compare-files-test.mjs      (after pnpm build and node scripts/make-pages.mjs)
// data-derived/compare-top.json (the top four of every list) and data-derived/compare-index.json (what can be compared where).
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import {
  COMPARE_CATEGORIES, COMPARE_INDEX_FILE, COMPARE_TOP_FILE, TOP_COUNT, ROLE_BIT, decodeCompareIndex, decodeCompareTop, playerFits, clubFits, rolesInView, normaliseName, searchEntries,
} from '../src/app/data/compare.mjs';
import { VIEWS, rolesOf } from '../src/app/data/playerPage.mjs';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
let failures = 0;
const check = (label, ok) => { console.log(`${ok ? 'pass' : 'FAIL'}  ${label}`); if (!ok) failures++; };
const json = path => JSON.parse(readFileSync(dist + path, 'utf8'));

check('both files exist', existsSync(dist + COMPARE_TOP_FILE) && existsSync(dist + COMPARE_INDEX_FILE));
const scores = json('data/scores.json');
const topFile = json(COMPARE_TOP_FILE);
const indexFile = json(COMPARE_INDEX_FILE);

// ── compare-top.json ────────────────────────────────────────────────────────
const FILE_CATEGORY = { clubs: 'club', strikers: 'striker', creators: 'creator', defenders: 'defender', goalkeepers: 'goalkeeper' };
const top = decodeCompareTop(topFile);
check('top: shape (version, rules version, five categories)', topFile.v === 1 && topFile.rulesVersion === scores.rulesVersion && top !== null && COMPARE_CATEGORIES.every(c => top[c]));
let lists = 0, mismatches = [];
for (const category of COMPARE_CATEGORIES) {
  for (const view of VIEWS) {
    const list = scores.categories[FILE_CATEGORY[category]]?.[view];
    const wanted = (list ?? []).filter(e => e.addressName).sort((a, b) => a.rank - b.rank).slice(0, TOP_COUNT).map(e => e.addressName);
    const got = top[category]?.[view];
    if (!wanted.length) { if (got) mismatches.push(`${category}/${view} should be absent`); continue; }
    lists++;
    if (JSON.stringify(got) !== JSON.stringify(wanted)) mismatches.push(`${category}/${view}`);
  }
}
check(`top: the top four of all ${lists} lists match scores.json${mismatches.length ? ' (' + mismatches.slice(0, 3).join(', ') + ')' : ''}`, lists >= 30 && mismatches.length === 0);
check('top: every list has four names, no repeats', Object.values(top).every(v => Object.values(v).every(n => n.length === TOP_COUNT && new Set(n).size === n.length)));

// ── compare-index.json ──────────────────────────────────────────────────────
const index = decodeCompareIndex(indexFile);
const playersIndex = json('data/players-index.json').players;
const clubsIndex = json('data/clubs-index.json').clubs;
check('index: shape', indexFile.v === 1 && index !== null && Array.isArray(indexFile.k) && indexFile.k.length < indexFile.p.length);
check('index: one row for every player and club with a page', index.players.length === playersIndex.length && index.clubs.length === clubsIndex.length &&
  playersIndex.every((p, i) => index.players[i].addressName === p.addressName && index.players[i].name === p.name && index.players[i].currentlyRanked === p.currentlyRanked));
let roleProblems = [];
for (const entry of index.players) {
  const file = json(`data/players/${entry.addressName}.json`);
  if (entry.club !== (file.club?.name ?? '')) roleProblems.push(`${entry.addressName} club`);
  for (const view of VIEWS) {
    const fromFile = Object.keys(ROLE_BIT).filter(role => file.views[view]?.[role]);
    if (JSON.stringify(rolesInView(entry, view)) !== JSON.stringify(fromFile)) roleProblems.push(`${entry.addressName} ${view}`);
    for (const category of ['strikers', 'creators', 'defenders', 'goalkeepers']) {
      const role = { strikers: 'striker', creators: 'creator', defenders: 'defender', goalkeepers: 'goalkeeper' }[category];
      if (playerFits(entry, category, view) !== fromFile.includes(role)) roleProblems.push(`${entry.addressName} ${category} ${view}`);
    }
  }
  if (rolesOf(file).length === 0 && VIEWS.some(v => rolesInView(entry, v).length)) roleProblems.push(`${entry.addressName} has roles but his file has none`);
}
check(`index: the roles of all ${index.players.length} players, in every competition, match their page files${roleProblems.length ? ' (' + roleProblems.slice(0, 3).join(', ') + ')' : ''}`, roleProblems.length === 0);
let clubProblems = [];
for (const entry of index.clubs) {
  const file = json(`data/clubs/${entry.addressName}.json`);
  if (entry.name !== file.name) clubProblems.push(entry.addressName);
  for (const view of VIEWS) if (clubFits(entry, view) !== Boolean(file.views[view])) clubProblems.push(`${entry.addressName} ${view}`);
}
check(`index: the competitions of all ${index.clubs.length} clubs match their page files`, clubProblems.length === 0);
// The search box's order on the real names: five surnames that several players share.
const surnameOf = p => normaliseName(p.name).split(' ').slice(1);
for (const surname of ['mbappe', 'martinez', 'garcia', 'fernandez', 'silva']) {
  const found = searchEntries(index.players, surname.toUpperCase(), { limit: 100 });
  const holders = found.filter(p => surnameOf(p).some(w => w.startsWith(surname)));
  const ordered = holders.every((p, i) => i === 0 || Number(holders[i - 1].currentlyRanked) > Number(p.currentlyRanked) ||
    (holders[i - 1].currentlyRanked === p.currentlyRanked && holders[i - 1].score >= p.score));
  check(`search "${surname.toUpperCase()}": ${holders.length} players with the surname come first, ranked before not, highest score first (${found.slice(0, 3).map(p => `${p.name} ${p.score}`).join(', ')})`,
    holders.length >= 2 && found.slice(0, holders.length).every(p => holders.includes(p)) && ordered);
}
check('search "MBAPPE" shows Kylian Mbappé first', searchEntries(index.players, 'MBAPPE')[0]?.name === 'Kylian Mbappé');

const raw = readFileSync(dist + COMPARE_INDEX_FILE).length;
const zipped = gzipSync(readFileSync(dist + COMPARE_INDEX_FILE), { level: 9 }).length;
const plainRaw = readFileSync(dist + 'data/players-index.json').length + readFileSync(dist + 'data/clubs-index.json').length;
console.log(`      compare-index.json: ${raw} bytes raw, ${zipped} gzipped (the two plain indexes together: ${plainRaw} raw); compare-top.json: ${readFileSync(dist + COMPARE_TOP_FILE).length} raw`);
check('index: smaller than the two plain indexes it replaces on this page', raw < plainRaw);

if (failures) { console.log(`\n${failures} check(s) failed. Run the build and node scripts/make-pages.mjs first.`); process.exit(1); }
console.log('\nBoth compare files are right.');
