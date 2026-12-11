// The one list of page addresses. Read by the router in the app AND by the
// post-build step (scripts/make-pages.mjs) and its test. Plain JavaScript so
// both Node and the app can import it.
//
// Internal league codes (epl, ucl, ...) are used all over the code and are NOT
// renamed. `slug` is the word used in the web address.

export const SITE_URL = 'https://top5stats.com';

export const LEAGUE_ADDRESSES = [
  { code: 'la-liga',    slug: 'la-liga',          name: 'La Liga' },
  { code: 'epl',        slug: 'premier-league',   name: 'Premier League' },
  { code: 'serie-a',    slug: 'serie-a',          name: 'Serie A' },
  { code: 'bundesliga', slug: 'bundesliga',       name: 'Bundesliga' },
  { code: 'ligue-1',    slug: 'ligue-1',          name: 'Ligue 1' },
  { code: 'ucl',        slug: 'champions-league', name: 'Champions League' },
];

// The "Top 5" tab is the plain address (empty slug).
export const TAB_ADDRESSES = [
  { id: 'top5',        slug: '',            word: '' },
  { id: 'clubs',       slug: 'clubs',       word: 'clubs' },
  { id: 'strikers',    slug: 'strikers',    word: 'strikers' },
  { id: 'creators',    slug: 'creators',    word: 'creators' },
  { id: 'defenders',   slug: 'defenders',   word: 'defenders' },
  { id: 'goalkeepers', slug: 'goalkeepers', word: 'goalkeepers' },
];

export const HOME_TITLE = 'Top5Stats – Top 5 European league stats';

/** Path like "/la-liga/strikers/" for a league slug ('' = home) and tab slug ('' = Top 5). */
export function addressPath(leagueSlug = '', tabSlug = '') {
  return '/' + [leagueSlug, tabSlug].filter(Boolean).map(s => s + '/').join('');
}

/** Every address on the site, each ending in a slash. */
export function allAddresses() {
  const leagueSlugs = ['', ...LEAGUE_ADDRESSES.map(l => l.slug)];
  return leagueSlugs.flatMap(l => TAB_ADDRESSES.map(t => addressPath(l, t.slug)));
}

/** Turns a URL path into { league, tab }, or null if it is not one of our addresses. */
export function parseAddress(pathname) {
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length > 2) return null;
  let league = null;
  if (parts.length && LEAGUE_ADDRESSES.some(l => l.slug === parts[0])) {
    league = LEAGUE_ADDRESSES.find(l => l.slug === parts[0]);
    parts.shift();
  }
  if (parts.length > 1) return null;
  const tab = parts.length ? TAB_ADDRESSES.find(t => t.slug && t.slug === parts[0]) : TAB_ADDRESSES[0];
  if (!tab) return null;
  return { league, tab };
}

/** Page title and canonical link for one address. */
export function pageInfo(league, tab) {
  const canonical = SITE_URL + addressPath(league?.slug ?? '', tab.slug);
  let title;
  if (!league && !tab.word) title = HOME_TITLE;
  else title = [league?.name, league ? tab.word : capitalise(tab.word)].filter(Boolean).join(' ') + ' · Top5Stats';
  return { title, canonical };
}

function capitalise(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
