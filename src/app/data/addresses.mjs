// The one list of page addresses. Read by the router in the app AND by the
// post-build step (scripts/make-pages.mjs) and its test. Plain JavaScript so
// both Node and the app can import it.

import { pageLanguage, t } from '../text/text.mjs';

// Internal league codes (epl, ucl, ...) are used all over the code and are NOT
// renamed. `slug` is the word used in the web address.

// Every address exists twice: in English at the root and in Spanish under /es/.
// The functions below work with the path *inside* a language ("/la-liga/clubes/");
// publicPath() puts the language's prefix in front ("/es/la-liga/clubes/").
// Their `language` argument defaults to the language of the page.

export const SITE_URL = 'https://top5stats.com';

export const LANGUAGES = ['en', 'es'];
const LANGUAGE_PREFIX = { en: '', es: '/es' };

/** "/la-liga/" -> "/es/la-liga/" for Spanish; unchanged for English. */
export function publicPath(path, language = pageLanguage()) {
  return LANGUAGE_PREFIX[language] + path;
}

export const LEAGUE_ADDRESSES = [
  { code: 'la-liga',    slug: 'la-liga' },
  { code: 'epl',        slug: 'premier-league' },
  { code: 'serie-a',    slug: 'serie-a' },
  { code: 'bundesliga', slug: 'bundesliga' },
  { code: 'ligue-1',    slug: 'ligue-1' },
  { code: 'ucl',        slug: 'champions-league' },
];

// The "Top 5" tab is the plain address (empty words).
export const TAB_ADDRESSES = [
  { id: 'top5',        slugs: { en: '',            es: '' } },
  { id: 'clubs',       slugs: { en: 'clubs',       es: 'clubes' } },
  { id: 'strikers',    slugs: { en: 'strikers',    es: 'delanteros' } },
  { id: 'creators',    slugs: { en: 'creators',    es: 'creadores' } },
  { id: 'defenders',   slugs: { en: 'defenders',   es: 'defensas' } },
  { id: 'goalkeepers', slugs: { en: 'goalkeepers', es: 'porteros' } },
];

/** The address word of a tab ('' for Top 5). */
export function tabSlug(tabId, language = pageLanguage()) {
  return TAB_ADDRESSES.find(tab => tab.id === tabId).slugs[language];
}

/** Path like "/la-liga/strikers/" for a league slug ('' = home) and tab slug ('' = Top 5). */
export function addressPath(leagueSlug = '', tabWord = '') {
  return '/' + [leagueSlug, tabWord].filter(Boolean).map(s => s + '/').join('');
}

/** Every address of one language, each ending in a slash (without the language's prefix). */
export function allAddresses(language = pageLanguage()) {
  const leagueSlugs = ['', ...LEAGUE_ADDRESSES.map(l => l.slug)];
  return leagueSlugs.flatMap(l => TAB_ADDRESSES.map(tab => addressPath(l, tab.slugs[language])));
}

/** Turns a URL path into { league, tab }, or null if it is not one of our addresses. */
export function parseAddress(pathname, language = pageLanguage()) {
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length > 2) return null;
  let league = null;
  if (parts.length && LEAGUE_ADDRESSES.some(l => l.slug === parts[0])) {
    league = LEAGUE_ADDRESSES.find(l => l.slug === parts[0]);
    parts.shift();
  }
  if (parts.length > 1) return null;
  const tab = parts.length ? TAB_ADDRESSES.find(t => t.slugs[language] && t.slugs[language] === parts[0]) : TAB_ADDRESSES[0];
  if (!tab) return null;
  return { league, tab };
}

/**
 * What goes in the page's head: its canonical link (never with parameters) and the
 * links to the same page in each language. x-default points at English.
 */
function headLinks(pathOf, language) {
  const url = l => SITE_URL + publicPath(pathOf(l), l);
  return {
    canonical: url(language),
    alternates: [...LANGUAGES.map(l => ({ hreflang: l, href: url(l) })), { hreflang: 'x-default', href: url('en') }],
  };
}

/** Longest title we aim for (characters). */
export const TITLE_LIMIT = 60;

/** A title with " | Top5Stats" after it, or without it when that would pass the limit. A name is never cut. */
export function fitTitle(base, language) {
  const full = base + t('pages.titleSuffix', {}, language);
  return full.length <= TITLE_LIMIT ? full : base;
}

/** Title, description, canonical link and language links for one address. */
export function pageInfo(league, tab, language = pageLanguage()) {
  const leagueName = league ? t(`leagues.${league.code}.name`, {}, language) : '';
  let title;
  let description;
  if (tab.id === 'top5') {
    title = league ? fitTitle(t('pages.title.league', { league: leagueName }, language), language) : t('pages.homeTitle', {}, language);
    description = league ? t('pages.descriptionLeague', { league: leagueName }, language) : t('pages.description', {}, language);
  } else {
    title = fitTitle(league ? t(`pages.title.leagueTab.${tab.id}`, { league: leagueName }, language) : t(`pages.title.tab.${tab.id}`, {}, language), language);
    description = league ? t(`pages.descriptionLeagueTab.${tab.id}`, { league: leagueName }, language) : t(`pages.descriptionTab.${tab.id}`, {}, language);
  }
  return {
    title,
    description,
    ...headLinks(l => addressPath(league?.slug ?? '', tab.slugs[l]), language),
  };
}

// ── Player and club pages ───────────────────────────────────────────────────
// One page per language per entry in players-index.json and clubs-index.json
// (published under /data/). The page file name is the entry's addressName.

export const ENTITY_KINDS = [
  { kind: 'player', folders: { en: 'players', es: 'jugadores' }, index: 'players-index.json', list: 'players' },
  { kind: 'club', folders: { en: 'clubs', es: 'clubes' }, index: 'clubs-index.json', list: 'clubs' },
];

/** Path like "/players/donyell-malen-249/". */
export function entityPath(kind, addressName, language = pageLanguage()) {
  const { folders } = ENTITY_KINDS.find(k => k.kind === kind);
  return `/${folders[language]}/${addressName}/`;
}

/** Turns a URL path into { kind, addressName }, or null if it is not a player or club address. */
export function parseEntityAddress(pathname, language = pageLanguage()) {
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length !== 2) return null;
  const found = ENTITY_KINDS.find(k => k.folders[language] === parts[0]);
  if (!found) return null;
  let addressName = parts[1];
  try { addressName = decodeURIComponent(addressName); } catch { return null; }
  return { kind: found.kind, addressName };
}

const ROLE_TAB = { striker: 'strikers', creator: 'creators', defender: 'defenders', goalkeeper: 'goalkeepers' };

/**
 * The head of one player or club page (the canonical never has ?c=). A player's title and description also name his club
 * and his main role: details = { club: 'Barcelona', role: 'striker' } (role is the file's word: striker, creator ...).
 */
export function entityPageInfo(kind, addressName, name, language = pageLanguage(), details = {}) {
  const params = kind === 'player' ? { name, club: details.club, role: t(`categories.${ROLE_TAB[details.role]}.noun`, {}, language) } : { name };
  return {
    title: fitTitle(t(kind === 'player' ? 'pages.title.player' : 'pages.title.club', params, language), language),
    description: t(kind === 'player' ? 'pages.descriptionPlayer' : 'pages.descriptionClub', params, language),
    ...headLinks(l => entityPath(kind, addressName, l), language),
  };
}

// ── Information pages ───────────────────────────────────────────────────────
// Pages that belong to no league and no tab. One address per language, each with its own words.

export const INFO_PAGES = [
  { id: 'howItWorks', slugs: { en: 'how-it-works', es: 'como-funciona' } },
  { id: 'compare', slugs: { en: 'compare', es: 'comparar' } },
  // The two directories: every currently ranked player grouped by club, and every club.
  { id: 'players', slugs: { en: 'players', es: 'jugadores' } },
  { id: 'allClubs', slugs: { en: 'all-clubs', es: 'todos-los-clubes' } },
];

/** Path like "/how-it-works/" (without the language's prefix). */
export function infoPath(id, language = pageLanguage()) {
  return `/${INFO_PAGES.find(p => p.id === id).slugs[language]}/`;
}

/** Every information page's address in one language, each ending in a slash (without the language's prefix). */
export function infoAddresses(language = pageLanguage()) {
  return INFO_PAGES.map(p => infoPath(p.id, language));
}

/** Turns a URL path into { id }, or null if it is not an information page. */
export function parseInfoAddress(pathname, language = pageLanguage()) {
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length !== 1) return null;
  const page = INFO_PAGES.find(p => p.slugs[language] === parts[0]);
  return page ? { id: page.id } : null;
}

/** The head of an information page: its own title and description, canonical link and links to both languages. */
export function infoPageInfo(id, language = pageLanguage()) {
  return {
    title: fitTitle(t(`pages.title.${id}`, {}, language), language),
    description: t(`pages.description${id[0].toUpperCase()}${id.slice(1)}`, {}, language),
    ...headLinks(l => infoPath(id, l), language),
  };
}

/** The same page in the other language, with its prefix; the home page when the address is not one of ours. */
export function twinPath(pathname, from, to) {
  const info = parseInfoAddress(pathname, from);
  if (info) return publicPath(infoPath(info.id, to), to);
  const entity = parseEntityAddress(pathname, from);
  if (entity) return publicPath(entityPath(entity.kind, entity.addressName, to), to);
  const address = parseAddress(pathname, from);
  return publicPath(address ? addressPath(address.league?.slug ?? '', address.tab.slugs[to]) : '/', to);
}
