// Run after `pnpm build`: node scripts/make-pages.mjs
// GitHub Pages cannot rewrite addresses, so this writes a copy of the built
// index.html into a folder for every address in src/app/data/addresses.mjs, in
// English at the root and in Spanish under es/ (each with its own language,
// title, description, canonical link and links to both languages), plus a real
// 404.html.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { t } from '../src/app/text/text.mjs';
import { deriveHowItWorks, HOW_IT_WORKS_FILE } from '../src/app/data/howItWorks.mjs';
import { COMPARE_INDEX_FILE, COMPARE_TOP_FILE, deriveCompareIndex, deriveCompareTop } from '../src/app/data/compare.mjs';
import { allAddresses, infoAddresses, infoPageInfo, parseAddress, pageInfo, entityPageInfo, entityPath, publicPath, ENTITY_KINDS, INFO_PAGES, LANGUAGES, SITE_URL } from '../src/app/data/addresses.mjs';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const template = readFileSync(dist + 'index.html', 'utf8');
if (!/<title>[^<]*<\/title>/.test(template)) throw new Error('dist/index.html has no <title>');
if (!/<html lang="[^"]*"/.test(template)) throw new Error('dist/index.html has no <html lang>');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

function withHead(html, language, { title, description, canonical, alternates }) {
  let out = html.replace(/<html lang="[^"]*"/, () => `<html lang="${language}"`);
  out = out.replace(/<title>[^<]*<\/title>/, () => `<title>${esc(title)}</title>`);
  out = out.replace(/(<meta name="description" content=")[^"]*/, (_, start) => start + esc(description));
  out = out.replace(/\s*<link rel="(?:canonical|alternate)"[^>]*>/g, '');
  const links = [
    `<link rel="canonical" href="${canonical}" />`,
    ...alternates.map(a => `<link rel="alternate" hreflang="${a.hreflang}" href="${a.href}" />`),
  ];
  return out.replace('</title>', () => `</title>\n    ${links.join('\n    ')}`);
}

/** Writes the page served at `path` (a public path ending in a slash). */
function write(path, html) {
  mkdirSync(dist + path.slice(1), { recursive: true });
  writeFileSync(dist + path.slice(1) + 'index.html', html);
}

let count = 0;
for (const language of LANGUAGES) {
  for (const path of allAddresses(language)) {
    const { league, tab } = parseAddress(path, language);
    write(publicPath(path, language), withHead(template, language, pageInfo(league, tab, language)));
    count++;
  }
}

// The information pages ("How it works"), one per language.
let infoCount = 0;
for (const language of LANGUAGES) {
  for (const path of infoAddresses(language)) {
    const id = INFO_PAGES.find(p => p.slugs[language] === path.replaceAll('/', '')).id;
    write(publicPath(path, language), withHead(template, language, infoPageInfo(id, language)));
    infoCount++;
  }
}

// The weights of the "How it works" page, read from the fetched scores file. The page loads this small file and
// never scores.json. Without scores.json no file is written and the page shows its text without the bars.
const scoresFile = dist + 'data/scores.json';
if (existsSync(scoresFile)) {
  const derived = deriveHowItWorks(JSON.parse(readFileSync(scoresFile, 'utf8')));
  mkdirSync(dist + 'data-derived', { recursive: true });
  writeFileSync(dist + HOW_IT_WORKS_FILE, JSON.stringify(derived));
  console.log(`Wrote ${HOW_IT_WORKS_FILE} (${Object.keys(derived.categories).length} categories)`);
} else console.warn('dist/data/scores.json is missing: the How it works page will show no bars');

// A page for every player and club in the two indexes the data step put in dist/data.
let entityCount = 0;
for (const { kind, index, list } of ENTITY_KINDS) {
  const file = dist + 'data/' + index;
  if (!existsSync(file)) throw new Error(`dist/data/${index} is missing: run the "Fetch latest data" step before this one`);
  const entries = JSON.parse(readFileSync(file, 'utf8'))[list];
  if (!Array.isArray(entries) || entries.length === 0) throw new Error(`dist/data/${index} has no "${list}" list`);
  for (const { addressName, name } of entries) {
    if (!/^[a-z0-9-]+$/.test(addressName)) throw new Error(`Unsafe address name in ${index}: ${addressName}`);
    for (const language of LANGUAGES) {
      write(publicPath(entityPath(kind, addressName, language), language), withHead(template, language, entityPageInfo(kind, addressName, name, language)));
      entityCount++;
    }
  }
}

// The compare page's two small files, from the fetched data. The page loads these instead of scores.json (never read in the browser)
// and instead of reading player files to search. Without them the page still works, the way it did before they existed.
if (existsSync(scoresFile)) {
  const top = deriveCompareTop(JSON.parse(readFileSync(scoresFile, 'utf8')));
  writeFileSync(dist + COMPARE_TOP_FILE, JSON.stringify(top));
  console.log(`Wrote ${COMPARE_TOP_FILE} (${Object.keys(top.top).length} categories)`);
}
{
  const read = (folder, addressName) => JSON.parse(readFileSync(`${dist}data/${folder}/${addressName}.json`, 'utf8'));
  const playersIndex = JSON.parse(readFileSync(dist + 'data/players-index.json', 'utf8')).players;
  const clubsIndex = JSON.parse(readFileSync(dist + 'data/clubs-index.json', 'utf8')).clubs;
  const present = (folder, addressName) => existsSync(`${dist}data/${folder}/${addressName}.json`);
  const index = deriveCompareIndex({
    players: playersIndex.filter(p => present('players', p.addressName)).map(p => ({ currentlyRanked: p.currentlyRanked, file: read('players', p.addressName) })),
    clubs: clubsIndex.filter(c => present('clubs', c.addressName)).map(c => read('clubs', c.addressName)),
  });
  writeFileSync(dist + COMPARE_INDEX_FILE, JSON.stringify(index));
  console.log(`Wrote ${COMPARE_INDEX_FILE} (${index.p.length} players, ${index.c.length} clubs)`);
}

// GitHub Pages serves this one file for every missing address, so it holds both
// languages and picks by the address.
const notFound = language => {
  const text = key => esc(t(key, {}, language));
  return `<main lang="${language}"${language === 'en' ? '' : ' hidden'}>
<h1>${text('notFound.heading')}</h1>
<p>${text('notFound.body')}</p>
<p><a href="${SITE_URL}${publicPath('/', language)}">${text('notFound.homeLink')}</a></p>
</main>`;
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
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0d0d0d;color:#fff;font-family:Inter,system-ui,sans-serif;text-align:center}
a{color:#fff}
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
  document.querySelector('main[lang="en"]').hidden = true;
  document.querySelector('main[lang="es"]').hidden = false;
}
</script>
</body>
</html>
`);
console.log(`Wrote ${count} address pages, ${infoCount} information pages, ${entityCount} player and club pages, and 404.html`);
