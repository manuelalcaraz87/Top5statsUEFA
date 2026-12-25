// The two directory pages' lists: every club, and every currently ranked player grouped by club.
// Plain JavaScript so the app, the page-writing step and the tests all use the same lists.

const byName = (a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) || a.addressName.localeCompare(b.addressName);

/** Every club of the clubs index, A to Z. */
export function clubsAlphabetical(clubs) {
  return [...clubs].sort(byName);
}

/**
 * The currently ranked players of the players index grouped by club: [{ club, clubAddress, players: [{ addressName, name }] }],
 * clubs A to Z and players A to Z. clubAddress is null when no club of the clubs index has that name.
 */
export function playersByClub(players, clubs) {
  const addressOf = new Map(clubs.map(c => [c.name, c.addressName]));
  const groups = new Map();
  for (const p of players) {
    if (!p.currentlyRanked) continue;
    if (!groups.has(p.club)) groups.set(p.club, []);
    groups.get(p.club).push({ addressName: p.addressName, name: p.name });
  }
  return [...groups.entries()]
    .map(([club, list]) => ({ club, clubAddress: addressOf.get(club) ?? null, players: list.sort(byName) }))
    .sort((a, b) => a.club.localeCompare(b.club, 'en', { sensitivity: 'base' }));
}
