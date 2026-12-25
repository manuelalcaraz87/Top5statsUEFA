// What a search engine (or a visitor with scripts turned off) reads on every page: the page's real content as plain
// HTML, written at build time from the same data files the app reads. scripts/make-pages.mjs puts it inside the app's
// root element; the app replaces it when it starts. Plain JavaScript with the language passed in everywhere, so the
// build, the tests and the app can all import it. Nothing here is typed by hand: names, scores and ranks come from the
// data, words from the wording file.

import { t, tryText, hasText } from '../text/text.mjs';
import { formatFixed, formatGrouped, formatOneDecimal, formatWeightNumber } from '../text/format.mjs';
import {
  INFO_PAGES, LANGUAGES, LEAGUE_ADDRESSES, SITE_URL, TAB_ADDRESSES, addressPath, entityPageInfo, entityPath, infoPageInfo, infoPath, pageInfo, publicPath, tabSlug,
} from './addresses.mjs';
import { ROLE_ORDER, STAT_KEYS, TAB_OF_CATEGORY, VIEWS, defaultRole, leagueCodeOfView, rolesOf } from './playerPage.mjs';
import { CATEGORY_OF_TAB_ID, cardStatKeys, formatStatValue } from './statsV31.mjs';
import { squadGroups, squadRow } from './squad.mjs';
import { PAGE_CATEGORIES, deriveHowItWorks, weightsFor } from './howItWorks.mjs';
import { compareHref, deriveCompareTop } from './compare.mjs';
import { clubsAlphabetical, playersByClub } from './directory.mjs';

/** Players listed on a list page (clubs are all listed). */
export const PLAYER_LIMIT = 20;
/** Players per category shown on the "Top 5" overview pages. */
const OVERVIEW_LIMIT = 5;

export const SITE_NAME = 'Top5Stats';
const LOCALES = { en: 'en_GB', es: 'es_MX' };
const TAB_IDS = TAB_ADDRESSES.map(tab => tab.id);
const CATEGORY_TABS = TAB_IDS.filter(id => id !== 'top5');
const LIST_OF_LEAGUE = Object.fromEntries(VIEWS.filter(v => leagueCodeOfView(v)).map(v => [leagueCodeOfView(v), v]));
const LEAGUE_OF_COMPETITION = { 'La Liga': 'la-liga', 'Premier League': 'epl', 'Serie A': 'serie-a', Bundesliga: 'bundesliga', 'Ligue 1': 'ligue-1', 'Champions League': 'ucl' };
const ROLE_OF_TAB = { strikers: 'striker', creators: 'creator', defenders: 'defender', goalkeepers: 'goalkeeper' };

// ── Small helpers ───────────────────────────────────────────────────────────

export const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const text = (language, key, params = {}) => t(key, params, language);
const score = (language, n) => (typeof n === 'number' ? formatOneDecimal(language, n) : '–');
const link = (href, label) => `<a href="${esc(href)}">${esc(label)}</a>`;
const lower = (language, s) => s.toLocaleLowerCase(language);

/** A text whose {placeholders} named in `html` are filled with ready-made HTML (links); every other word is escaped. */
function rich(language, key, params, html) {
  const marks = Object.fromEntries(Object.keys(html).map(k => [k, `${k}`]));
  let out = esc(t(key, { ...params, ...marks }, language));
  for (const [k, value] of Object.entries(html)) out = out.replace(`${k}`, () => value);
  return out;
}

/** "19 Dec 2026" / "19 dic 2026", always in the same format whatever machine builds the site. */
function dayText(language, day) {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString(language === 'es' ? 'es-MX' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** A rank cell; only rank 1 is gold. */
const rankCell = rank => `<td class="sp-rank${rank === 1 ? ' sp-first' : ''}">${rank}</td>`;
const leagueName = (language, code) => text(language, `leagues.${code}.name`);
const viewName = (language, view) => (leagueCodeOfView(view) ? leagueName(language, leagueCodeOfView(view)) : text(language, 'playerPage.competitions.all'));
const roleNoun = (language, role) => text(language, `categories.${TAB_OF_CATEGORY[role]}.noun`);

/** "No. 3 striker in Europe" (the page's own sentence). */
function rankSentence(language, rank, noun, view) {
  const code = leagueCodeOfView(view);
  if (!code) return text(language, 'playerPage.rank.europe', { rank, role: noun, inCompetition: text(language, 'in.europe') });
  if (code === 'ucl') return text(language, 'playerPage.rank.championsLeague', { rank, role: noun });
  return text(language, 'playerPage.rank.league', { rank, role: noun, inCompetition: text(language, `in.${code}`) });
}

function clubRankSentence(language, rank, view) {
  return text(language, `clubPage.rank.${leagueCodeOfView(view) ?? 'europe'}`, { rank });
}

/** Rules v3.1 and newer: the stats block of v3.1. */
function isV31(file) {
  const match = /^(\d+)\.(\d+)/.exec(String(file?.rulesVersion ?? ''));
  return !!match && (Number(match[1]) > 3 || (Number(match[1]) === 3 && Number(match[2]) >= 1));
}

/** An ingredient's name from its key (the Champions League has wording of its own for some). */
function ingredientLabel(language, item, list) {
  const championsKey = `${item.key}ChampionsLeague`;
  const key = list === 'champions-league' && hasText(`ingredients.${championsKey}`, language) ? championsKey : item.key;
  return tryText(`ingredients.${key}`, {}, language) ?? item.label ?? item.key;
}

function ingredientTable(language, ingredients, list, caption) {
  if (!ingredients || ingredients.length === 0) return '';
  const rows = ingredients.map(i => `<tr><th scope="row">${esc(ingredientLabel(language, i, list))}</th><td>${esc(text(language, 'scores.weight', { value: formatWeightNumber(language, i.weight) }))}</td></tr>`);
  return `<table class="sp-table"><caption>${esc(caption)}</caption><thead><tr><th scope="col">${esc(text(language, 'static.table.ingredient'))}</th><th scope="col">${esc(text(language, 'static.table.weight'))}</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

/** The card stats of an entry as a definition list: what the page's stat cards show. */
function statsList(language, tabId, category, stats, file) {
  if (!stats) return '';
  const v31 = isV31(file);
  const keys = v31 ? cardStatKeys(category, stats) : tabId === 'clubs' ? ['points', 'wonDrawnLost', 'goalsScored', 'goalsConceded', 'cleanSheets'] : STAT_KEYS[category];
  const grouped = n => formatGrouped(language, n);
  const rows = keys.map(key => {
    const label = v31 ? (tryText(`statsV31.${tabId}.${key}`, {}, language) ?? key) : text(language, `stats.${tabId}.${key}`);
    const value = v31 ? formatStatValue(key, stats[key], label, (n, d) => formatFixed(language, n, d), grouped) : String(stats[key] ?? '–');
    return `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`;
  });
  return rows.length ? `<dl class="sp-stats">${rows.join('')}</dl>` : '';
}

// ── The page's frame: the site's name, the ways around, the footer ─────────────────────────────

/** The same page in the other language, as a public path. */
function nav(language, currentPath) {
  const list = (items) => `<ul>${items.map(([href, label, current]) => `<li>${link(href, label).replace('<a ', current ? '<a aria-current="page" ' : '<a ')}</li>`).join('')}</ul>`;
  const here = path => currentPath === path;
  const competitions = [['/', text(language, 'tabs.top5')], ...LEAGUE_ADDRESSES.map(l => [addressPath(l.slug), leagueName(language, l.code)])]
    .map(([path, label]) => [publicPath(path, language), label, here(path)]);
  const more = [
    [infoPath('compare', language), text(language, 'compare.nav')],
    [infoPath('howItWorks', language), text(language, 'footer.howItWorks')],
    [infoPath('players', language), text(language, 'footer.players')],
    [infoPath('allClubs', language), text(language, 'footer.allClubs')],
  ].map(([path, label]) => [publicPath(path, language), label, here(path)]);
  return `<nav class="sp-nav" aria-label="${esc(text(language, 'static.nav.label'))}">${list(competitions)}${list(more)}</nav>`;
}

/** The whole static page: header with the language link, the main content and the footer. */
export function frame(language, { path, twin, main }) {
  const other = LANGUAGES.find(l => l !== language);
  return `<div class="sp" data-static-page>
<header class="sp-header">
<p class="sp-brand">${link(publicPath('/', language), SITE_NAME)}</p>
${nav(language, path)}
<p class="sp-lang"><a href="${esc(twin)}" hreflang="${other}" lang="${other}">${esc(text(language, 'languageSwitch.name'))}</a></p>
</header>
<main class="sp-main">
${main}
</main>
<footer class="sp-footer">
<p>${esc(text(language, 'footer.notice'))}</p>
<p>${link(publicPath(infoPath('howItWorks', language), language), text(language, 'footer.howItWorks'))} · ${link(publicPath(infoPath('compare', language), language), text(language, 'footer.compare'))} · ${link(publicPath(infoPath('players', language), language), text(language, 'footer.players'))} · ${link(publicPath(infoPath('allClubs', language), language), text(language, 'footer.allClubs'))}</p>
</footer>
</div>`;
}

// ── The data the pages are built from ──────────────────────────────────────────────────────────

/**
 * data: { scores, playersIndex, clubsIndex, readPlayer(addressName), readClub(addressName) }, the published files as objects.
 * Returns what the page builders below need to look things up.
 */
function context(data) {
  const clubByName = new Map(data.clubsIndex.clubs.map(c => [c.name, c.addressName]));
  const nameOf = new Map([...data.playersIndex.players, ...data.clubsIndex.clubs].map(e => [e.addressName, e.name]));
  return { ...data, clubByName, nameOf, lastmod: String(data.scores.generatedAt).slice(0, 10), howItWorks: deriveHowItWorks(data.scores), compareTop: deriveCompareTop(data.scores) };
}

const listOf = (ctx, tabId, view) =>
  [...(ctx.scores.categories?.[CATEGORY_OF_TAB_ID[tabId]]?.[view] ?? [])].sort((a, b) => a.rank - b.rank);

// ── List pages ───────────────────────────────────────────────────────────────────────────────

function rankTable(ctx, language, tabId, rows, caption) {
  const isClub = tabId === 'clubs';
  const head = [text(language, 'static.table.rank'), text(language, isClub ? 'static.table.club' : 'static.table.player'), ...(isClub ? [] : [text(language, 'static.table.club')]), text(language, 'common.topScore')];
  const body = rows.map(e => {
    const page = e.addressName ? link(publicPath(entityPath(isClub ? 'club' : 'player', e.addressName, language), language), e.name) : esc(e.name);
    const clubAddress = isClub ? null : ctx.clubByName.get(e.club);
    const club = isClub ? '' : `<td>${clubAddress ? link(publicPath(entityPath('club', clubAddress, language), language), e.club) : esc(e.club)}</td>`;
    return `<tr>${rankCell(e.rank)}<th scope="row">${page}</th>${club}<td class="sp-score">${score(language, e.score)}</td></tr>`;
  });
  return `<table class="sp-table"><caption>${esc(caption)}</caption><thead><tr>${head.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${body.join('')}</tbody></table>`;
}

function listLinks(language, league, tabId) {
  const leagueSlug = league?.slug ?? '';
  const tabs = TAB_IDS.filter(id => id !== tabId).map(id => link(publicPath(addressPath(leagueSlug, tabSlug(id, language)), language), text(language, `tabs.${id}`)));
  const competitions = [{ slug: '', name: '' }, ...LEAGUE_ADDRESSES.map(l => ({ slug: l.slug, name: leagueName(language, l.code) }))]
    .filter(c => c.slug !== leagueSlug)
    .map(c => link(publicPath(addressPath(c.slug, tabSlug(tabId, language)), language), c.slug ? c.name : text(language, 'static.list.allEurope')));
  return `<section class="sp-links"><h2>${esc(text(language, 'static.list.otherLists'))}</h2><ul>${tabs.map(l => `<li>${l}</li>`).join('')}</ul>
<h2>${esc(text(language, 'static.list.otherCompetitions'))}</h2><ul>${competitions.map(l => `<li>${l}</li>`).join('')}</ul></section>`;
}

/** One list page: the home page, a competition's page, or one category of either. */
function listPage(ctx, language, league, tabId) {
  const view = league ? LIST_OF_LEAGUE[league.code] : 'overall';
  const leagueSlug = league?.slug ?? '';
  const where = league ? text(language, `in.${league.code}`) : text(language, 'in.europe');
  const name = league ? leagueName(language, league.code) : '';
  const path = addressPath(leagueSlug, tabSlug(tabId, language));
  const info = pageInfo(league, TAB_ADDRESSES.find(tab => tab.id === tabId), language);
  let h1;
  let intro;
  let content;
  if (tabId === 'top5') {
    h1 = league ? text(language, 'static.h1.league', { league: name }) : text(language, 'static.h1.home');
    intro = league ? text(language, 'static.intro.league', { league: name }) : text(language, 'static.intro.home');
    content = CATEGORY_TABS.map(id => {
      const rows = listOf(ctx, id, view).slice(0, OVERVIEW_LIMIT);
      if (rows.length === 0) return '';
      const label = text(language, `categories.${id}.label`);
      const all = link(publicPath(addressPath(leagueSlug, tabSlug(id, language)), language), text(language, 'static.list.seeAll', { category: lower(language, label) }));
      return `<section><h2>${esc(text(language, 'static.list.leaders', { category: label }))}</h2>${rankTable(ctx, language, id, rows, text(language, 'static.list.leaders', { category: label }))}<p>${all}</p></section>`;
    }).join('\n');
  } else {
    const label = text(language, `categories.${tabId}.label`);
    const rows = listOf(ctx, tabId, view).slice(0, tabId === 'clubs' ? Infinity : PLAYER_LIMIT);
    h1 = league ? text(language, 'static.h1.leagueTab', { league: name, category: label }) : text(language, 'static.h1.homeTab', { category: label });
    intro = tabId === 'clubs'
      ? text(language, 'static.intro.clubs', { count: rows.length, inCompetition: where })
      : text(language, 'static.intro.players', { count: rows.length, category: lower(language, label), inCompetition: where });
    content = rows.length ? rankTable(ctx, language, tabId, rows, h1) : `<p>${esc(text(language, 'common.noCurrentData'))}</p>`;
  }
  const crumbs = [{ name: SITE_NAME, path: publicPath('/', language) }];
  if (league) crumbs.push({ name: name, path: publicPath(addressPath(leagueSlug), language) });
  if (tabId !== 'top5') crumbs.push({ name: text(language, `tabs.${tabId}`), path: publicPath(path, language) });
  return {
    id: `list:${leagueSlug}:${tabId}`, kind: 'list', language, path: publicPath(path, language), innerPath: path,
    h1, title: info.title, description: info.description, canonical: info.canonical, alternates: info.alternates,
    main: `<h1>${esc(h1)}</h1>\n<p class="sp-lead">${esc(intro)}</p>\n${content}\n${listLinks(language, league, tabId)}`,
    crumbs, entity: league || tabId !== 'top5' ? null : { type: 'WebSite', name: SITE_NAME, url: info.canonical },
    indexable: true,
  };
}

// ── Player pages ─────────────────────────────────────────────────────────────────────────────

/** A player or club whose page file is missing from the data: just its name, a way home, and no invitation to search engines. */
function fallbackPage(language, kind, entry) {
  const info = entityPageInfo(kind, entry.addressName, entry.name, language, { club: entry.club ?? '', role: 'creator' });
  const path = entityPath(kind, entry.addressName, language);
  return {
    id: `${kind}:${entry.addressName}`, kind, language, path: publicPath(path, language), innerPath: path,
    h1: entry.name, title: info.title, description: info.description, canonical: info.canonical, alternates: info.alternates,
    main: `<h1>${esc(entry.name)}</h1>\n<p>${link(publicPath('/', language), SITE_NAME)}</p>`, crumbs: [], entity: null, indexable: false, missingFile: true,
  };
}

function playerPage(ctx, language, entry) {
  const file = ctx.readPlayer(entry.addressName);
  if (!file) return fallbackPage(language, 'player', entry);
  const roles = rolesOf(file);
  const role = defaultRole(file.position, roles);
  const tabId = TAB_OF_CATEGORY[role];
  const noun = roleNoun(language, role);
  const club = file.club;
  const clubHref = publicPath(entityPath('club', club.addressName, language), language);
  const rankedRows = [];
  const unrankedRows = [];
  for (const r of roles) {
    for (const view of VIEWS) {
      const e = file.views[view]?.[r];
      if (!e) continue;
      if (e.ranked) rankedRows.push({ role: r, view, rank: e.rank, score: e.score });
      else unrankedRows.push({ role: r, view, score: e.lastRanked.score, date: e.lastRanked.date });
    }
  }
  const primaryView = VIEWS.find(v => file.views[v]?.[role]);
  const primary = primaryView ? file.views[primaryView][role] : null;
  const source = primary ? (primary.ranked ? primary : primary.lastRanked) : null;
  const leagueCode = [...rankedRows.map(r => LEAGUE_OF_COMPETITION[file.views[r.view][r.role].competition]), ...VIEWS.map(v => (v !== 'overall' && v !== 'champions-league' && file.views[v] ? leagueCodeOfView(v) : ''))].find(Boolean) ?? '';
  const league = LEAGUE_ADDRESSES.find(l => l.code === leagueCode);

  const parts = [`<h1>${esc(file.name)}</h1>`];
  parts.push(`<p class="sp-lead">${rich(language, 'static.player.summary', { name: file.name, role: noun }, { club: link(clubHref, club.name) })}</p>`);
  if (rankedRows.length) {
    const first = rankedRows.find(r => r.role === role && r.view === primaryView) ?? rankedRows[0];
    parts.push(`<p>${esc(rankSentence(language, first.rank, roleNoun(language, first.role), first.view))}. ${esc(text(language, 'static.player.scoreIs', { score: score(language, first.score) }))}</p>`);
    const showRole = roles.length > 1;
    const head = [text(language, 'static.table.competition'), ...(showRole ? [text(language, 'static.table.role')] : []), text(language, 'static.table.rank'), text(language, 'common.topScore')];
    const body = rankedRows.map(r => `<tr><th scope="row">${esc(viewName(language, r.view))}</th>${showRole ? `<td>${esc(roleNoun(language, r.role))}</td>` : ''}${rankCell(r.rank)}<td class="sp-score">${score(language, r.score)}</td></tr>`);
    parts.push(`<section><h2>${esc(text(language, 'static.player.rankedHeading', { name: file.name }))}</h2><table class="sp-table"><caption>${esc(text(language, 'static.player.rankedHeading', { name: file.name }))}</caption><thead><tr>${head.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${body.join('')}</tbody></table></section>`);
  }
  if (unrankedRows.length) {
    const latest = [...unrankedRows].sort((a, b) => b.date.localeCompare(a.date))[0];
    if (!rankedRows.length) {
      parts.push(`<p class="sp-note">${esc(text(language, 'static.player.notRanked', { name: file.name, score: score(language, latest.score), date: dayText(language, latest.date) }))}</p>`);
    }
    const showRole = roles.length > 1;
    const head = [text(language, 'static.table.competition'), ...(showRole ? [text(language, 'static.table.role')] : []), text(language, 'static.table.lastScore'), text(language, 'static.table.lastDate')];
    const body = unrankedRows.map(r => `<tr><th scope="row">${esc(viewName(language, r.view))}</th>${showRole ? `<td>${esc(roleNoun(language, r.role))}</td>` : ''}<td class="sp-score">${score(language, r.score)}</td><td>${esc(dayText(language, r.date))}</td></tr>`);
    const caption = text(language, 'static.player.lastHeading', { name: file.name });
    parts.push(`<section><h2>${esc(caption)}</h2><table class="sp-table"><caption>${esc(caption)}</caption><thead><tr>${head.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${body.join('')}</tbody></table></section>`);
  }
  if (source) {
    const statsHeading = text(language, 'static.player.statsHeading', { name: file.name });
    parts.push(`<section><h2>${esc(statsHeading)}</h2>${statsList(language, tabId, role, source.stats, file)}</section>`);
    parts.push(`<section><h2>${esc(text(language, 'static.player.ingredientsHeading', { name: file.name }))}</h2><p>${esc(text(language, 'static.player.ingredientsNote'))}</p>${ingredientTable(language, source.ingredients, primaryView, text(language, 'static.player.ingredientsHeading', { name: file.name }))}</section>`);
  }
  const lists = [];
  for (const r of roles.filter(x => rankedRows.some(row => row.role === x)).concat(rankedRows.length ? [] : [role])) {
    const tab = TAB_OF_CATEGORY[r];
    lists.push(link(publicPath(addressPath('', tabSlug(tab, language)), language), `${text(language, `categories.${tab}.label`)} ${text(language, 'in.europe')}`));
    if (league) lists.push(link(publicPath(addressPath(league.slug, tabSlug(tab, language)), language), `${text(language, `categories.${tab}.label`)} ${text(language, `in.${league.code}`)}`));
  }
  const compare = link(compareHref({ category: tabId, view: 'overall', names: [entry.addressName] }, language), text(language, 'compare.buttonLabel', { name: file.name }));
  parts.push(`<section class="sp-links"><h2>${esc(text(language, 'static.player.moreHeading'))}</h2><ul><li>${link(clubHref, text(language, 'static.player.clubLink', { club: club.name }))}</li>${lists.map(l => `<li>${l}</li>`).join('')}<li>${compare}</li></ul></section>`);

  const crumbs = [{ name: SITE_NAME, path: publicPath('/', language) }];
  if (league) crumbs.push({ name: leagueName(language, league.code), path: publicPath(addressPath(league.slug), language) });
  crumbs.push({ name: club.name, path: clubHref }, { name: file.name, path: publicPath(entityPath('player', entry.addressName, language), language) });
  const info = entityPageInfo('player', entry.addressName, file.name, language, { club: club.name, role });
  return {
    id: `player:${entry.addressName}`, kind: 'player', language, path: publicPath(entityPath('player', entry.addressName, language), language), innerPath: entityPath('player', entry.addressName, language),
    h1: file.name, title: info.title, description: info.description, canonical: info.canonical, alternates: info.alternates,
    main: parts.join('\n'), crumbs, entity: { type: 'Person', name: file.name, url: info.canonical, team: { name: club.name, url: SITE_URL + clubHref } },
    indexable: entry.currentlyRanked === true,
  };
}

// ── Club pages ───────────────────────────────────────────────────────────────────────────────

function clubPage(ctx, language, entry) {
  const file = ctx.readClub(entry.addressName);
  if (!file) return fallbackPage(language, 'club', entry);
  const views = VIEWS.filter(v => file.views[v]);
  const view = views[0];
  const e = file.views[view];
  const homeLeague = LEAGUE_OF_COMPETITION[file.competition] ?? '';
  const crumbLeague = LEAGUE_ADDRESSES.find(l => l.code === (homeLeague || 'ucl'));
  const parts = [`<h1>${esc(file.name)}</h1>`];
  parts.push(`<p class="sp-lead">${esc(text(language, homeLeague ? 'static.club.summary' : 'static.club.summaryEurope', { name: file.name, league: homeLeague ? leagueName(language, homeLeague) : '' }))}</p>`);
  parts.push(`<p>${esc(clubRankSentence(language, e.rank, view))}. ${esc(text(language, 'static.player.scoreIs', { score: score(language, e.score) }))}</p>`);
  const head = [text(language, 'static.table.competition'), text(language, 'static.table.rank'), text(language, 'common.topScore')];
  const body = views.map(v => `<tr><th scope="row">${esc(viewName(language, v))}</th>${rankCell(file.views[v].rank)}<td class="sp-score">${score(language, file.views[v].score)}</td></tr>`);
  const rankedHeading = text(language, 'static.player.rankedHeading', { name: file.name });
  parts.push(`<section><h2>${esc(rankedHeading)}</h2><table class="sp-table"><caption>${esc(rankedHeading)}</caption><thead><tr>${head.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${body.join('')}</tbody></table></section>`);
  parts.push(`<section><h2>${esc(text(language, 'static.player.statsHeading', { name: file.name }))}</h2>${statsList(language, 'clubs', 'club', e.stats, file)}</section>`);
  parts.push(`<section><h2>${esc(text(language, 'static.player.ingredientsHeading', { name: file.name }))}</h2><p>${esc(text(language, 'static.player.ingredientsNote'))}</p>${ingredientTable(language, e.ingredients, view, text(language, 'static.player.ingredientsHeading', { name: file.name }))}</section>`);

  const best = ROLE_ORDER.map(role => {
    const leader = e.leaders?.[role];
    const label = text(language, `categories.${TAB_OF_CATEGORY[role]}.leaderLabel`);
    if (!leader) return `<li>${esc(label)}: ${esc(text(language, 'clubPage.best.none'))}</li>`;
    const where = rankSentence(language, leader.rank, roleNoun(language, role), view);
    return `<li>${esc(label)}: ${link(publicPath(entityPath('player', leader.addressName, language), language), leader.name)} – ${esc(text(language, 'common.topScore'))} ${score(language, leader.score)}, ${esc(where)}</li>`;
  });
  parts.push(`<section><h2>${esc(text(language, 'clubPage.best.heading', { club: file.name }))}</h2><ul>${best.join('')}</ul></section>`);

  const squad = squadGroups(e);
  if (squad) {
    const groups = squad.groups.map(g => {
      const noun = roleNoun(language, g.role);
      const items = g.players.map(p => {
        const row = squadRow(p, view);
        const href = publicPath(entityPath('player', p.addressName, language), language);
        const state = row.state === 'ranked' ? `${text(language, 'clubPage.squad.score')} ${score(language, row.score)}${row.rank !== null ? `, ${text(language, 'static.club.squadRank', { rank: row.rank })}` : ''}`
          : row.state === 'unranked' ? `${text(language, 'clubPage.squad.notRanked')}; ${text(language, 'static.club.squadLast', { score: score(language, row.score) })}${row.lastRankedDate ? ` (${text(language, 'clubPage.squad.lastRanked', { date: dayText(language, row.lastRankedDate) })})` : ''}`
            : text(language, 'clubPage.squad.notRanked');
        return `<li>${link(href, p.name)} – ${esc(noun)}, ${esc(state)}</li>`;
      });
      return `<h3>${esc(text(language, `categories.${TAB_OF_CATEGORY[g.role]}.label`))}</h3><ul>${items.join('')}</ul>`;
    });
    parts.push(`<section><h2>${esc(text(language, 'clubPage.squad.heading'))} – ${esc(text(language, 'clubPage.squad.players', { count: squad.count }))}</h2>${groups.join('')}</section>`);
  }
  const compare = link(compareHref({ category: 'clubs', view: 'overall', names: [entry.addressName] }, language), text(language, 'compare.buttonLabel', { name: file.name }));
  const listLink = link(publicPath(addressPath(crumbLeague.slug, tabSlug('clubs', language)), language), `${text(language, 'categories.clubs.label')} ${text(language, `in.${crumbLeague.code}`)}`);
  parts.push(`<section class="sp-links"><h2>${esc(text(language, 'static.player.moreHeading'))}</h2><ul><li>${listLink}</li><li>${compare}</li></ul></section>`);

  const info = entityPageInfo('club', entry.addressName, file.name, language, { club: file.name });
  const path = publicPath(entityPath('club', entry.addressName, language), language);
  return {
    id: `club:${entry.addressName}`, kind: 'club', language, path, innerPath: entityPath('club', entry.addressName, language),
    h1: file.name, title: info.title, description: info.description, canonical: info.canonical, alternates: info.alternates,
    main: parts.join('\n'),
    crumbs: [{ name: SITE_NAME, path: publicPath('/', language) }, { name: leagueName(language, crumbLeague.code), path: publicPath(addressPath(crumbLeague.slug), language) }, { name: file.name, path }],
    entity: { type: 'SportsTeam', name: file.name, url: info.canonical },
    indexable: true,
  };
}

// ── Information pages and directories ───────────────────────────────────────────────────────────

function howItWorksPage(ctx, language) {
  const k = key => text(language, key);
  const rules = ctx.howItWorks.rulesVersion === '3.0' || ctx.howItWorks.rulesVersion === '2.5' ? ctx.howItWorks.rulesVersion : '3.1';
  const section = (heading, body) => `<section><h2>${esc(heading)}</h2>${body}</section>`;
  const ul = keys => `<ul>${keys.map(key => `<li>${esc(key.startsWith('=') ? key.slice(1) : k(key))}</li>`).join('')}</ul>`;
  const weights = (list, category) => {
    const items = weightsFor(ctx.howItWorks, category, list);
    return items ? `<ul>${items.map(({ key, weight }) => `<li>${esc(ingredientLabel(language, { key, label: key }, list))}: ${esc(text(language, 'scores.weight', { value: formatWeightNumber(language, weight) }))}</li>`).join('')}</ul>` : '';
  };
  const categories = PAGE_CATEGORIES.map(({ id, file: category }) => {
    const champions = ctx.howItWorks.categories?.[category]?.['champions-league'];
    const explanation = rules === '3.1' && id === 'strikers' ? 'howItWorksV31.strikers' : `howItWorks.${id}`;
    return `<h3>${esc(k(`categories.${id}.label`))}</h3><p>${esc(k(explanation))}</p>${weights('overall', category)}${champions ? `<p>${esc(k('howItWorksPage.categories.championsLeagueView'))}</p>${weights('champions-league', category)}` : ''}<p>${esc(k(id === 'clubs' ? 'howItWorksPage.categories.cardClubs' : 'explanationsV31.cardTotals'))}</p>`;
  }).join('');
  const history = [['v31', '2026-12-20'], ['v30', '2026-12-20'], ['v20', '2026-12-05']]
    .map(([key, day]) => `<li><time datetime="${day}">${esc(dayText(language, day))}</time> · ${esc(k(`howItWorksPage.history.${key}`))}</li>`).join('');
  const faq = [1, 2, 3, 4, 5, 6, 7].map(n => `<dt>${esc(k(`howItWorksPage.faq.q${n}`))}</dt><dd>${esc(k(`howItWorksPage.faq.a${n}`))}</dd>`).join('');
  const main = [
    `<h1>${esc(k('howItWorksPage.heading'))}</h1>`, `<p class="sp-lead">${esc(k('howItWorksPage.lead'))}</p>`,
    section(k('howItWorksPage.whatIs.heading'), `<p>${esc(k('howItWorksPage.whatIs.body'))}</p><p>${esc(k('howItWorksPage.whatIs.scale'))}</p><ul><li>50 · ${esc(k('howItWorksPage.whatIs.typical'))}</li><li>90 · ${esc(k('howItWorksPage.whatIs.best'))}</li></ul>`),
    section(k('howItWorksPage.shared.heading'), ul(['per90', 'tougher', 'average', 'minutes'].map(x => `howItWorksPage.shared.${x}`))),
    section(k('howItWorksPage.categories.heading'), `<p>${esc(k('howItWorksPage.categories.intro'))}</p>${categories}`),
    section(k('howItWorksPage.competitions.heading'), `<ul><li>${esc(k('howItWorksPage.competitions.own'))}</li><li>${esc(k('howItWorksPage.competitions.europe'))}</li><li>${esc(k('howItWorksPage.competitions.adjustment'))}</li><li>${esc(text(language, 'howItWorksPage.competitions.fewMatches', { mark: k('fewMatches.mark') }))}</li></ul>`),
    section(k('howItWorksPage.changes.heading'), `<p>${esc(k('howItWorksPage.changes.body'))}</p>`),
    section(k('howItWorksPage.limits.heading'), ul(['howItWorks.limits.goalkeepers', 'howItWorks.limits.expectedGoals', 'howItWorksPage.limits.striker'])),
    section(k('howItWorksPage.faq.heading'), `<dl>${faq}</dl>`),
    section(k('howItWorksPage.history.heading'), `<ol>${history}</ol>`),
  ].join('\n');
  return infoPage(language, 'howItWorks', main);
}

function comparePage(ctx, language) {
  const names = address => ctx.nameOf.get(address) ?? address;
  const examples = [];
  const add = (category, view) => {
    const top = ctx.compareTop.top[category]?.[view];
    if (!top || top.length < 2) return;
    const label = text(language, 'static.compare.example', { category: lower(language, text(language, `categories.${category}.label`)), a: names(top[0]), b: names(top[1]), inCompetition: view === 'overall' ? text(language, 'in.europe') : text(language, `in.${leagueCodeOfView(view)}`) });
    examples.push(`<li>${link(compareHref({ category, view, names: top.slice(0, 2) }, language), label)}</li>`);
  };
  for (const category of ['clubs', 'strikers', 'creators', 'defenders', 'goalkeepers']) add(category, 'overall');
  add('strikers', 'spain');
  add('clubs', 'champions-league');
  const main = `<h1>${esc(text(language, 'comparePage.heading'))}</h1>
<p class="sp-lead">${esc(text(language, 'comparePage.intro'))}</p>
<p>${esc(text(language, 'static.compare.body'))}</p>
<section><h2>${esc(text(language, 'static.compare.examples'))}</h2><ul>${examples.join('')}</ul></section>`;
  return infoPage(language, 'compare', main);
}

function directoryMain(language, id, ctx) {
  if (id === 'players') {
    const groups = playersByClub(ctx.playersIndex.players, ctx.clubsIndex.clubs);
    const total = groups.reduce((n, g) => n + g.players.length, 0);
    const body = groups.map(g => `<section><h2>${g.clubAddress ? link(publicPath(entityPath('club', g.clubAddress, language), language), g.club) : esc(g.club)}</h2><ul>${g.players.map(p => `<li>${link(publicPath(entityPath('player', p.addressName, language), language), p.name)}</li>`).join('')}</ul></section>`).join('\n');
    return `<h1>${esc(text(language, 'static.directory.playersHeading'))}</h1>\n<p class="sp-lead">${esc(text(language, 'static.directory.playersIntro', { count: total, clubs: groups.length }))}</p>\n${body}`;
  }
  const clubs = clubsAlphabetical(ctx.clubsIndex.clubs);
  return `<h1>${esc(text(language, 'static.directory.clubsHeading'))}</h1>\n<p class="sp-lead">${esc(text(language, 'static.directory.clubsIntro', { count: clubs.length }))}</p>\n<ul>${clubs.map(c => `<li>${link(publicPath(entityPath('club', c.addressName, language), language), c.name)}</li>`).join('')}</ul>`;
}

function infoPage(language, id, main) {
  const info = infoPageInfo(id, language);
  const path = infoPath(id, language);
  return {
    id: `info:${id}`, kind: 'info', language, path: publicPath(path, language), innerPath: path,
    h1: null, title: info.title, description: info.description, canonical: info.canonical, alternates: info.alternates,
    main, crumbs: [], entity: null, indexable: true,
  };
}

// ── Everything ───────────────────────────────────────────────────────────────────────────────────

/**
 * Every page of the site as { id, kind, language, path (public), innerPath, title, description, canonical, alternates, main, crumbs,
 * entity, indexable }. Pages of both languages share an `id`, which is how the sitemap pairs them.
 * `main` is the inside of the static <main>; wrap it with frame().
 */
export function buildPages(data) {
  const ctx = context(data);
  const pages = [];
  for (const language of LANGUAGES) {
    for (const league of [null, ...LEAGUE_ADDRESSES]) for (const tabId of TAB_IDS) pages.push(listPage(ctx, language, league, tabId));
    pages.push(howItWorksPage(ctx, language), comparePage(ctx, language));
    for (const id of ['players', 'allClubs']) pages.push(infoPage(language, id, directoryMain(language, id, ctx)));
    for (const club of ctx.clubsIndex.clubs) pages.push(clubPage(ctx, language, club));
    for (const player of ctx.playersIndex.players) pages.push(playerPage(ctx, language, player));
  }
  const byId = new Map(pages.map(p => [`${p.language}:${p.id}`, p]));
  for (const page of pages) {
    page.lastmod = ctx.lastmod;
    page.twin = byId.get(`${LANGUAGES.find(l => l !== page.language)}:${page.id}`).path;
  }
  return pages;
}

export const PAGE_KINDS = ['list', 'info', 'club', 'player'];
export { INFO_PAGES, LOCALES };
