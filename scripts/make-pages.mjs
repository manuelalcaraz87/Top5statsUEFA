// Run after `pnpm build`: node scripts/make-pages.mjs
// GitHub Pages cannot rewrite addresses, so this writes a copy of the built index.html into a folder for every
// address in src/app/data/addresses.mjs, in English at the root and in Spanish under es/. Each copy has its own language,
// title, description, canonical link, links to both languages, social tags and structured data (src/app/data/seoFiles.mjs),
// and carries the page's real content as plain HTML inside the app's root element (src/app/data/staticPages.mjs), which the
// app replaces when it starts. It also writes robots.txt, sitemap.xml (only when indexing is on) and a real 404.html.
//
// THE SWITCH: the build setting ALLOW_INDEXING decides whether search engines are invited. Anything but "true" is off:
// every page says "noindex, nofollow" and robots.txt asks search engines not to crawl.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { t } from '../src/app/text/text.mjs';
import { deriveHowItWorks, HOW_IT_WORKS_FILE } from '../src/app/data/howItWorks.mjs';
import { MOVERS_FILE, deriveMovers } from '../src/app/data/movers.mjs';
import { COMPARE_INDEX_FILE, COMPARE_TOP_FILE, deriveCompareIndex, deriveCompareTop } from '../src/app/data/compare.mjs';
import { ENTITY_KINDS, SITE_URL, infoPath, publicPath } from '../src/app/data/addresses.mjs';
import { deriveSquadTotals, squadTotalsFile } from '../src/app/data/squad.mjs';
import { buildPages, esc, frame } from '../src/app/data/staticPages.mjs';
import { indexingFromSetting, pristineTemplate, renderPage, robotsTxt, sitemapFiles, sitemapPages } from '../src/app/data/seoFiles.mjs';
import { readSiteData } from './read-site-data.mjs';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const template = readFileSync(dist + 'index.html', 'utf8');
if (!/<title>[^<]*<\/title>/.test(template)) throw new Error('dist/index.html has no <title>');
if (!/<html lang="[^"]*"/.test(template)) throw new Error('dist/index.html has no <html lang>');

// THE SWITCH (see the top of this file and src/app/data/seoFiles.mjs).
const indexing = indexingFromSetting(process.env.ALLOW_INDEXING);
console.log(`Indexing is ${indexing ? 'ON: the pages that should be found are open to search engines' : 'OFF: every page says noindex and robots.txt asks search engines not to crawl'}`);

/** Writes the page served at `path` (a public path ending in a slash). */
function write(path, html) {
  mkdirSync(dist + path.slice(1), { recursive: true });
  writeFileSync(dist + path.slice(1) + 'index.html', html);
}

// Every player and club in the two indexes needs a safe address, a page file to be built from, and the scores file.
for (const { index, list } of ENTITY_KINDS) {
  const file = dist + 'data/' + index;
  if (!existsSync(file)) throw new Error(`dist/data/${index} is missing: run the "Fetch latest data" step before this one`);
  const entries = JSON.parse(readFileSync(file, 'utf8'))[list];
  if (!Array.isArray(entries) || entries.length === 0) throw new Error(`dist/data/${index} has no "${list}" list`);
  for (const { addressName } of entries) if (!/^[a-z0-9-]+$/.test(addressName)) throw new Error(`Unsafe address name in ${index}: ${addressName}`);
}
const data = readSiteData(dist + 'data/');

// One page per address and language: lists, information and directory pages, clubs, players.
const pages = buildPages(data);
const count = { list: 0, info: 0, club: 0, player: 0 };
// What a page will need is named in its head, so the browser asks for it at once: the heading font (every page), and on
// player, club and compare pages their own code and what it imports.
const assets = readdirSync(dist + 'assets');
const asset = pattern => {
  const name = assets.find(a => pattern.test(a));
  if (!name) throw new Error(`dist/assets has no file matching ${pattern}`);
  return name;
};
const base = template.match(/src="([^"]*\/assets\/)index-[^"]+\.js"/)[1];
const fontLink = `<link rel="preload" as="font" type="font/woff2" crossorigin href="${base}${asset(/^barlow-condensed-latin-700-normal-.*\.woff2$/)}" data-page-preload />`;
/** The chunk and every chunk it imports, without the app's own entry file (the page has that already). */
function chunksOf(name, found = new Set()) {
  if (found.has(name) || /^index-/.test(name)) return found;
  found.add(name);
  for (const [, next] of readFileSync(dist + 'assets/' + name, 'utf8').matchAll(/(?:from|import)"\.\/([^"]+\.js)"/g)) chunksOf(next, found);
  return found;
}
const codeLinks = Object.fromEntries(Object.entries({ player: 'PlayerPage', club: 'ClubPage', compare: 'ComparePage' })
  .map(([kind, chunk]) => [kind, [...chunksOf(asset(new RegExp(`^${chunk}-.*\\.js$`)))].map(name => `<link rel="modulepreload" crossorigin href="${base}${name}" data-page-preload />`)]));
const comparePaths = [publicPath(infoPath('compare', 'en'), 'en'), publicPath(infoPath('compare', 'es'), 'es')];
for (const page of pages) {
  const kind = comparePaths.includes(page.path) ? 'compare' : page.kind;
  write(page.path, renderPage(template, page, { indexing, preload: [fontLink, ...(codeLinks[kind] ?? [])] }));
  count[page.kind]++;
}

// The weights of the "How it works" page, read from the fetched scores file. The page loads this small file and
// never scores.json. Without scores.json no file is written and the page shows its text without the bars.
const scoresFile = dist + 'data/scores.json';
if (existsSync(scoresFile)) {
  const derived = deriveHowItWorks(data.scores);
  mkdirSync(dist + 'data-derived', { recursive: true });
  writeFileSync(dist + HOW_IT_WORKS_FILE, JSON.stringify(derived));
  console.log(`Wrote ${HOW_IT_WORKS_FILE} (${Object.keys(derived.categories).length} categories)`);
  const top = deriveCompareTop(data.scores);
  writeFileSync(dist + COMPARE_TOP_FILE, JSON.stringify(top));
  console.log(`Wrote ${COMPARE_TOP_FILE} (${Object.keys(top.top).length} categories)`);
}
// The compare page's search index, from the player and club page files. Without them the page still works, the way it did before they existed.
{
  const present = (read, entry) => read(entry.addressName) !== null;
  const index = deriveCompareIndex({
    players: data.playersIndex.players.filter(p => present(data.readPlayer, p)).map(p => ({ currentlyRanked: p.currentlyRanked, file: data.readPlayer(p.addressName) })),
    clubs: data.clubsIndex.clubs.filter(c => present(data.readClub, c)).map(c => data.readClub(c.addressName)),
  });
  writeFileSync(dist + COMPARE_INDEX_FILE, JSON.stringify(index));
  console.log(`Wrote ${COMPARE_INDEX_FILE} (${index.p.length} players, ${index.c.length} clubs)`);
}

// The movers block of each competition's page (data/movers.mjs): worked out here, from the page files' score histories
// and match logs, so the app loads one small file instead of hundreds.
{
  const movers = deriveMovers(data);
  mkdirSync(dist + 'data-derived', { recursive: true });
  writeFileSync(dist + MOVERS_FILE, JSON.stringify(movers));
  console.log(`Wrote ${MOVERS_FILE} (${Object.values(movers.views).reduce((n, v) => n + Object.keys(v.categories).length, 0)} blocks)`);
}

// The season totals on each club's squad list, gathered from the players' own page files: the club page loads this one
// small file instead of one file per player.
{
  let written = 0;
  mkdirSync(dist + 'data-derived/squad-totals', { recursive: true });
  for (const { addressName } of data.clubsIndex.clubs) {
    const club = data.readClub(addressName);
    if (!club) continue;
    writeFileSync(dist + squadTotalsFile(addressName), JSON.stringify(deriveSquadTotals(club, data.readPlayer)));
    written++;
  }
  console.log(`Wrote data-derived/squad-totals/ (${written} clubs)`);
}

// The sitemap is written only when indexing is on; with the switch off there is no sitemap.xml at all (and an old one left in
// dist/ by an earlier run is removed). robots.txt is always written.
for (const name of readdirSync(dist)) if (/^sitemap(-\d+)?\.xml$/.test(name)) rmSync(dist + name);
writeFileSync(dist + 'robots.txt', robotsTxt(indexing));
if (indexing) {
  const sitemaps = sitemapFiles(pages);
  for (const { name, content } of sitemaps) writeFileSync(dist + name, content);
  console.log(`Wrote ${sitemaps.map(f => f.name).join(', ')} (${sitemapPages(pages).length} addresses) and robots.txt`);
} else {
  console.log('Wrote robots.txt; no sitemap.xml, because indexing is off');
}

// GitHub Pages serves this one file for every missing address. It is the app itself, so a visitor gets the same top menu
// (logo, search, language switch, links) as on every page, with "not found" under it. The plain page inside it is English;
// on a Spanish address a small script swaps in the Spanish one, kept as the script's own text (so there is only ever one h1).
const notFoundPage = language => frame(language, {
  path: '',
  twin: publicPath('/', language === 'en' ? 'es' : 'en'),
  main: `<h1>${esc(t('notFound.heading', {}, language))}</h1>
<p>${esc(t('notFound.body', {}, language))}</p>
<p><a href="${SITE_URL}${publicPath('/', language)}">${esc(t('notFound.homeLink', {}, language))}</a></p>`,
});
const asScript = value => JSON.stringify(value).replace(/</g, '\\u003c');
const spanishSwap = `<script>
if (/^\\/es(\\/|$)/.test(location.pathname)) {
  document.documentElement.lang = 'es';
  document.title = ${asScript(t('notFound.title', {}, 'es'))};
  document.getElementById('root').innerHTML = ${asScript(notFoundPage('es'))};
}
</script>`;
const notFoundHtml = pristineTemplate(template)
  .replace(/\s*<link rel="(?:canonical|alternate)"[^>]*>/g, '').replace(/\s*<meta name="(?:robots|description)"[^>]*>/g, '')
  .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(t('notFound.title', {}, 'en'))}</title>
    <meta name="robots" content="noindex, nofollow" />
    <script>document.documentElement.classList.add('js')</script>`)
  .replace('<div id="root"></div>', () => `<div id="root">${notFoundPage('en')}</div>
${spanishSwap}`);
writeFileSync(dist + '404.html', notFoundHtml);
console.log(`Wrote ${count.list} list pages, ${count.info} information and directory pages, ${count.club} club pages, ${count.player} player pages, and 404.html`);
