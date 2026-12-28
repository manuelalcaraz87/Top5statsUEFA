// Other names fans type when they look for a club on the compare page, beside the name the data shows.
// Keyed by the club's id in the data. The page's search list knows a club by its permanent page address, so each row
// carries that too. These words are only searched; they are never shown.
export const CLUB_SEARCH_NAMES = {
  47: ['tottenham', ['Spurs']],
  50: ['manchester-city', ['Man City']],
  33: ['manchester-united', ['Man United', 'Man Utd']],
  39: ['wolves', ['Wolves']],
  85: ['paris-saint-germain', ['PSG']],
  106: ['brest', ['Stade Brestois']],
  110: ['troyes', ['Estac']],
  157: ['bayern-munich', ['Bayern Munich']],
  163: ['gladbach', ['Gladbach']],
  167: ['hoffenheim', ['1899']],
  192: ['koln', ['Cologne']],
  228: ['sporting-cp', ['Sporting Lisbon']],
  496: ['juventus', ['Juve']],
  505: ['inter', ['Inter Milan']],
  529: ['barcelona', ['Barca']],
  530: ['atletico-madrid', ['Atleti']],
  531: ['athletic-club', ['Athletic Bilbao']],
  1026: ['lask', ['Linz']],
};

const BY_ADDRESS = new Map(Object.values(CLUB_SEARCH_NAMES));

/** The other names of the club at this page address; an empty list for every other address (players included). */
export function searchNamesOf(addressName) {
  return BY_ADDRESS.get(addressName) ?? [];
}
