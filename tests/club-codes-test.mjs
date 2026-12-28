// Checks the three-letter club codes (src/app/data/clubCodes.mjs) and the clubs' other search names (searchNames.mjs):
//   node tests/club-codes-test.mjs        (needs the club list in dist/data/, as the other data tests do)
// No two clubs may share a code, under the names in the data and under the corrected names
// (tests/fixtures/club-names-new.json: club id -> new display name), and every other name must find its club under both.
import { readFileSync } from 'node:fs';
import { FIXED_CLUB_CODES, clubCode } from '../src/app/data/clubCodes.mjs';
import { CLUB_SEARCH_NAMES } from '../src/app/data/searchNames.mjs';
import { searchEntries } from '../src/app/data/compare.mjs';

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const clubs = read('../dist/data/clubs-index.json').clubs;
const corrected = read('./fixtures/club-names-new.json');

let failures = 0;
const check = (label, ok, detail = '') => { console.log(`${ok ? 'pass' : 'FAIL'}  ${label}${ok || !detail ? '' : `: ${detail}`}`); if (!ok) failures++; };

const NAMES = { 'the names in the data': club => club.name, 'the corrected names': club => corrected[club.id] ?? club.name };
for (const [which, nameOf] of Object.entries(NAMES)) {
  const byCode = new Map();
  for (const club of clubs) {
    const code = clubCode({ id: club.id, name: nameOf(club) });
    byCode.set(code, [...(byCode.get(code) ?? []), nameOf(club)]);
  }
  const shared = [...byCode].filter(([, names]) => names.length > 1).map(([code, names]) => `${code} = ${names.join(', ')}`);
  check(`no two of the ${clubs.length} clubs share a code (${which})`, shared.length === 0, shared.join('; '));
  check(`every code is three letters or digits (${which})`, [...byCode.keys()].every(code => /^[A-Z0-9]{3}$/.test(code)));
  check(`the badge (by address) and the season chart give the same code (${which})`, clubs.every(c => clubCode({ id: c.id, name: nameOf(c) }) === clubCode({ addressName: c.addressName, name: nameOf(c) })));
}

const wanted = { brest: 'BST', brentford: 'BRE', monaco: 'MON', monza: 'MZA', 'ac-milan': 'MIL', 'atletico-madrid': 'ATM', 'bayern-munich': 'BAY', gladbach: 'BMG', 'real-sociedad': 'RSO', 'racing-santander': 'RAC' };
for (const [addressName, code] of Object.entries(wanted)) check(`${addressName} is ${code}`, clubCode({ addressName, name: '' }) === code);

const byId = new Map(clubs.map(c => [c.id, c]));
for (const [label, table] of [['code', FIXED_CLUB_CODES], ['search', CLUB_SEARCH_NAMES]]) {
  const wrong = Object.entries(table).filter(([id, [addressName]]) => byId.has(Number(id)) && byId.get(Number(id)).addressName !== addressName);
  check(`every id in the ${label} table has that club's page address`, wrong.length === 0, wrong.map(([id, [a]]) => `${id} ${a}`).join('; '));
}

// Every other name finds its club first or beside the clubs that share the word. A club that is not in this season's
// data (Wolves) is added to the list searched, so that its row is tested too.
for (const [which, nameOf] of Object.entries(NAMES)) {
  const entries = clubs.map(c => ({ addressName: c.addressName, name: nameOf(c) }));
  for (const [id, [addressName]] of Object.entries(CLUB_SEARCH_NAMES)) if (!byId.has(Number(id))) entries.push({ addressName, name: 'Wolverhampton Wanderers' });
  for (const [, [addressName, words]] of Object.entries(CLUB_SEARCH_NAMES)) {
    for (const word of words) {
      const found = searchEntries(entries, word).map(e => e.addressName);
      check(`"${word}" finds ${addressName} (${which})`, found[0] === addressName, `found ${found.join(', ') || 'nothing'}`);
    }
  }
}

if (failures) { console.log(`\n${failures} check(s) failed.`); process.exit(1); }
console.log('\nAll club code and search name checks pass.');
