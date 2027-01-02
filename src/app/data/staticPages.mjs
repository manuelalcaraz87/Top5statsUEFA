// What a search engine (or a visitor with scripts turned off) reads on every page: the page's real content as plain
// HTML, written at build time from the same data files the app reads. scripts/make-pages.mjs puts it inside the app's
// root element; the app replaces it when it starts. Plain JavaScript with the language passed in everywhere, so the
// build, the tests and the app can all import it. Nothing here is typed by hand: names, scores and ranks come from the
// data, words from the wording file.

import { t, tryText, hasText } from '../text/text.mjs';
import { formatDate, formatDayMonth, formatDayMonthUtc, formatFixed, formatGrouped, formatNumber, formatOneDecimal, formatWeightNumber } from '../text/format.mjs';
import {
  INFO_PAGES, LANGUAGES, LEAGUE_ADDRESSES, SITE_URL, TAB_ADDRESSES, addressPath, entityPageInfo, entityPath, infoPageInfo, infoPath, pageInfo, publicPath, tabSlug,
} from './addresses.mjs';
import { ROLE_ORDER, TAB_OF_CATEGORY, VIEWS, chosenView, defaultRole, leagueCodeOfView, matchesOfView, noEntryReason, pageSearch, rolesOf, seasonStats, viewsOf } from './playerPage.mjs';
import { CATEGORY_OF_TAB_ID, cardStatKeys, formatStatValue } from './statsV31.mjs';
import { squadGroups, squadRow, squadTotalsOf } from './squad.mjs';
import { PAGE_CATEGORIES, deriveHowItWorks, weightsFor } from './howItWorks.mjs';
import { compareHref, deriveCompareTop } from './compare.mjs';
import { clubsAlphabetical, playersByClub } from './directory.mjs';
import { TOP_LIST, TOP_N, topListView } from './listSize.mjs';
import { TOP_CLUBS, clubsView } from './clubTable.mjs';
import { STAGE_CATEGORIES } from './podium.mjs';
import { RACE_TOP, raceHistory, raceRows } from './leagueExtras.mjs';
import { moversBlock, moversNote } from './movers.mjs';

// How many entries a list page holds is what the app shows when the page is first opened: TOP_N (src/app/data/listSize.mjs, the
// number top5Data.ts reads), and TOP_CLUBS (clubTable.mjs) for the clubs of a competition.

export const SITE_NAME = 'Top5Stats';
const LOCALES = { en: 'en_GB', es: 'es_MX' };
const TAB_IDS = TAB_ADDRESSES.map(tab => tab.id);
const CATEGORY_TABS = TAB_IDS.filter(id => id !== 'top5');
const LIST_OF_LEAGUE = Object.fromEntries(VIEWS.filter(v => leagueCodeOfView(v)).map(v => [leagueCodeOfView(v), v]));
const LEAGUE_OF_COMPETITION = { 'La Liga': 'la-liga', 'Premier League': 'epl', 'Serie A': 'serie-a', Bundesliga: 'bundesliga', 'Ligue 1': 'ligue-1', 'Champions League': 'ucl' };
const CLUB_STAT_KEYS = ['points', 'wonDrawnLost', 'goalsScored', 'goalsConceded', 'cleanSheets'];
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

/** The squad row's rank, in the app's words. */
function squadRankLine(language, rank, view) {
  const code = leagueCodeOfView(view);
  if (!code) return text(language, 'clubPage.squad.rank.europe', { rank, inCompetition: text(language, 'in.europe') });
  if (code === 'ucl') return text(language, 'clubPage.squad.rank.championsLeague', { rank });
  return text(language, 'clubPage.squad.rank.league', { rank, inCompetition: text(language, `in.${code}`) });
}

function clubRankSentence(language, rank, view) {
  return text(language, `clubPage.rank.${leagueCodeOfView(view) ?? 'europe'}`, { rank });
}

/** Rules v3.1 and newer: the stats block of v3.1. */
/** The streak badge of an entry, as the app words it, or nothing. */
function badgeLine(language, entry, view) {
  const badge = entry?.badges?.[0];
  if (!badge) return '';
  const code = leagueCodeOfView(view);
  const label = tryText(`badges.${badge.key}.label`, {
    count: typeof badge.count === 'number' ? badge.count : undefined, opponent: badge.opponent,
    competition: code ? leagueName(language, code) : undefined, inCompetition: code ? text(language, `in.${code}`) : undefined,
  }, language) ?? badge.label;
  return `<p class="sp-badge">${esc(label)}</p>`;
}

/** The season totals of one squad row, in the player's own stat labels: "Goals 29, Assists 5". */
function squadTotalsLine(language, totals, tabId, v31) {
  return Object.entries(totals).map(([key, value]) => (v31
    ? `${tryText(`statsV31.${tabId}.${key}`, {}, language) ?? key} ${formatStatValue(key, value, tryText(`statsV31.${tabId}.${key}`, {}, language) ?? key, (n, digits) => formatFixed(language, n, digits), n => formatGrouped(language, n))}`
    : `${tryText(`stats.${tabId}.${key}`, {}, language) ?? key} ${value ?? '–'}`)).join(', ');
}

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

/** The stat tiles of a page as a definition list: the keys and values the app's tiles show (`labels` is the wording group for rules before v3.1). */
function statsList(language, tabId, keys, stats, v31, labels = tabId) {
  const grouped = n => formatGrouped(language, n);
  const rows = keys.map(key => {
    const label = v31 ? (tryText(`statsV31.${tabId}.${key}`, {}, language) ?? key) : text(language, `stats.${labels}.${key}`);
    const value = v31 ? formatStatValue(key, stats[key], label, (n, d) => formatFixed(language, n, d), grouped) : (typeof stats[key] === 'number' ? grouped(stats[key]) : String(stats[key] ?? '–'));
    return `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`;
  });
  return rows.length ? `<dl class="sp-stats">${rows.join('')}</dl>` : '';
}

// ── The page's frame: the site's name, the ways around, the footer ─────────────────────────────

/**
 * The top menu, as the app's (components/SiteHeader.tsx): All Europe, the six competitions and Compare, in that order. The page
 * itself is marked "page"; a category tab under a section marks that section "true". Everything else is in the footer.
 */
function nav(language, currentPath) {
  const sections = [['', publicPath('/', language), text(language, 'header.allEurope')],
    ...LEAGUE_ADDRESSES.map(l => [l.slug, publicPath(addressPath(l.slug), language), leagueName(language, l.code)])];
  const entries = sections.map(([slug, href, label]) => {
    const current = currentPath === addressPath(slug) ? 'page' : CATEGORY_TABS.some(tab => currentPath === addressPath(slug, tabSlug(tab, language))) ? 'true' : null;
    return [href, label, current];
  });
  entries.push([publicPath(infoPath('compare', language), language), text(language, 'compare.nav'), currentPath === infoPath('compare', language) ? 'page' : null]);
  const items = entries.map(([href, label, current]) => `<li>${link(href, label).replace('<a ', current ? `<a aria-current="${current}" ` : '<a ')}</li>`).join('');
  return `<nav class="sp-nav" aria-label="${esc(text(language, 'header.menu'))}"><ul>${items}</ul></nav>`;
}

/** The whole static page: header with the language link, the main content and the footer. */
export function frame(language, { path, twin, main }) {
  const other = LANGUAGES.find(l => l !== language);
  return `<div class="sp" data-static-page>
<header class="sp-header">
<p class="sp-brand">${link(publicPath('/', language), SITE_NAME)}</p>
<p class="sp-lang"><a href="${esc(twin)}" hreflang="${other}" lang="${other}">${esc(text(language, 'languageSwitch.name'))}</a></p>
${nav(language, path)}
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
 * data: { scores, playersIndex, clubsIndex, movers, readPlayer(addressName), readClub(addressName) }, the published files as objects.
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

function rankTable(ctx, language, tabId, rows, caption, { withRank = true } = {}) {
  const isClub = tabId === 'clubs';
  const head = [...(withRank ? [text(language, 'static.table.rank')] : []), text(language, isClub ? 'static.table.club' : 'static.table.player'), ...(isClub ? [] : [text(language, 'static.table.club')]), text(language, 'common.topScore')];
  const body = rows.map(e => {
    const page = e.addressName ? link(publicPath(entityPath(isClub ? 'club' : 'player', e.addressName, language), language), e.name) : esc(e.name);
    const clubAddress = isClub ? null : ctx.clubByName.get(e.club);
    const club = isClub ? '' : `<td>${clubAddress ? link(publicPath(entityPath('club', clubAddress, language), language), e.club) : esc(e.club)}</td>`;
    return `<tr>${withRank ? rankCell(e.rank) : ''}<th scope="row">${page}</th>${club}<td class="sp-score">${score(language, e.score)}</td></tr>`;
  });
  return `<table class="sp-table"><caption>${esc(caption)}</caption><thead><tr>${head.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${body.join('')}</tbody></table>`;
}

// ── The closed tables: "Show top 20" under a player list, "Show all clubs" under a competition's clubs ──────────────────

/** The statistics each category's cards show before rules v3.1 (the file's keys, in the order of the cards). */
const OLD_STAT_KEYS = {
  clubs: CLUB_STAT_KEYS,
  strikers: ['goals', 'minutesPerGoal', 'shotsOnTarget', 'assists', 'minutesPlayed'],
  creators: ['assists', 'keyPasses', 'passAccuracyPct', 'successfulDribbles', 'minutesPlayed'],
  defenders: ['tackles', 'interceptions', 'duelsWonPct', 'blocks', 'teamCleanSheets'],
  goalkeepers: ['saves', 'savePct', 'cleanSheets', 'goalsConcededPerMatch', 'matchesPlayed'],
};

/** The scores file's list of a category and view in the file's own order (the app's table is in that order too), at most `size` long. */
const fileOrderList = (ctx, tabId, view, size) => (ctx.scores.categories?.[CATEGORY_OF_TAB_ID[tabId]]?.[view] ?? []).slice(0, size);

/** "Hard" / "Difícil": the app's word for the level of opponents faced (the file's own word when the site has none). */
function opponentsWord(language, e) {
  if (!e.opponentsFaced) return '–';
  const code = e.opponentsFacedCode ?? String(e.opponentsFaced).toLowerCase();
  return ['easy', 'average', 'hard'].includes(code) && hasText(`opponents.${code}`, language) ? text(language, `opponents.${code}`) : String(e.opponentsFaced);
}

/** The columns of stats a category's cards show for these entries, with each entry's values written as the app writes them. */
function statTable(ctx, language, tabId, entries) {
  const v31 = isV31(ctx.scores);
  const fixed = (n, d) => formatFixed(language, n, d);
  const category = CATEGORY_OF_TAB_ID[tabId];
  if (!v31) {
    const keys = OLD_STAT_KEYS[tabId];
    return {
      labels: keys.map(key => text(language, `stats.${tabId}.${key}`)),
      cells: entries.map(e => keys.map(key => { const v = e.stats?.[key]; return v === null || v === undefined || v === '' ? '–' : typeof v === 'number' ? formatNumber(language, v) : String(v); })),
    };
  }
  const keys = [];
  for (const e of entries) for (const k of cardStatKeys(category, e.stats)) if (!keys.includes(k)) keys.push(k);
  const label = key => tryText(`statsV31.${tabId}.${key}`, {}, language) ?? key;
  return { labels: keys.map(label), cells: entries.map(e => keys.map(key => formatStatValue(key, e.stats?.[key] ?? null, label(key), fixed))) };
}

/** A closed disclosure: its button's words, then the content, which is in the page's HTML although it is not shown. */
const closedDisclosure = (label, name, inner) => `<details class="sp-disclosure" data-disclosure="${name}"><summary>${esc(label)}</summary>${inner}</details>`;

/** The scores file's whole player list as a table: rank, player, club, Top5 Score ("few matches" where the file says so), the cards' stats, opponents faced. */
function topListTable(ctx, language, tabId, rows, caption) {
  const { labels, cells } = statTable(ctx, language, tabId, rows);
  const head = [text(language, 'static.table.rank'), text(language, 'static.table.player'), text(language, 'static.table.club'), text(language, 'common.topScore'), ...labels, text(language, 'common.opponentsFaced')];
  const body = rows.map((e, i) => {
    const page = e.addressName ? link(publicPath(entityPath('player', e.addressName, language), language), e.name) : esc(e.name);
    const clubAddress = ctx.clubByName.get(e.club);
    const club = clubAddress ? link(publicPath(entityPath('club', clubAddress, language), language), e.club) : esc(e.club);
    const few = e.fewMatches === true ? ` <span class="sp-few">${esc(text(language, 'fewMatches.mark'))}</span>` : '';
    return `<tr>${rankCell(e.rank)}<th scope="row">${page}</th><td>${club}</td><td class="sp-score">${score(language, e.score)}${few}</td>${cells[i].map(c => `<td class="sp-num">${esc(c)}</td>`).join('')}<td>${esc(opponentsWord(language, e))}</td></tr>`;
  });
  return `<div class="sp-scroll"><table class="sp-table"><caption>${esc(caption)}</caption><thead><tr>${head.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${body.join('')}</tbody></table></div>`;
}

/** Every club of the competition's list in the file's order: rank, club, Top5 Score, the league figures the file holds, opponents faced. */
function clubsTableHtml(ctx, language, rows, caption) {
  const keys = CLUB_STAT_KEYS;
  const head = [text(language, 'static.table.rank'), text(language, 'static.table.club'), text(language, 'common.topScore'), ...keys.map(k => text(language, `stats.clubs.${k}`)), text(language, 'common.opponentsFaced')];
  const body = rows.map(e => {
    const page = e.addressName ? link(publicPath(entityPath('club', e.addressName, language), language), e.name) : esc(e.name);
    const few = e.fewMatches === true ? ` <span class="sp-few">${esc(text(language, 'fewMatches.mark'))}</span>` : '';
    const cells = keys.map(k => { const v = e.stats?.[k]; return v === null || v === undefined || v === '' ? '–' : typeof v === 'number' ? formatNumber(language, v) : String(v); });
    return `<tr>${rankCell(e.rank)}<th scope="row">${page}</th><td class="sp-score">${score(language, e.score)}${few}</td>${cells.map(c => `<td class="sp-num">${esc(c)}</td>`).join('')}<td>${esc(opponentsWord(language, e))}</td></tr>`;
  });
  return `<div class="sp-scroll"><table class="sp-table"><caption>${esc(caption)}</caption><thead><tr>${head.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${body.join('')}</tbody></table></div>`;
}

/**
 * One category of the stage as the app shows it: its top five with the season stats of the cards, what the leader's score
 * is made of and the closed top 20 (players). On a competition's page the list also gives, for each of the five, the
 * opponents faced, the streak badge and (clubs) the last five results, as the app's rows do.
 */
function stageSection(ctx, language, tabId, { league, view, page }) {
  const v31 = isV31(ctx.scores);
  const rows = fileOrderList(ctx, tabId, view, TOP_N);
  if (rows.length === 0) return '';
  const isClub = tabId === 'clubs';
  const label = text(language, `categories.${tabId}.label`);
  const title = text(language, 'categoryView.title', { category: label });
  // A competition's clubs and the home page's clubs label the older five numbers differently.
  const { labels, cells } = !v31 && isClub && !league
    ? { labels: CLUB_STAT_KEYS.map(k => text(language, `stats.clubsHome.${k}`)), cells: statTable(ctx, language, tabId, rows).cells }
    : statTable(ctx, language, tabId, rows);
  const lastFive = league && isClub ? text(language, league.code === 'ucl' ? 'clubExtras.lastFiveChampions' : 'clubExtras.lastFiveLeague') : null;
  const extra = league ? [text(language, 'common.opponentsFaced'), ...(lastFive ? [lastFive] : [])] : [];
  const head = [text(language, 'static.table.rank'), text(language, isClub ? 'static.table.club' : 'static.table.player'), ...(isClub ? [] : [text(language, 'static.table.club')]), text(language, 'common.topScore'), ...labels, ...extra];
  const body = rows.map((e, i) => {
    const page = e.addressName ? link(publicPath(entityPath(isClub ? 'club' : 'player', e.addressName, language), language), e.name) : esc(e.name);
    const clubAddress = isClub ? null : ctx.clubByName.get(e.club);
    const club = isClub ? '' : `<td>${clubAddress ? link(publicPath(entityPath('club', clubAddress, language), language), e.club) : esc(e.club)}</td>`;
    const few = e.fewMatches === true ? ` <span class="sp-few">${esc(text(language, 'fewMatches.mark'))}</span>` : '';
    const badge = league ? badgeLine(language, e, view).replace(/^<p/, '<span').replace(/<\/p>$/, '</span>') : '';
    const results = e.form?.map(r => (hasText(`form.${r}`, language) ? text(language, `form.${r}`) : r)).join(' ') ?? '–';
    const more = league ? `<td>${esc(opponentsWord(language, e))}</td>${lastFive ? `<td>${esc(results)}</td>` : ''}` : '';
    return `<tr>${rankCell(e.rank)}<th scope="row">${page}${badge ? ` ${badge}` : ''}</th>${club}<td class="sp-score">${score(language, e.score)}${few}</td>${cells[i].map(c => `<td class="sp-num">${esc(c)}</td>`).join('')}${more}</tr>`;
  });
  const table = `<div class="sp-scroll"><table class="sp-table"><caption>${esc(title)}</caption><thead><tr>${head.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${body.join('')}</tbody></table></div>`;
  const note = text(language, isClub ? 'homeStage.listNoteClubs' : 'homeStage.listNote');
  const why = ingredientTable(language, rows[0].ingredients, view, `${text(language, 'homeStage.why')}: ${rows[0].name}`);
  let closed = '';
  if (!isClub) {
    const all = fileOrderList(ctx, tabId, view, TOP_LIST);
    const shown = topListView(all.length, false);
    if (shown.button) closed = closedDisclosure(text(language, shown.labelKey, { count: shown.labelCount }), 'top-list', topListTable(ctx, language, tabId, all, text(language, 'topList.caption', { category: label, count: all.length })));
  }
  const slug = league?.slug ?? '';
  const more = page ? '' : `<p>${link(publicPath(addressPath(slug, tabSlug(tabId, language)), language), text(language, 'homeStage.categoryPage', { category: lower(language, label) }))}</p>`;
  return `<section><h2>${esc(title)}</h2><p>${esc(note)}</p>${table}${why}${closed}${more}</section>`;
}

/** The home page as the app shows it: each category of the stage in turn. */
const homeSections = (ctx, language) => STAGE_CATEGORIES.map(tabId => stageSection(ctx, language, tabId, { league: null, view: 'overall', page: false })).join('\n');

// ── A competition's club table, season race and movers ─────────────────────────────────────────

/** Every club of the competition: the first five by Top5 Score, then all of them in a closed table, as the app. */
function clubTableSection(ctx, language, league, view) {
  const all = fileOrderList(ctx, 'clubs', view, Infinity);
  if (all.length === 0) return '';
  const title = text(language, 'categoryView.leagueTable', { league: leagueName(language, league.code) });
  const v = clubsView(all.length, false);
  const rest = v.button ? closedDisclosure(text(language, v.labelKey, { count: all.length }), 'clubs-table', clubsTableHtml(ctx, language, all, title)) : '';
  return `<section><h2>${esc(title)}</h2>${clubsTableHtml(ctx, language, all.slice(0, TOP_CLUBS), title)}${rest}</section>`;
}

/** The season race as its table: a row per day, a column for each of the current top five. */
function raceSection(ctx, language, tabId, view) {
  const category = CATEGORY_OF_TAB_ID[tabId];
  const rows = listOf(ctx, tabId, view).slice(0, RACE_TOP);
  if (rows.length === 0) return '';
  const read = tabId === 'clubs' ? ctx.readClub : ctx.readPlayer;
  const histories = rows.map(e => (e.addressName ? raceHistory(read(e.addressName), category, view) : []));
  const noun = lower(language, text(language, `categories.${tabId}.label`));
  const body = raceRows(histories).map(row => `<tr><th scope="row">${esc(formatDayMonthUtc(language, Date.parse(`${row.day}T00:00:00Z`)))}</th>${row.scores.map(v => `<td class="sp-num">${esc(v === null ? text(language, 'race.notRanked') : score(language, v))}</td>`).join('')}</tr>`);
  const head = [text(language, 'race.date'), ...rows.map(e => e.name)].map(h => `<th scope="col">${esc(h)}</th>`).join('');
  return `<section><h2>${esc(text(language, 'race.heading'))}</h2><p>${esc(text(language, 'race.note', { category: noun }))}</p><div class="sp-scroll"><table class="sp-table"><caption>${esc(text(language, 'race.tableCaption', { category: noun }))}</caption><thead><tr>${head}</tr></thead><tbody>${body.join('')}</tbody></table></div></section>`;
}

/** The movers, or nothing at all: the same block as the app (movers.mjs). */
function moversSection(ctx, language, tabId, view) {
  const isClub = tabId === 'clubs';
  const index = new Map((isClub ? ctx.clubsIndex.clubs : ctx.playersIndex.players).map(e => [e.id, e]));
  const movers = moversBlock(ctx.movers, ctx.scores.generatedAt, view, CATEGORY_OF_TAB_ID[tabId], index);
  if (!movers) return '';
  const side = (rows, key) => (rows.length ? `<h3>${esc(text(language, key))}</h3><ul>${rows.map(entry => {
    const name = link(publicPath(entityPath(isClub ? 'club' : 'player', entry.addressName, language), language), entry.name);
    const move = entry.before === null ? text(language, 'movers.at', { rank: entry.rank }) : text(language, 'movers.from', { before: entry.before, rank: entry.rank });
    return `<li>${name}${isClub ? '' : ` (${esc(entry.club)})`}: ${esc(move)}</li>`;
  }).join('')}</ul>` : '');
  const note = moversNote(language, movers, (key, values) => text(language, key, values));
  return `<section><h2>${esc(text(language, 'movers.heading'))}</h2><p>${esc(note)}</p>${side(movers.rises, 'movers.rises')}${side(movers.falls, 'movers.falls')}${side(movers.added, 'movers.new')}</section>`;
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
  if (league) {
    // A competition's pages: the same title card on each, then what the app shows under it on first load.
    h1 = text(language, `leaguePage.title.${league.code}`);
    const shown = tabId === 'top5' ? STAGE_CATEGORIES[0] : tabId;
    const count = listOf(ctx, shown, view).slice(0, TOP_N).length;
    intro = tabId === 'top5' ? text(language, 'static.intro.league', { league: name })
      : tabId === 'clubs' ? text(language, 'static.intro.clubs', { count, inCompetition: where })
        : text(language, 'static.intro.players', { count, category: lower(language, text(language, `categories.${tabId}.label`)), inCompetition: where });
    const options = { league, view, page: tabId !== 'top5' };
    const marked = league.code === 'ucl' && STAGE_CATEGORIES.some(id => fileOrderList(ctx, id, view, TOP_LIST).some(e => e.fewMatches === true));
    content = [
      marked ? `<p>${esc(text(language, 'leaguePage.fewMatches'))}</p>` : '',
      tabId === 'top5' ? STAGE_CATEGORIES.map(id => stageSection(ctx, language, id, options)).join('\n') : stageSection(ctx, language, tabId, options),
      tabId === 'top5' || tabId === 'clubs' ? clubTableSection(ctx, language, league, view) : '',
      raceSection(ctx, language, shown, view),
      moversSection(ctx, language, shown, view),
    ].filter(Boolean).join('\n') || `<p>${esc(text(language, 'common.noCurrentData'))}</p>`;
  } else if (tabId === 'top5') {
    // The heading is the app's own home page heading.
    h1 = text(language, 'topTab.bestInEurope');
    intro = text(language, 'static.intro.home');
    content = homeSections(ctx, language);
  } else {
    const label = text(language, `categories.${tabId}.label`);
    const rows = listOf(ctx, tabId, view).slice(0, TOP_N);
    h1 = text(language, 'categoryView.title', { category: label });
    intro = tabId === 'clubs'
      ? text(language, 'static.intro.clubs', { count: rows.length, inCompetition: where })
      : text(language, 'static.intro.players', { count: rows.length, category: lower(language, label), inCompetition: where });
    content = rows.length ? rankTable(ctx, language, tabId, rows, h1) : `<p>${esc(text(language, 'common.noCurrentData'))}</p>`;
    // Under the five rows, the app's closed table of the top 20.
    if (tabId !== 'clubs') {
      const all = fileOrderList(ctx, tabId, view, TOP_LIST);
      const v = topListView(all.length, false);
      if (v.button) content += `\n${closedDisclosure(text(language, v.labelKey, { count: v.labelCount }), 'top-list', topListTable(ctx, language, tabId, all, text(language, 'topList.caption', { category: label, count: all.length })))}`;
    }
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
  // Everything below is what the app shows when this address is opened with no parameters: its own functions choose the
  // role and the competition (playerPage.mjs), and the season stats come from the same entry as the app's.
  const matches = ctx.readPlayerMatches?.(entry.addressName)?.matches ?? null;
  const roles = rolesOf(file);
  const role = defaultRole(file.position, roles);
  const views = viewsOf(file, matches);
  if (views.length === 0) return fallbackPage(language, 'player', entry);
  const view = chosenView(null, views);
  const viewMatches = matches ? matchesOfView(matches, view) : [];
  const { entry: e, source, keys, stats } = seasonStats(file, role, view, viewMatches, isV31(file));
  const tabId = TAB_OF_CATEGORY[role];
  const noun = roleNoun(language, role);
  const club = file.club;
  const clubHref = publicPath(entityPath('club', club.addressName, language), language);
  const here = publicPath(entityPath('player', entry.addressName, language), language);
  const inView = text(language, `in.${leagueCodeOfView(view) ?? 'all'}`);

  // The league of the breadcrumb: as the app finds it, from this role's ranked entries, else from a domestic view.
  const leagueCode = [...views.map(v => { const x = file.views[v]?.[role]; return x && x.ranked ? (LEAGUE_OF_COMPETITION[x.competition] ?? '') : ''; }),
    ...views.map(v => (v !== 'overall' && v !== 'champions-league' ? leagueCodeOfView(v) ?? '' : ''))].find(Boolean) ?? '';
  const league = LEAGUE_ADDRESSES.find(l => l.code === leagueCode);

  const parts = [`<h1>${esc(file.name)}</h1>`];
  parts.push(`<p class="sp-lead">${rich(language, 'static.player.summary', { name: file.name, role: noun }, { club: link(clubHref, club.name) })}</p>`);
  if (e && e.ranked) {
    // As the app: in Europe, then in his league when he is ranked there.
    const domestic = view === 'overall' ? views.find(v => v !== 'overall' && v !== 'champions-league' && file.views[v]?.[role]?.ranked) : undefined;
    const inLeague = domestic ? ` · ${squadRankLine(language, file.views[domestic][role].rank, domestic)}` : '';
    parts.push(`<p class="sp-rankline">${esc(rankSentence(language, e.rank, noun, view) + inLeague)}. ${esc(text(language, 'static.player.scoreIs', { score: score(language, e.score) }))}</p>`);
    parts.push(badgeLine(language, e, view));
  } else if (e) {
    parts.push(`<p class="sp-note"><strong>${esc(text(language, 'playerPage.notRanked.heading'))}.</strong> ${esc(text(language, 'playerPage.notRanked.body', { date: formatDate(language, `${e.lastRanked.date}T12:00:00Z`, true) }))} ${esc(text(language, 'playerPage.lastTopScore'))}: ${score(language, e.lastRanked.score)}.</p>`);
  } else {
    const missing = noEntryReason(file, view, role);
    const code = leagueCodeOfView(view);
    if (missing && missing.type === 'otherRole') parts.push(`<p class="sp-note">${esc(text(language, code ? 'playerPage.notRankedAsIn' : 'playerPage.notRankedAsInAll', { role: noun, inCompetition: inView }))}</p>`);
    else parts.push(`<p class="sp-note">${esc(text(language, code ? 'playerPage.notRankedIn' : 'playerPage.notRankedInAll', { inCompetition: inView }))}</p>`);
  }
  if (keys.length > 0) {
    parts.push(`<section><h2>${esc(text(language, 'static.player.statsHeading', { name: file.name }))}</h2>${statsList(language, tabId, keys, stats, isV31(file))}</section>`);
  }
  if (source) {
    parts.push(`<section><h2>${esc(text(language, 'static.player.ingredientsHeading', { name: file.name }))}</h2><p>${esc(text(language, 'static.player.ingredientsNote'))}</p><p class="sp-tougher">${esc(text(language, 'whyPanel.tougher'))}</p>${ingredientTable(language, source.ingredients, view, text(language, 'static.player.ingredientsHeading', { name: file.name }))}</section>`);
  }
  // The other roles and competitions: only the links the app shows, with no numbers.
  const search = (v, r) => pageSearch(v, r, role);
  const others = [
    ...roles.filter(r => r !== role && file.views[view]?.[r]).map(r => link(here + search(view, r), text(language, 'playerPage.alsoRanked.link', { role: roleNoun(language, r) }))),
    ...views.filter(v => v !== view).map(v => link(here + search(v, role), viewName(language, v))),
  ];
  const compare = link(compareHref({ category: tabId, view, names: [entry.addressName] }, language), text(language, 'compare.buttonLabel', { name: file.name }));
  const code = leagueCodeOfView(view);
  const categoryList = link(publicPath(addressPath(code ? LEAGUE_ADDRESSES.find(l => l.code === code).slug : '', tabSlug(tabId, language)), language), `${text(language, `categories.${tabId}.label`)} ${text(language, `in.${code ?? 'europe'}`)}`);
  const howLink = link(publicPath(infoPath('howItWorks', language), language), text(language, 'whyPanel.howLink'));
  parts.push(`<section class="sp-links"><h2>${esc(text(language, 'static.player.moreHeading'))}</h2><ul><li>${link(clubHref, text(language, 'static.player.clubLink', { club: club.name }))}</li><li>${categoryList}</li><li>${howLink}</li>${others.map(l => `<li>${l}</li>`).join('')}<li>${compare}</li></ul></section>`);

  const crumbs = [{ name: SITE_NAME, path: publicPath('/', language) }];
  if (league) crumbs.push({ name: leagueName(language, league.code), path: publicPath(addressPath(league.slug), language) });
  crumbs.push({ name: club.name, path: clubHref }, { name: file.name, path: here });
  const info = entityPageInfo('player', entry.addressName, file.name, language, { club: club.name, role });
  return {
    id: `player:${entry.addressName}`, kind: 'player', language, path: here, innerPath: entityPath('player', entry.addressName, language),
    h1: file.name, title: info.title, description: info.description, canonical: info.canonical, alternates: info.alternates,
    main: parts.join('\n'), crumbs, entity: { type: 'Person', name: file.name, url: info.canonical, team: { name: club.name, url: SITE_URL + clubHref } },
    indexable: entry.currentlyRanked === true,
  };
}

// ── Club pages ───────────────────────────────────────────────────────────────────────────────

/** The club hero's Champions League line, in the words of the home page's panel; nothing for a club without a record. */
function championsLeagueLine(language, file, view) {
  const stats = file.views['champions-league']?.stats;
  const record = stats?.wonDrawnLost, points = Number(stats?.points ?? NaN);
  if (!record || Number.isNaN(points)) return ''; // as championsLeagueRecord() of the app
  const adj = view === 'overall' ? file.views.overall?.championsLeagueAdjustment : null;
  const tail = typeof adj === 'number' ? ` ${text(language, adj >= 0 ? 'clubExtras.scoreUp' : 'clubExtras.scoreDown', { value: formatOneDecimal(language, Math.abs(adj)) })}` : '';
  return `<p class="sp-cl">${esc(`${text(language, 'clubExtras.championsLeague')} ${text(language, 'clubExtras.record', { record: String(record), points })}${tail}`)}</p>`;
}

function clubPage(ctx, language, entry) {
  const file = ctx.readClub(entry.addressName);
  if (!file) return fallbackPage(language, 'club', entry);
  const views = VIEWS.filter(v => file.views[v]);
  const view = chosenView(null, views); // as the app: all competitions, or the club's first view
  const e = file.views[view];
  const v31 = isV31(file);
  const homeLeague = LEAGUE_OF_COMPETITION[file.competition] ?? '';
  const crumbLeague = LEAGUE_ADDRESSES.find(l => l.code === (homeLeague || 'ucl'));
  const parts = [`<h1>${esc(file.name)}</h1>`];
  parts.push(`<p class="sp-lead">${esc(text(language, homeLeague ? 'static.club.summary' : 'static.club.summaryEurope', { name: file.name, league: homeLeague ? leagueName(language, homeLeague) : '' }))}</p>`);
  const domestic = view === 'overall' ? views.find(v => v !== 'overall' && v !== 'champions-league') : undefined;
  const inLeague = domestic ? ` · ${squadRankLine(language, file.views[domestic].rank, domestic)}` : '';
  parts.push(`<p class="sp-rankline">${esc(clubRankSentence(language, e.rank, view) + inLeague)}. ${esc(text(language, 'static.player.scoreIs', { score: score(language, e.score) }))}</p>`);
  parts.push(badgeLine(language, e, view));
  parts.push(championsLeagueLine(language, file, view));
  parts.push(`<section><h2>${esc(text(language, 'static.player.statsHeading', { name: file.name }))}</h2>${statsList(language, 'clubs', v31 ? cardStatKeys('club', e.stats) : CLUB_STAT_KEYS, e.stats, v31, view === 'overall' ? 'clubsHome' : 'clubs')}</section>`);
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
        const state = row.state === 'ranked' ? `${text(language, 'clubPage.squad.score')} ${score(language, row.score)}${row.rank !== null ? `, ${squadRankLine(language, row.rank, view)}` : ''}`
          : row.state === 'unranked' ? `${text(language, 'clubPage.squad.notRanked')}; ${text(language, 'static.club.squadLast', { score: score(language, row.score) })}${row.lastRankedDate ? ` (${text(language, 'clubPage.squad.lastRanked', { date: formatDate(language, row.lastRankedDate, true) })})` : ''}`
            : text(language, 'clubPage.squad.notRanked');
        const totals = row.state === 'ranked' ? squadTotalsOf(ctx.readPlayer(p.addressName), view, p.role) : null;
        const tail = totals ? `; ${squadTotalsLine(language, totals, TAB_OF_CATEGORY[p.role], isV31(ctx.readPlayer(p.addressName)))}` : '';
        return `<li>${link(href, p.name)} – ${esc(noun)}, ${esc(state + tail)}</li>`;
      });
      return `<h3>${esc(text(language, `categories.${TAB_OF_CATEGORY[g.role]}.label`))}</h3><ul>${items.join('')}</ul>`;
    });
    parts.push(`<section><h2>${esc(text(language, 'clubPage.squad.heading'))} – ${esc(text(language, 'clubPage.squad.players', { count: squad.count }))}</h2>${groups.join('')}</section>`);
  }
  const compare = link(compareHref({ category: 'clubs', view: 'overall', names: [entry.addressName] }, language), text(language, 'compare.buttonLabel', { name: file.name }));
  const listLink = link(publicPath(addressPath(crumbLeague.slug, tabSlug('clubs', language)), language), `${text(language, 'categories.clubs.label')} ${text(language, `in.${crumbLeague.code}`)}`);
  parts.push(`<section class="sp-links"><h2>${esc(text(language, 'static.player.moreHeading'))}</h2><ul><li>${listLink}</li>${views.filter(v => v !== view).map(v => `<li>${link(publicPath(entityPath('club', entry.addressName, language), language) + pageSearch(v, null, null), viewName(language, v))}</li>`).join('')}<li>${link(publicPath(infoPath('howItWorks', language), language), text(language, 'whyPanel.howLink'))}</li><li>${compare}</li></ul></section>`);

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
