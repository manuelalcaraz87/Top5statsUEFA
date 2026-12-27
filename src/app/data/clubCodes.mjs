// The three-letter code of a club, used by the club badge (ClubCrest.tsx) and the season chart (SeasonChart.tsx).
// Plain JavaScript so Node tests can import it (tests/club-codes-test.mjs).

/**
 * Fixed codes, for clubs whose worked-out code would be shared with another club, would read badly, or would change
 * when the club's display name is corrected. Keyed by the club's id in the data, never by its name. The second value is
 * the club's permanent page address: the season chart knows an opponent by its address and not by its id.
 */
export const FIXED_CLUB_CODES = {
  52: ['crystal-palace', 'CRY'],
  55: ['brentford', 'BRE'],
  64: ['hull-city', 'HUL'],
  66: ['aston-villa', 'AVL'],
  91: ['monaco', 'MON'],
  106: ['brest', 'BST'],
  110: ['troyes', 'TRO'],
  111: ['le-havre', 'HAV'],
  157: ['bayern-munich', 'BAY'],
  160: ['freiburg', 'FRE'],
  162: ['werder-bremen', 'WER'],
  163: ['gladbach', 'BMG'],
  164: ['mainz', 'MAI'],
  165: ['dortmund', 'DOR'],
  168: ['leverkusen', 'B04'],
  169: ['frankfurt', 'FRA'],
  170: ['augsburg', 'AUG'],
  172: ['stuttgart', 'STU'],
  173: ['rb-leipzig', 'RBL'],
  174: ['schalke', 'SCH'],
  182: ['union-berlin', 'UNB'],
  185: ['paderborn', 'PAD'],
  192: ['koln', 'KOL'],
  197: ['psv', 'PSV'],
  212: ['porto', 'POR'],
  327: ['bodo-glimt', 'BOD'],
  489: ['ac-milan', 'MIL'],
  497: ['roma', 'ROM'],
  530: ['atletico-madrid', 'ATM'],
  531: ['athletic-club', 'ATH'],
  538: ['celta-vigo', 'CEL'],
  543: ['real-betis', 'BET'],
  544: ['deportivo-la-coruna', 'DEP'],
  548: ['real-sociedad', 'RSO'],
  550: ['shakhtar', 'SHA'],
  560: ['slavia-prague', 'SLA'],
  569: ['club-brugge', 'BRU'],
  575: ['aek-athens', 'AEK'],
  656: ['slovan-bratislava', 'SLO'],
  728: ['rayo-vallecano', 'RAY'],
  1026: ['lask', 'LAS'],
  1298: ['le-mans', 'LEM'],
  1579: ['monza', 'MZA'],
  1660: ['elversberg', 'ELV'],
  4665: ['racing-santander', 'RAC'],
  13976: ['sabah-fa', 'SAB'],
};

const CODE_BY_ADDRESS = new Map(Object.values(FIXED_CLUB_CODES));

/** The code worked out from a name, for every other club: "Real Madrid" -> "RMA", "Paris Saint Germain" -> "PSG", "Lyon" -> "LYO". */
export function codeFromName(name) {
  const plain = String(name ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '');
  const words = plain.split(/[^A-Za-z]+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  if (words.length === 2) return (words[0][0] + words[1].slice(0, 2)).toUpperCase();
  return words.slice(0, 3).map(w => w[0]).join('').toUpperCase();
}

/**
 * The code of a club: its fixed code (found by id, or by page address where there is no id), otherwise the one worked
 * out from its name. `id` and `addressName` may be missing.
 */
export function clubCode({ id, addressName, name }) {
  return FIXED_CLUB_CODES[id]?.[1] ?? CODE_BY_ADDRESS.get(addressName) ?? codeFromName(name);
}
