// The one list of page addresses. Read by the router in the app AND by the
// post-build step (scripts/make-pages.mjs) and its test. Plain JavaScript so
// both Node and the app can import it.

import { t } from '../text/text.mjs';

// Internal league codes (epl, ucl, ...) are used all over the code and are NOT
// renamed. `slug` is the word used in the web address.

export const SITE_URL = 'https://top5stats.com';

export const LEAGUE_ADDRESSES = [
  { code: 'la-liga',    slug: 'la-liga' },
  { code: 'epl',        slug: 'premier-league' },
  { code: 'serie-a',    slug: 'serie-a' },
  { code: 'bundesliga', slug: 'bundesliga' },
  { code: 'ligue-1',    slug: 'ligue-1' },
  { code: 'ucl',        slug: 'champions-league' },
];

// The "Top 5" tab is the plain address (empty slug).
export const TAB_ADDRESSES = [
  { id: 'top5',        slug: '' },
  { id: 'clubs',       slug: 'clubs' },
  { id: 'strikers',    slug: 'strikers' },
  { id: 'creators',    slug: 'creators' },
  { id: 'defenders',   slug: 'defenders' },
  { id: 'goalkeepers', slug: 'goalkeepers' },
];

export const HOME_TITLE = t('pages.homeTitle');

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
  const leagueName = league ? t(`leagues.${league.code}.name`) : '';
  let title;
  if (tab.id === 'top5') title = league ? t('pages.title.league', { league: leagueName }) : HOME_TITLE;
  else title = league ? t(`pages.title.leagueTab.${tab.id}`, { league: leagueName }) : t(`pages.title.tab.${tab.id}`);
  return { title, canonical };
}

// ── Player and club pages ───────────────────────────────────────────────────
// One page per entry in players-index.json and clubs-index.json (published
// under /data/). The page file name is the entry's addressName.

export const ENTITY_KINDS = [
  { kind: 'player', folder: 'players', index: 'players-index.json', list: 'players' },
  { kind: 'club', folder: 'clubs', index: 'clubs-index.json', list: 'clubs' },
];

/** Path like "/players/donyell-malen-249/". */
export function entityPath(kind, addressName) {
  const { folder } = ENTITY_KINDS.find(k => k.kind === kind);
  return `/${folder}/${addressName}/`;
}

/** Turns a URL path into { kind, addressName }, or null if it is not a player or club address. */
export function parseEntityAddress(pathname) {
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length !== 2) return null;
  const found = ENTITY_KINDS.find(k => k.folder === parts[0]);
  if (!found) return null;
  let addressName = parts[1];
  try { addressName = decodeURIComponent(addressName); } catch { return null; }
  return { kind: found.kind, addressName };
}

/** Page title and canonical link of one player or club page (the canonical never has ?c=). */
export function entityPageInfo(kind, addressName, name) {
  return {
    title: t(kind === 'player' ? 'pages.title.player' : 'pages.title.club', { name }),
    canonical: SITE_URL + entityPath(kind, addressName),
  };
}
