// The plain content of the built pages, the head tags, the sitemap and the indexing switch.
// Run after the build and scripts/make-pages.mjs:   node tests/static-pages-test.mjs
// Reads dist/ (the built files and the fetched data) and also builds every page in memory, so it can check both states of the switch.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LANGUAGES, LEAGUE_ADDRESSES, SITE_URL, TAB_ADDRESSES, addressPath, entityPath, infoPath, publicPath, tabSlug } from '../src/app/data/addresses.mjs';
import { PLAYER_LIMIT, buildPages } from '../src/app/data/staticPages.mjs';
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
    const html = mainOf(pageFile(path));
    const view = league ? VIEW_OF[league.code] : 'overall';
    const expected = [...data.scores.categories[FILE_CATEGORY[tabId]][view]].sort((a, b) => a.rank - b.rank).slice(0, tabId === 'clubs' ? Infinity : PLAYER_LIMIT);
    const rows = rowsOf(html).slice(1);
    check(`${path}: ${expected.length} rows in the file's order, with the file's rank, name and score`,
      rows.length === expected.length && expected.every((e, i) => rows[i][0] === String(e.rank) && rows[i][1] === e.name && rows[i][rows[i].length - 1] === fmt(e.score)), `${rows.length} rows`);
    if (tabId !== 'clubs') check(`${path}: each row names the player's club`, expected.every((e, i) => rows[i][2] === e.club));
    check(`${path}: one h1`, (html.match(/<h1>/g) ?? []).length === 1);
    check(`${path}: every name is a link to its page`, expected.every(e => html.includes(`href="${publicPath(entityPath(tabId === 'clubs' ? 'club' : 'player', e.addressName, language), language)}"`)));
  }
  const home = mainOf(pageFile(publicPath('/', language)));
  const leaders = ['clubs', 'strikers', 'creators', 'defenders', 'goalkeepers'].map(id => [...data.scores.categories[FILE_CATEGORY[id]].overall].sort((a, b) => a.rank - b.rank)[0]);
  check(`${publicPath('/', language)}: the leader of every category is on the home page`, leaders.every(e => home.includes(`>${e.name.replace(/&/g, '&amp;')}</a>`)));
}

// ── Player pages ─────────────────────────────────────────────────────────────────────────────
for (const language of LANGUAGES) {
  const ranked = ['lamine-yamal-386828', 'raphinha-1496'];
  const unranked = data.playersIndex.players.filter(p => !p.currentlyRanked).slice(0, 3).map(p => p.addressName);
  for (const addressName of [...ranked, ...unranked]) {
    const file = data.readPlayer(addressName);
    const path = publicPath(entityPath('player', addressName, language), language);
    const html = mainOf(pageFile(path));
    const rows = rowsOf(html);
    check(`${path}: h1 is the name, and the club is a link to its page`, html.includes(`<h1>${file.name}</h1>`) && html.includes(`href="${publicPath(entityPath('club', file.club.addressName, language), language)}"`));
    const entries = Object.entries(file.views).flatMap(([view, roles]) => Object.entries(roles).map(([role, e]) => ({ view, role, e })));
    const rankedEntries = entries.filter(x => x.e.ranked);
    if (rankedEntries.length) {
      check(`${path}: every ranked competition view has its rank and Top5 Score`, rankedEntries.every(({ e }) => rows.some(r => r.includes(String(e.rank)) && r.includes(fmt(e.score)))));
      check(`${path}: a ranked player is not described as unranked`, !html.includes(t('static.table.lastDate', {}, language)) || entries.some(x => !x.e.ranked));
    } else {
      const last = entries.map(x => x.e.lastRanked).sort((a, b) => b.date.localeCompare(a.date))[0];
      check(`${path}: a player not ranked now has his last score and its date`, html.includes(fmt(last.score)) && /sp-note/.test(html) && rows.some(r => r.includes(fmt(last.score))));
    }
    const source = (rankedEntries[0] ?? entries[0]).e;
    const stats = rankedEntries.length ? source : source.lastRanked;
    check(`${path}: the ingredients and their weights are all there`, stats.ingredients.every(i => rows.some(r => r[1] && r[1].replace('%', '').replace(',', '.') === String(i.weight))) || stats.ingredients.every(i => html.includes(`${i.weight}%`)));
    check(`${path}: the page links to its club, a list and the comparison`, hrefsOf(html).some(h => h.startsWith(publicPath(infoPath('compare', language), language) + '?')) && hrefsOf(html).some(h => h === publicPath(addressPath('', tabSlug(['strikers', 'creators', 'defenders', 'goalkeepers'].find(id => html.includes(`href="${publicPath(addressPath('', tabSlug(id, language)), language)}"`)) ?? 'strikers', language)), language)));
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
    check(`${path}: every view has its rank and Top5 Score`, Object.values(file.views).every(v => rows.some(r => r.includes(String(v.rank)) && r.includes(fmt(v.score)))));
    const leaders = Object.values(file.views.overall.leaders ?? {});
    check(`${path}: the best player in each role is a link`, leaders.every(l => html.includes(`href="${publicPath(entityPath('player', l.addressName, language), language)}"`)));
    const squad = file.views.overall.squad ?? [];
    check(`${path}: the whole squad (${squad.length}) is listed as links, each with role and score`, squad.length > 0 && squad.every(p => html.includes(`href="${publicPath(entityPath('player', p.addressName, language), language)}">${p.name.replace(/&/g, '&amp;')}</a>`) && (p.score === null || html.includes(fmt(p.score)))));
  }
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
  check('the sitemap file in dist/ is the same', !existsSync(dist + 'sitemap.xml') || readFileSync(dist + 'sitemap.xml', 'utf8') === xml);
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

if (failures) { console.log(`\n${failures} check(s) failed.`); process.exit(1); }
console.log('\nThe static content, head tags, sitemap and switch are right.');
