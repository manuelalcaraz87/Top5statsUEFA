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
import { COMPARE_INDEX_FILE, COMPARE_TOP_FILE, deriveCompareIndex, deriveCompareTop } from '../src/app/data/compare.mjs';
import { ENTITY_KINDS, LEAGUE_ADDRESSES, SITE_URL, addressPath, infoPath, publicPath } from '../src/app/data/addresses.mjs';
import { buildPages, esc } from '../src/app/data/staticPages.mjs';
import { indexingFromSetting, renderPage, robotsTxt, sitemapFiles, sitemapPages } from '../src/app/data/seoFiles.mjs';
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
for (const page of pages) {
  write(page.path, renderPage(template, page, { indexing }));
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

// GitHub Pages serves this one file for every missing address, so it holds both
// languages and picks by the address.
const notFound = language => {
  const text = key => esc(t(key, {}, language));
  // The same menu as every other page: All Europe, the six competitions, Compare.
  const items = [['/', 'header.allEurope'], ...LEAGUE_ADDRESSES.map(l => [addressPath(l.slug), `leagues.${l.code}.name`]), [infoPath('compare', language), 'compare.nav']];
  return `<div lang="${language}"${language === 'en' ? '' : ' hidden'}>
<nav aria-label="${text('header.menu')}">${items.map(([path, key]) => `<a href="${SITE_URL}${publicPath(path, language)}">${text(key)}</a>`).join('')}</nav>
<main>
<h1>${text('notFound.heading')}</h1>
<p>${text('notFound.body')}</p>
<p><a href="${SITE_URL}${publicPath('/', language)}">${text('notFound.homeLink')}</a></p>
</main>
</div>`;
};
writeFileSync(dist + '404.html', `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(t('notFound.title', {}, 'en'))}</title>
<meta name="robots" content="noindex, nofollow" />
<link rel="icon" type="image/svg+xml" href="/favicon.svg" />
<style>
body{margin:0;min-height:100vh;background:#0d0d0d;color:#fff;font-family:Inter,system-ui,sans-serif;text-align:center}
nav{display:flex;flex-wrap:wrap;justify-content:center;column-gap:clamp(8px,2.3vw,28px);padding:0 8px;border-bottom:1px solid #2a2a2a;font-size:clamp(12px,3.6vw,15px);font-weight:500}
nav a{display:inline-flex;align-items:center;justify-content:center;min-height:48px;min-width:44px;color:#f1f5f9;text-decoration:none;white-space:nowrap}
main{box-sizing:border-box;max-width:40rem;margin:48px auto;width:calc(100% - 32px);padding:32px;background:linear-gradient(180deg,#20242b,#15171b);border:1px solid #2a2e35;border-radius:26px}
h1{font-family:'Arial Narrow',sans-serif;text-transform:uppercase;line-height:1;font-size:clamp(34px,8vw,48px);margin:0 0 12px}
p{color:#c3cedb}
main a{display:inline-flex;align-items:center;min-height:44px;padding:0 18px;border:1px solid #3a414b;border-radius:13px;background:#262b33;color:#f1f5f9;font-weight:600;text-decoration:none}
a:focus-visible{outline:2px solid #f1f5f9;outline-offset:3px}
[hidden]{display:none}
</style>
</head>
<body>
${notFound('en')}
${notFound('es')}
<script>
if (/^\\/es(\\/|$)/.test(location.pathname)) {
  document.documentElement.lang = 'es';
  document.title = ${JSON.stringify(t('notFound.title', {}, 'es')).replace(/</g, '\\u003c')};
  document.querySelector('div[lang="en"]').hidden = true;
  document.querySelector('div[lang="es"]').hidden = false;
}
</script>
</body>
</html>
`);
console.log(`Wrote ${count.list} list pages, ${count.info} information and directory pages, ${count.club} club pages, ${count.player} player pages, and 404.html`);
