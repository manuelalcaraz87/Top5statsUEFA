// The plain content of the built pages, the head tags, the sitemap and the indexing switch.
// Run after the build and scripts/make-pages.mjs:   node tests/static-pages-test.mjs
// Reads dist/ (the built files and the fetched data) and also builds every page in memory, so it can check both states of the switch.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LANGUAGES, LEAGUE_ADDRESSES, SITE_URL, TAB_ADDRESSES, addressPath, entityPath, infoPath, publicPath, tabSlug } from '../src/app/data/addresses.mjs';
import { buildPages } from '../src/app/data/staticPages.mjs';
import { TOP_LIST, TOP_N, topListView } from '../src/app/data/listSize.mjs';
import { TOP_CLUBS } from '../src/app/data/clubTable.mjs';
import { STAGE_CATEGORIES } from '../src/app/data/podium.mjs';
import { formatFixed } from '../src/app/text/format.mjs';
import { cardStatKeys, formatStatValue } from '../src/app/data/statsV31.mjs';
import { chosenView, defaultRole, noEntryReason, pageSearch, rolesOf, seasonStats, viewsOf, matchesOfView, VIEWS } from '../src/app/data/playerPage.mjs';
import { indexingFromSetting, pristineTemplate, renderPage, robotsContent, robotsTxt, sitemapFiles, sitemapPages } from '../src/app/data/seoFiles.mjs';
import { deriveHowItWorks, weightsFor } from '../src/app/data/howItWorks.mjs';
import { playersByClub } from '../src/app/data/directory.mjs';
import { t } from '../src/app/text/text.mjs';
import { readSiteData } from '../scripts/read-site-data.mjs';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
let failures = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${ok ? '' : detail ? `  — ${detail}` : ''}`); if (!ok) failures++; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const decode = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const strip = html => decode(html.replace(/<[^>]*>/g, ''));

const data = readSiteData(dist + 'data/');
const pages = buildPages(data);
const byPath = new Map(pages.map(p => [p.path, p]));
const template = readFileSync(dist + 'index.html', 'utf8');
const pageFile = path => readFileSync(`${dist}${path.slice(1)}index.html`, 'utf8');
const mainOf = html => /<main class="sp-main">\n([\s\S]*?)\n<\/main>/.exec(html)[1];
// What the page shows at first (the five rows), and what sits in a closed disclosure (the whole list), which is in the HTML all the same.
const shownOf = html => html.replace(/<details[\s\S]*?<\/details>/g, '');
const disclosureOf = (html, name) => new RegExp(`<details class="sp-disclosure" data-disclosure="${name}">([\\s\\S]*?)</details>`).exec(html)?.[1] ?? null;
const rowsOf = html => [...html.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(m => [...m[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map(c => strip(c[1])));
const hrefsOf = html => [...html.matchAll(/<a [^>]*href="([^"]*)"/g)].map(m => decode(m[1]));
const fmt = n => n.toFixed(1);
const FILE_CATEGORY = { clubs: 'club', strikers: 'striker', creators: 'creator', defenders: 'defender', goalkeepers: 'goalkeeper' };
const VIEW_OF = { 'la-liga': 'spain', epl: 'england', 'serie-a': 'italy', bundesliga: 'germany', 'ligue-1': 'france', ucl: 'champions-league' };

// ── The built files exist for every page ───────────────────────────────────────
check('every page of the site has a built file', pages.every(p => existsSync(`${dist}${p.path.slice(1)}index.html`)));
check('the page count is what the addresses and the data say', pages.length === LANGUAGES.length * (7 * 6 + 4 + data.clubsIndex.clubs.length + data.playersIndex.players.length), String(pages.length));

// ── List pages: names, scores, ranks and order equal the data file ─────────────────────────────
for (const language of LANGUAGES) {
  for (const [league, tabId] of [[null, 'strikers'], [LEAGUE_ADDRESSES[0], 'clubs'], [LEAGUE_ADDRESSES[2], 'creators'], [LEAGUE_ADDRESSES[5], 'goalkeepers'], [null, 'clubs'], [LEAGUE_ADDRESSES[1], 'defenders']]) {
    const path = publicPath(addressPath(league?.slug ?? '', tabSlug(tabId, language)), language);
    const page = shownOf(mainOf(pageFile(path)));
    // A competition's page has more tables under the list (club table, season race): the list is the first. A streak badge sits in the name's cell.
    const html = league ? page.replace(/ <span class="sp-badge">[^<]*<\/span>/g, '') : page;
    const first = league ? /<table[\s\S]*?<\/table>/.exec(html)[0] : html;
    const view = league ? VIEW_OF[league.code] : 'overall';
    const expected = [...data.scores.categories[FILE_CATEGORY[tabId]][view]].sort((a, b) => a.rank - b.rank).slice(0, tabId === 'clubs' && league ? TOP_CLUBS : TOP_N);
    const rows = rowsOf(first).slice(1);
    const scoreCell = row => (league ? row[tabId === 'clubs' ? 2 : 3] : row[row.length - 1]);
    check(`${path}: ${expected.length} rows in the file's order, with the file's rank, name and score`,
      rows.length === expected.length && expected.every((e, i) => rows[i][0] === String(e.rank) && rows[i][1] === e.name && scoreCell(rows[i]).startsWith(fmt(e.score))), `${rows.length} rows`);
    if (tabId !== 'clubs') check(`${path}: each row names the player's club`, expected.every((e, i) => rows[i][2] === e.club));
    check(`${path}: holds only what the app shows at first (${expected.length} of ${TOP_N} entries), and its heading says Top 5`, expected.length === Math.min(TOP_N, data.scores.categories[FILE_CATEGORY[tabId]][view].length) && html.includes(`Top ${TOP_N}`));
    check(`${path}: one h1`, (html.match(/<h1>/g) ?? []).length === 1);
    check(`${path}: every name is a link to its page`, expected.every(e => html.includes(`href="${publicPath(entityPath(tabId === 'clubs' ? 'club' : 'player', e.addressName, language), language)}"`)));
  }
  const home = mainOf(pageFile(publicPath('/', language)));
  // The home page: for every category of the podium its top five, what the leader's score is made of and the closed top 20.
  const sections = [...home.matchAll(/<section><h2>([\s\S]*?)<\/section>/g)].map(m => m[0]);
  check(`${publicPath('/', language)}: one section per category of the podium`, sections.length === STAGE_CATEGORIES.length, String(sections.length));
  STAGE_CATEGORIES.forEach((id, n) => {
    const section = sections[n] ?? '';
    const tag = `${publicPath('/', language)} ${id}`;
    const all = [...data.scores.categories[FILE_CATEGORY[id]].overall].sort((a, b) => a.rank - b.rank);
    const five = all.slice(0, TOP_N);
    const rows = rowsOf(shownOf(section)).slice(1, 1 + five.length);
    const scoreAt = id === 'clubs' ? 2 : 3;
    check(`${tag}: the top five in the file's order, with the file's rank, name, club and score`, rows.length === five.length && five.every((e, i) => rows[i][0] === String(e.rank) && rows[i][1] === e.name && (id === 'clubs' || rows[i][2] === e.club) && rows[i][scoreAt].startsWith(fmt(e.score))), JSON.stringify(rows[0]));
    check(`${tag}: each row has a cell for every season stat of the cards`, rows.every((r, i) => r.length === scoreAt + 1 + cardStatKeys(FILE_CATEGORY[id], five[i].stats).length));
    check(`${tag}: all five entries' season totals are the file's`, rows.length === five.length && rows.every((r, i) => same(r.slice(scoreAt + 1), cardStatKeys(FILE_CATEGORY[id], five[i].stats).map(k => formatStatValue(k, five[i].stats[k], t(`statsV31.${id}.${k}`, {}, language), (v, d) => formatFixed(language, v, d))))), JSON.stringify(rows[0]));
    check(`${tag}: what the leader's score is made of`, (section.match(/<th scope="row">[^<]*<\/th><td>/g) ?? []).length >= five[0].ingredients.length);
    const inner = disclosureOf(section, 'top-list');
    if (id === 'clubs') check(`${tag}: no closed table, as in the app`, inner === null);
    else check(`${tag}: the closed table holds the file's top ${Math.min(TOP_LIST, all.length)}`, inner !== null && !/<details[^>]*\sopen/.test(section) && rowsOf(inner).length - 1 === Math.min(TOP_LIST, all.length));
    check(`${tag}: the way to the category's page`, section.includes(`href="${publicPath(addressPath('', tabSlug(id, language)), language)}"`));
  });
}

// ── The closed tables: the whole list is in the page, closed, and equals the file entry by entry ──────────────────────────────
{
  let lists = 0;
  for (const language of LANGUAGES) {
    for (const league of [null, ...LEAGUE_ADDRESSES]) {
      for (const tabId of ['clubs', 'strikers', 'creators', 'defenders', 'goalkeepers']) {
        if (tabId === 'clubs' && !league) continue; // the home page's clubs have no table
        const path = publicPath(addressPath(league?.slug ?? '', tabSlug(tabId, language)), language);
        const view = league ? VIEW_OF[league.code] : 'overall';
        const file = data.scores.categories[FILE_CATEGORY[tabId]][view];
        const html = mainOf(pageFile(path));
        const name = tabId === 'clubs' ? 'clubs-table' : 'top-list';
        const inner = disclosureOf(html, name);
        const expected = tabId === 'clubs' ? file : file.slice(0, TOP_LIST);
        const wantsButton = expected.length > TOP_N;
        if (!wantsButton) { check(`${path}: ${expected.length} entries, so no disclosure`, inner === null); continue; }
        lists++;
        check(`${path}: a disclosure holds the list, and it is closed (no "open")`, inner !== null && !/<details[^>]*\sopen/.test(html));
        if (inner === null) continue;
        const summary = strip(/<summary>([\s\S]*?)<\/summary>/.exec(inner)[1]);
        const wanted = tabId === 'clubs' ? t('clubsTable.showAll', { count: expected.length }, language) : t('topList.showMore', { count: topListView(file.length).labelCount }, language);
        check(`${path}: the button says "${wanted}"`, summary === wanted, summary);
        const rows = rowsOf(inner).slice(1);
        check(`${path}: the disclosure has all ${expected.length} entries, in the file's order, with the file's rank, name and score`,
          rows.length === expected.length && expected.every((e, i) => rows[i][0] === String(e.rank) && rows[i][1] === e.name && rows[i][tabId === 'clubs' ? 2 : 3].startsWith(fmt(e.score))), `${rows.length} rows`);
        if (tabId !== 'clubs') check(`${path}: each row names the player's club, and its first five rows are the five shown`, expected.every((e, i) => rows[i][2] === e.club) && same(rows.slice(0, TOP_N).map(r => r[1]), rowsOf(/<table[\s\S]*?<\/table>/.exec(shownOf(html).replace(/ <span class="sp-badge">[^<]*<\/span>/g, ''))[0]).slice(1).map(r => r[1])));
        const marked = [...inner.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].slice(1).map(m => /sp-few/.test(m[1]));
        check(`${path}: the "${t('fewMatches.mark', {}, language)}" mark is where the file sets it`, same(marked, expected.map(e => e.fewMatches === true)));
        check(`${path}: every name in the disclosure is a link to its page`, expected.every(e => inner.includes(`href="${publicPath(entityPath(tabId === 'clubs' ? 'club' : 'player', e.addressName, language), language)}"`)));
      }
    }
  }
  check('closed tables were checked on many lists', lists >= 60, String(lists));
  const goalkeepers = [null, ...LEAGUE_ADDRESSES].map(l => data.scores.categories.goalkeeper[l ? VIEW_OF[l.code] : 'overall'].length);
  check('some goalkeeper lists hold fewer than 20 (the label then uses the real count)', goalkeepers.some(n => n > TOP_N && n < TOP_LIST));
}
{
  const v = n => topListView(n);
  check('topListView: 0 to 5 entries give no button', [0, 1, 5].every(n => !v(n).button));
  check('topListView: 6 to 19 entries give "Show top n"', [6, 12, 19].every(n => v(n).button && v(n).labelKey === 'topList.showMore' && v(n).labelCount === n));
  check('topListView: 20 entries give "Show top 20", and a longer file still says 20', v(20).labelCount === 20 && v(35).labelCount === 20 && v(35).shown === 20);
  check('topListView: open says "Show top 5 only" and is expanded', topListView(12, true).labelKey === 'topList.showFewer' && topListView(12, true).labelCount === 5 && topListView(12, true).expanded);
  check('topListView: with no button it is never expanded', !topListView(5, true).expanded && !topListView(5, true).button);
  check('the wording: English 12 / 20 / open, Spanish 12 / 20 / open', t('topList.showMore', { count: 12 }, 'en') === 'Show top 12' && t('topList.showMore', { count: 20 }, 'en') === 'Show top 20' && t('topList.showFewer', { count: 5 }, 'en') === 'Show top 5 only'
    && t('topList.showMore', { count: 12 }, 'es') === 'Ver los 12 mejores' && t('topList.showMore', { count: 20 }, 'es') === 'Ver los 20 mejores' && t('topList.showFewer', { count: 5 }, 'es') === 'Ver solo los 5 mejores');
}

// The same table written from a file of older rules (3.0): the five classic stats, with the old labels.
{
  const older = { ...data, scores: { ...data.scores, rulesVersion: '3.0' } };
  const list = buildPages(older).find(p => p.id === 'list::strikers' && p.language === 'en');
  const inner = disclosureOf(list.main, 'top-list');
  const head = [...inner.matchAll(/<th scope="col">([^<]*)<\/th>/g)].map(m => m[1]);
  const labels = ['goals', 'minutesPerGoal', 'shotsOnTarget', 'assists', 'minutesPlayed'].map(k => t(`stats.strikers.${k}`, {}, 'en'));
  check('rules 3.0: the closed table has the five classic stats, in the cards\' order', same(head.slice(4, 9), labels), head.join(' | '));
  const first = data.scores.categories.striker.overall[0].stats;
  check('rules 3.0: the first row carries the file\'s numbers', rowsOf(inner)[1].slice(4, 9).join() === ['goals', 'minutesPerGoal', 'shotsOnTarget', 'assists', 'minutesPlayed'].map(k => String(first[k])).join());
}

// ── Player pages: what the app shows when the address is opened with no parameters ────────────────
const readMatches = a => data.readPlayerMatches(a)?.matches ?? null;
for (const language of LANGUAGES) {
  const ranked = ['lamine-yamal-386828', 'raphinha-1496', 'benoit-badiashile-95'];
  const unranked = data.playersIndex.players.filter(p => !p.currentlyRanked).slice(0, 3).map(p => p.addressName);
  for (const addressName of [...ranked, ...unranked]) {
    const file = data.readPlayer(addressName);
    if (!file) continue;
    const path = publicPath(entityPath('player', addressName, language), language);
    const html = mainOf(pageFile(path));
    const rows = rowsOf(html);
    const matches = readMatches(addressName);
    const roles = rolesOf(file);
    const role = defaultRole(file.position, roles);
    const views = viewsOf(file, matches);
    const view = chosenView(null, views);
    const e = file.views[view]?.[role];
    check(`${path}: h1 is the name, and the club is a link to its page`, html.includes(`<h1>${file.name}</h1>`) && html.includes(`href="${publicPath(entityPath('club', file.club.addressName, language), language)}"`));
    if (e && e.ranked) check(`${path}: the app's default role and view (${role}, ${view}): its rank and Top5 Score`, new RegExp(`sp-rankline">[^<]*\\b${e.rank}\\b[^<]*\\b${fmt(e.score).replace('.', '[.,]')}`).test(html));
    else if (e) check(`${path}: the app's default entry is not ranked: last score and date shown`, html.includes(fmt(e.lastRanked.score)) && /sp-note/.test(html));
    else check(`${path}: no entry in the app's default view (${view}) for the default role: says so, no scores of other views`, /sp-note/.test(html) && noEntryReason(file, view, role) !== null);
    // The season stats come from the entry the app uses (or, with none, from his matches of the view).
    const { keys, stats } = seasonStats(file, role, view, matches ? matchesOfView(matches, view) : [], /^(\d+)\.(\d+)/.test(file.rulesVersion ?? '') && (Number(file.rulesVersion.split('.')[0]) > 3 || Number(file.rulesVersion.split('.')[1]) >= 1));
    const dds = [...html.matchAll(/<dd>([^<]*)<\/dd>/g)].map(m => decode(m[1]));
    check(`${path}: the ${keys.length} stat tiles are the app's (same entry or matches), same count`, dds.length === keys.length, `${dds.length} vs ${keys.length}`);
    if (e) check(`${path}: no table of other roles or competitions with numbers (only links)`, !/class="sp-rank[ "]/.test(html) && rows.every(r => r.length <= 2));
    const others = roles.filter(r => r !== role && file.views[view]?.[r]).map(r => pageSearch(view, r, role)).concat(views.filter(v => v !== view).map(v => pageSearch(v, role, role)));
    check(`${path}: each other role and competition is a link (${others.length}), as the app's`, others.every(q => html.includes(`href="${path}${q}"`)));
    check(`${path}: the page links to its club and the comparison`, hrefsOf(html).some(h => h.startsWith(publicPath(infoPath('compare', language), language) + '?')));
    if (e) {
      const source = e.ranked ? e : e.lastRanked;
      check(`${path}: the ingredients and their weights are all there`, source.ingredients.every(i => rows.some(r => r[1] && r[1].replace('%', '').replace(',', '.') === String(i.weight))) || source.ingredients.every(i => html.includes(`${i.weight}%`)));
    }
  }
}
// Benoît Badiashile: the app opens on his league view with no entry, and his stats are worked out from his matches there, not the Champions League's.
{
  const file = data.readPlayer('benoit-badiashile-95');
  if (file) {
    const matches = readMatches('benoit-badiashile-95');
    const role = defaultRole(file.position, rolesOf(file));
    const view = chosenView(null, viewsOf(file, matches));
    const fromLeague = seasonStats(file, role, view, matchesOfView(matches, view), true);
    const clView = file.views['champions-league']?.[role];
    check('Badiashile: the static stats are those of the view the app opens on', view !== 'champions-league' && fromLeague.keys.length > 0 && (!clView || !same(fromLeague.stats, (clView.ranked ? clView : clView.lastRanked).stats)));
  }
}

// ── Club pages ───────────────────────────────────────────────────────────────────────────────
for (const language of LANGUAGES) {
  for (const addressName of ['barcelona', 'arsenal', 'inter']) {
    if (!data.readClub(addressName)) continue;
    const file = data.readClub(addressName);
    const path = publicPath(entityPath('club', addressName, language), language);
    const html = mainOf(pageFile(path));
    const rows = rowsOf(html);
    check(`${path}: h1 is the name`, html.includes(`<h1>${file.name}</h1>`));
    const view = chosenView(null, VIEWS.filter(v => file.views[v]));
    check(`${path}: the app's default view (${view}): its rank and Top5 Score, and no table of other views`, new RegExp(`sp-rankline">[^<]*\\b${file.views[view].rank}\\b[^<]*${fmt(file.views[view].score).replace('.', '[.,]')}`).test(html) && !/class="sp-rank[ "]/.test(html));
    const leaders = Object.values(file.views[view].leaders ?? {});
    check(`${path}: the best player in each role is a link`, leaders.every(l => html.includes(`href="${publicPath(entityPath('player', l.addressName, language), language)}"`)));
    const squad = file.views[view].squad ?? [];
    check(`${path}: the whole squad (${squad.length}) is listed as links, each with role and score`, squad.length > 0 && squad.every(p => html.includes(`href="${publicPath(entityPath('player', p.addressName, language), language)}">${p.name.replace(/&/g, '&amp;')}</a>`) && (p.score === null || html.includes(fmt(p.score)))));
  }
}

// ── The club page's Champions League line, and the note on tougher opponents ──────────────────────
for (const language of LANGUAGES) {
  const list = data.scores.categories.club;
  const wrong = [];
  let withRecord = 0;
  for (const { addressName } of data.clubsIndex.clubs) {
    const file = data.readClub(addressName);
    if (!file) continue;
    const html = mainOf(pageFile(publicPath(entityPath('club', addressName, language), language)));
    const got = /<p class="sp-cl">([^<]*)<\/p>/.exec(html)?.[1];
    // Expected from the scores file, which is where the home page's panel reads it.
    const cl = list['champions-league'].find(e => e.name === file.name);
    const adj = list.overall.find(e => e.name === file.name)?.championsLeagueAdjustment;
    let want;
    if (cl?.stats?.wonDrawnLost) {
      withRecord++;
      const tail = typeof adj === 'number' ? ` ${t(adj >= 0 ? 'clubExtras.scoreUp' : 'clubExtras.scoreDown', { value: formatFixed(language, Math.abs(adj), 1) }, language)}` : '';
      want = `${t('clubExtras.championsLeague', {}, language)} ${t('clubExtras.record', { record: cl.stats.wonDrawnLost, points: cl.stats.points }, language)}${tail}`;
    }
    if ((got === undefined ? undefined : decode(got)) !== want) wrong.push(`${addressName}: "${got}" instead of "${want}"`);
  }
  check(`${language}: the Champions League record line of each of the ${withRecord} clubs that has one, and of no other`, withRecord > 0 && wrong.length === 0, wrong.slice(0, 3).join('; '));
  const player = mainOf(pageFile(publicPath(entityPath('player', data.playersIndex.players.find(p => p.currentlyRanked).addressName, language), language)));
  check(`${language}: a player page says that tougher opponents and leagues count for more`, player.includes(t('whyPanel.tougher', {}, language)));
}

// ── How it works, compare, directories ──────────────────────────────────────────────────────────
for (const language of LANGUAGES) {
  const how = mainOf(pageFile(publicPath(infoPath('howItWorks', language), language)));
  const derived = deriveHowItWorks(data.scores);
  check(`${language} how it works: all seven questions and answers are there`, [1, 2, 3, 4, 5, 6, 7].every(n => how.includes(t(`howItWorksPage.faq.q${n}`, {}, language).replace(/&/g, '&amp;')) && how.includes(t(`howItWorksPage.faq.a${n}`, {}, language).replace(/&/g, '&amp;').replace(/"/g, '&quot;'))));
  check(`${language} how it works: every category's weights are there`, ['club', 'striker', 'creator', 'defender', 'goalkeeper'].every(c => weightsFor(derived, c, 'overall').every(({ weight }) => how.includes(`${weight}%`))));
  const compare = mainOf(pageFile(publicPath(infoPath('compare', language), language)));
  const links = hrefsOf(compare).filter(h => h.includes('?t='));
  check(`${language} compare: example comparisons link to the compare page with real names`, links.length >= 5 && links.every(h => h.startsWith(publicPath(infoPath('compare', language), language) + '?t=') && /[?&]p=[a-z0-9-]+,[a-z0-9-]+$/.test(h)));
  const players = mainOf(pageFile(publicPath(infoPath('players', language), language)));
  const rankedNow = data.playersIndex.players.filter(p => p.currentlyRanked);
  const listed = hrefsOf(players).filter(h => h.startsWith(publicPath(entityPath('player', 'x', language), language).replace('x/', '')));
  check(`${language} players directory: lists exactly the ${rankedNow.length} ranked players, none twice`, listed.length === rankedNow.length && new Set(listed).size === listed.length && rankedNow.every(p => listed.includes(publicPath(entityPath('player', p.addressName, language), language))));
  check(`${language} players directory: grouped by club in A to Z order`, same([...players.matchAll(/<h2>(?:<a [^>]*>)?([^<]*)/g)].map(m => decode(m[1])), playersByClub(data.playersIndex.players, data.clubsIndex.clubs).map(g => g.club)));
  const clubs = mainOf(pageFile(publicPath(infoPath('allClubs', language), language)));
  check(`${language} clubs directory: links every one of the ${data.clubsIndex.clubs.length} clubs`, data.clubsIndex.clubs.every(c => clubs.includes(`href="${publicPath(entityPath('club', c.addressName, language), language)}"`)));
}

// ── Every internal link in the static content points at a generated page ─────────────────────────
{
  const known = new Set(pages.map(p => p.path));
  const broken = [];
  let total = 0;
  for (const page of pages) {
    const html = frameLinks(page);
    for (const href of html) {
      total++;
      if (/^https?:|^mailto:/.test(href)) continue;
      const path = href.split('?')[0].split('#')[0];
      if (!known.has(path)) broken.push(`${page.path} -> ${href}`);
    }
  }
  check(`all ${total} internal links in the static content point at generated pages`, broken.length === 0, broken.slice(0, 3).join('; '));
}
function frameLinks(page) {
  const html = pageFile(page.path);
  return hrefsOf(/<div id="root">([\s\S]*?)<\/div><script|<div id="root">([\s\S]*)/.exec(html)[0].split('<script')[0]);
}

// ── Crawling: every page that should be found is reachable by a link from another page ─────────────────
{
  const linked = new Set();
  for (const page of pages) for (const href of frameLinks(page)) if (!/^https?:|^mailto:/.test(href)) linked.add(href.split('?')[0].split('#')[0]);
  const orphans = pages.filter(p => !linked.has(p.path));
  check(`no page of the site is without a link to it from another page: ${pages.length - orphans.length} of ${pages.length} are linked, ${orphans.length} are not`, orphans.length === 0, orphans.slice(0, 3).map(p => p.path).join(' '));
  for (const language of LANGUAGES) {
    const dir = mainOf(pageFile(publicPath(infoPath('players', language), language)));
    const rankedNow = data.playersIndex.players.filter(p => p.currentlyRanked);
    const inSquad = new Map();
    for (const c of data.clubsIndex.clubs) {
      const f = data.readClub(c.addressName);
      const v = f ? chosenView(null, VIEWS.filter(x => f.views[x])) : null;
      const squadHtml = f ? mainOf(pageFile(publicPath(entityPath('club', c.addressName, language), language))) : '';
      for (const p of f?.views[v]?.squad ?? []) if (squadHtml.includes(`href="${publicPath(entityPath('player', p.addressName, language), language)}"`)) inSquad.set(p.addressName, true);
    }
    const ownClub = rankedNow.filter(p => data.readPlayer(p.addressName)).filter(p => {
      const f = data.readPlayer(p.addressName); const club = data.readClub(f.club.addressName);
      return club && (club.views.overall?.squad ?? Object.values(club.views)[0]?.squad ?? []).some(q => q.addressName === p.addressName);
    });
    check(`${language}: each of the ${rankedNow.length} ranked players is in the players directory`, rankedNow.every(p => dir.includes(`href="${publicPath(entityPath('player', p.addressName, language), language)}"`)));
    check(`${language}: each ranked player whose club's squad lists him (${ownClub.length} of ${rankedNow.length}) is linked from that squad list`, ownClub.every(p => inSquad.get(p.addressName)));
  }
  const allClubs = mainOf(pageFile(publicPath(infoPath('allClubs', 'en'), 'en')));
  check('every club is linked from the clubs directory', data.clubsIndex.clubs.every(c => allClubs.includes(`href="${publicPath(entityPath('club', c.addressName, 'en'), 'en')}"`)));
}

// ── Titles and descriptions ────────────────────────────────────────────────────────────────────
for (const language of LANGUAGES) {
  const mine = pages.filter(p => p.language === language);
  const names = [...new Set([...data.clubsIndex.clubs.map(c => c.name), ...data.playersIndex.players.map(p => p.name)])].sort((a, b) => b.length - a.length);
  const withoutNames = s => names.reduce((out, n) => (/\d/.test(n) ? out.split(n).join('') : out), s);
  const dupTitles = mine.filter((p, i) => mine.findIndex(q => q.title === p.title) !== i);
  const dupDescriptions = mine.filter((p, i) => mine.findIndex(q => q.description === p.description) !== i);
  check(`${language}: every title is unique`, dupTitles.length === 0, dupTitles.slice(0, 3).map(p => p.title).join(' | '));
  check(`${language}: every description is unique`, dupDescriptions.length === 0, dupDescriptions.slice(0, 3).map(p => p.description).join(' | '));
  const suffix = t('pages.titleSuffix', {}, language);
  check(`${language}: no description over 160 characters`, mine.every(p => p.description.length <= 160));
  check(`${language}: a title keeps " | Top5Stats" only when it fits in 60 characters; without it, a name is never cut`, mine.every(p => (p.title.endsWith(suffix) ? p.title.length <= 60 : !p.title.endsWith('Top5Stats') && (p.title.length + suffix.length > 60 || p.kind === 'list' && p.path === publicPath('/', language)))), mine.filter(p => p.title.endsWith(suffix) && p.title.length > 60).slice(0, 3).map(p => p.title).join(' | '));
  const longTitles = mine.filter(p => p.title.length > 60);
  console.log(`      ${language}: ${longTitles.length} of ${mine.length} titles are over 60 characters; longest description ${Math.max(...mine.map(p => p.description.length))}`);
  for (const p of [...mine].sort((x, y) => y.title.length - x.title.length).slice(0, 10)) console.log(`        ${p.title.length}  ${p.title}`);
  check(`${language}: titles and descriptions carry no numbers that go stale`, mine.every(p => !/\d/.test(withoutNames(p.title).replace(/Top ?5/g, '').replace(/Ligue 1/g, '')) && !/\d/.test(withoutNames(p.description).replace(/Top ?5/g, '').replace(/Ligue 1/g, '').replace(/\b0 (a|to) 100\b/g, ''))), mine.filter(p => /\d/.test(withoutNames(p.title).replace(/Top ?5/g, '').replace(/Ligue 1/g, ''))).slice(0, 3).map(p => p.title).join(' | '));
}

// ── Head tags and structured data of every built page ───────────────────────────────────────────
{
  const bad = [];
  const oneOf = (html, re) => (html.match(re) ?? []).length === 1;
  for (const page of pages) {
    const html = pageFile(page.path);
    const head = html.slice(0, html.indexOf('</head>'));
    const other = LANGUAGES.find(l => l !== page.language);
    const must = [
      oneOf(head, /<link rel="canonical"/), oneOf(head, /<meta property="og:title"/), oneOf(head, /<meta property="og:description"/), oneOf(head, /<meta property="og:url"/),
      oneOf(head, /<meta property="og:type"/), oneOf(head, /<meta property="og:site_name"/), oneOf(head, /<meta property="og:locale" /), oneOf(head, /<meta property="og:locale:alternate"/),
      head.includes('<meta name="twitter:card" content="summary" />'), head.includes('SHARE IMAGE'), !/og:image|twitter:image/.test(head.replace(/<!--[\s\S]*?-->/g, '')),
      head.includes(`<meta property="og:url" content="${page.canonical}" />`), oneOf(head, /<meta name="robots"/), oneOf(html, /<h1[ >]/),
      (html.match(/hreflang="/g) ?? []).length >= 3 + 0, !/\sid="/.test(html.slice(html.indexOf('data-static-page'), html.indexOf('</main>'))),
    ];
    if (must.some(ok => !ok)) bad.push(`${page.path} (${must.map((ok, i) => (ok ? '' : i)).filter(x => x !== '').join(',')})`);
    // structured data: only what is allowed, only names and addresses
    const ld = [...head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
    const types = ld.map(x => x['@type']).sort().join();
    const want = [page.crumbs.length ? 'BreadcrumbList' : null, page.entity?.type ?? null].filter(Boolean).sort().join();
    if (types !== want) bad.push(`${page.path} structured data ${types} != ${want}`);
    if (/"(logo|image|aggregateRating|ratingValue|offers|review)"/.test(JSON.stringify(ld))) bad.push(`${page.path} has forbidden structured data`);
    if (page.kind === 'player' && !ld.some(x => x['@type'] === 'Person' && x.name && x.url === page.canonical && x.memberOf?.name)) bad.push(`${page.path} person`);
    if (page.kind === 'club' && !ld.some(x => x['@type'] === 'SportsTeam' && x.name && x.url === page.canonical)) bad.push(`${page.path} team`);
    if (page.kind === 'list' && !ld.some(x => x['@type'] === 'BreadcrumbList')) bad.push(`${page.path} breadcrumb`);
    if (page.path === publicPath('/', page.language) !== ld.some(x => x['@type'] === 'WebSite')) bad.push(`${page.path} website`);
    void other;
  }
  check('every built page has its canonical, language links, social tags, one h1, an image placeholder and the right structured data', bad.length === 0, bad.slice(0, 3).join('; '));
}

// ── The sitemap ────────────────────────────────────────────────────────────────────────────────
{
  const expected = new Set();
  for (const language of LANGUAGES) {
    for (const league of [null, ...LEAGUE_ADDRESSES]) for (const tab of TAB_ADDRESSES) expected.add(SITE_URL + publicPath(addressPath(league?.slug ?? '', tab.slugs[language]), language));
    for (const id of ['howItWorks', 'compare', 'players', 'allClubs']) expected.add(SITE_URL + publicPath(infoPath(id, language), language));
    for (const c of data.clubsIndex.clubs) expected.add(SITE_URL + publicPath(entityPath('club', c.addressName, language), language));
    for (const p of data.playersIndex.players) if (p.currentlyRanked) expected.add(SITE_URL + publicPath(entityPath('player', p.addressName, language), language));
  }
  const files = sitemapFiles(pages);
  check('the sitemap is one file (the pages are far fewer than the standard allows)', files.length === 1 && files[0].name === 'sitemap.xml');
  const xml = files[0].content;
  const urls = [...xml.matchAll(/<url><loc>([^<]*)<\/loc>/g)].map(m => decode(m[1]));
  check(`the sitemap lists exactly the pages that should be found (${expected.size})`, urls.length === expected.size && urls.every(u => expected.has(u)) && new Set(urls).size === urls.length, `${urls.length} listed`);
  check('no player who is not ranked now, no 404, no address with parameters is in the sitemap', !data.playersIndex.players.filter(p => !p.currentlyRanked).some(p => urls.includes(SITE_URL + publicPath(entityPath('player', p.addressName, 'en'), 'en'))) && !urls.some(u => u.includes('?') || u.endsWith('/404.html')));
  const entries = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(m => m[1]);
  check('every address has its English and Spanish twin, and x-default, in the sitemap', entries.every(e => {
    const loc = decode(/<loc>([^<]*)/.exec(e)[1]);
    const alts = Object.fromEntries([...e.matchAll(/hreflang="([^"]*)" href="([^"]*)"/g)].map(m => [m[1], decode(m[2])]));
    return (alts.en === loc || alts.es === loc) && urls.includes(alts.en) && urls.includes(alts.es) && alts['x-default'] === alts.en;
  }));
  check('every address has lastmod from the data\'s date', entries.every(e => new RegExp(`<lastmod>${String(data.scores.generatedAt).slice(0, 10)}</lastmod>`).test(e)));
  const built = /<meta name="robots" content="index, follow"/.test(pageFile('/players/lamine-yamal-386828/'));
  check(built ? 'ON build: sitemap.xml in dist/ is the same' : 'OFF build: there is no sitemap.xml (or sitemap-N.xml) in dist/ at all', built ? readFileSync(dist + 'sitemap.xml', 'utf8') === xml : !existsSync(dist + 'sitemap.xml') && !readdirSync(dist).some(f => /^sitemap/.test(f)));
  check('the sitemap pages are exactly the pages marked indexable', sitemapPages(pages).length === expected.size);
  const many = Array.from({ length: 18 }, () => pages).flat().filter(p => p.indexable);
  const split = sitemapFiles(many);
  check('a sitemap past 45,000 addresses is split into files with an index', split.length > 2 && split[0].content.includes('<sitemapindex') && split.slice(1).every(f => (f.content.match(/<url>/g) ?? []).length <= 45000));
}

// ── The switch: both states ────────────────────────────────────────────────────────────────────
{
  const rankedPlayer = byPath.get('/players/lamine-yamal-386828/');
  const unrankedEntry = data.playersIndex.players.find(p => !p.currentlyRanked);
  const unrankedPlayer = byPath.get(entityPath('player', unrankedEntry.addressName, 'en'));
  const robotsOf = html => /<meta name="robots" content="([^"]*)"/.exec(html)[1];
  const off = renderPage(template, rankedPlayer, { indexing: false });
  const on = renderPage(template, rankedPlayer, { indexing: true });
  check('OFF: a ranked player page says "noindex, nofollow"', robotsOf(off) === 'noindex, nofollow');
  check('ON: a ranked player page says "index, follow"', robotsOf(on) === 'index, follow');
  check('ON: a player not ranked now says "noindex, follow"', robotsOf(renderPage(template, unrankedPlayer, { indexing: true })) === 'noindex, follow');
  check('OFF: a player not ranked now says "noindex, nofollow"', robotsOf(renderPage(template, unrankedPlayer, { indexing: false })) === 'noindex, nofollow');
  check('the switch changes nothing but the robots tag', off.replace(/<meta name="robots"[^>]*>/, '') === on.replace(/<meta name="robots"[^>]*>/, ''));
  check('OFF: every page says noindex', pages.every(p => robotsContent(p, false) === 'noindex, nofollow'));
  check('ON: exactly the pages marked indexable say "index, follow", all others "noindex, follow"', pages.every(p => robotsContent(p, true) === (p.indexable ? 'index, follow' : 'noindex, follow')));
  check('ON: the only pages that stay noindex are the players not ranked now', pages.filter(p => !p.indexable).every(p => p.kind === 'player') && pages.filter(p => !p.indexable).length === 2 * data.playersIndex.players.filter(p => !p.currentlyRanked).length);
  check('OFF: robots.txt asks search engines not to crawl and has no sitemap line', robotsTxt(false) === 'User-agent: *\nDisallow: /\n');
  check('ON: robots.txt allows crawling and points at the sitemap', /Allow: \//.test(robotsTxt(true)) && !/Disallow: \//.test(robotsTxt(true)) && robotsTxt(true).includes(`Sitemap: ${SITE_URL}/sitemap.xml`));
  check('the setting is on only for the word "true"', ['true', 'TRUE', ' true '].every(v => indexingFromSetting(v)) && [undefined, '', 'false', '1', 'yes', 'on', 'truee'].every(v => !indexingFromSetting(v)));
  check('running the page step twice starts from the same page', renderPage(renderPage(template, rankedPlayer, { indexing: true }), rankedPlayer, { indexing: true }) === on && pristineTemplate(on).includes('<div id="root"></div>'));
  const notFound = readFileSync(dist + '404.html', 'utf8');
  check('the 404 page is noindex whatever the switch says', /<meta name="robots" content="noindex, nofollow"/.test(notFound));
  const built = pageFile('/players/lamine-yamal-386828/');
  check('the built file matches the state the build was made in', /<meta name="robots" content="(noindex, nofollow|index, follow)"/.test(built));
  console.log('\n--- head of /players/lamine-yamal-386828/ with the switch OFF ---');
  console.log(off.slice(off.indexOf('<title>'), off.indexOf('</head>')).replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, (m, j) => `<script type="application/ld+json">${j.length > 160 ? j.slice(0, 160) + '…' : j}</script>`));
}

// ── Redesign: the league rank, the squad totals, the ways on, and what each page asks for early ──────────────
for (const language of LANGUAGES) {
  const path = publicPath(entityPath('player', 'raphinha-1496', language), language);
  if (byPath.has(path)) {
    const html = pageFile(path);
    const file = data.readPlayer('raphinha-1496');
    const spain = file.views.spain?.striker;
    if (spain?.ranked) check(`${path}: the rank line also gives the league rank`, new RegExp(`sp-rankline">[^<]* · [^<]*\\b${spain.rank}\\b[^<]*La Liga`).test(html));
    check(`${path}: links on to the category list and How it works`, mainOf(html).includes(`href="${publicPath(addressPath('', tabSlug('strikers', language)), language)}"`) && mainOf(html).includes(`href="${publicPath(infoPath('howItWorks', language), language)}"`));
    check(`${path}: asks early for the heading font and the player page's code, not the club's`, /rel="preload" as="font"[^>]*barlow-condensed-latin-700/.test(html) && /rel="modulepreload"[^>]*PlayerPage-/.test(html) && !/ClubPage-/.test(html));
  }
  const clubPath = publicPath(entityPath('club', 'barcelona', language), language);
  if (byPath.has(clubPath)) {
    const html = pageFile(clubPath);
    const goals = data.readPlayer('raphinha-1496')?.views.overall?.striker?.stats?.goals;
    const item = [...mainOf(html).matchAll(/<li>[\s\S]*?<\/li>/g)].map(m => strip(m[0])).find(x => x.startsWith('Raphinha – ') && x.includes(';'));
    check(`${clubPath}: the squad list states each ranked player's season totals`, !!item && item.includes(` ${goals}`), item ?? 'no line with totals');
    check(`${clubPath}: links on to How it works and asks early for the club page's code`, mainOf(html).includes(`href="${publicPath(infoPath('howItWorks', language), language)}"`) && /rel="modulepreload"[^>]*ClubPage-/.test(html));
  }
  const home = pageFile(publicPath('/', language));
  check(`${publicPath('/', language)}: the home page asks early for no other page's code`, !/(PlayerPage|ClubPage|ComparePage)-/.test(home));
}

if (failures) { console.log(`\n${failures} check(s) failed.`); process.exit(1); }
console.log('\nThe static content, head tags, sitemap and switch are right.');
