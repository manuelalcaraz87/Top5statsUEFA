// Fails if any address in the list has no generated page, in either language.
// Run after the build and scripts/make-pages.mjs:   node tests/addresses-test.mjs
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { allAddresses, INFO_PAGES, infoAddresses, infoPageInfo, parseInfoAddress, parseAddress, parseEntityAddress, pageInfo, entityPageInfo, entityPath, publicPath, twinPath, ENTITY_KINDS, LANGUAGES, SITE_URL } from '../src/app/data/addresses.mjs';
import { languageOfPath, t } from '../src/app/text/text.mjs';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
let failures = 0;
function check(label, ok) {
  console.log(`${ok ? 'pass' : 'FAIL'}  ${label}`);
  if (!ok) failures++;
}
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const pageFile = path => dist + path.slice(1) + 'index.html';
const read = path => (existsSync(pageFile(path)) ? readFileSync(pageFile(path), 'utf8') : '');

// What a generated page's head must say.
const headOk = (html, language, { title, description, canonical, alternates }) =>
  html.includes(`<html lang="${language}"`) &&
  html.includes(`<title>${esc(title)}</title>`) &&
  html.includes(`<meta name="description" content="${esc(description)}"`) &&
  html.includes(`<link rel="canonical" href="${canonical}"`) && !canonical.includes('?') &&
  alternates.every(a => html.includes(`<link rel="alternate" hreflang="${a.hreflang}" href="${a.href}"`)) &&
  (html.match(/rel="alternate"/g) ?? []).length === 3 &&
  html.includes('noindex');

const english = allAddresses('en');
const spanish = allAddresses('es');
check('the list has 42 addresses in each language', [english, spanish].every(list => list.length === 42 && new Set(list).size === 42));
check('every address ends in a slash', [...english, ...spanish].every(a => a.startsWith('/') && a.endsWith('/')));
check('every English address has a Spanish twin, and back', english.every((a, i) =>
  twinPath(a, 'en', 'es') === publicPath(spanish[i], 'es') && twinPath(spanish[i], 'es', 'en') === a));
check('the Spanish tab words', twinPath('/la-liga/strikers/', 'en', 'es') === '/es/la-liga/delanteros/' &&
  twinPath('/champions-league/clubs/', 'en', 'es') === '/es/champions-league/clubes/' &&
  ['/creators/', '/defenders/', '/goalkeepers/'].map(a => twinPath(a, 'en', 'es')).join() === '/es/creadores/,/es/defensas/,/es/porteros/');
check('player and club twins', twinPath('/players/x-1/', 'en', 'es') === '/es/jugadores/x-1/' && twinPath('/clubs/barcelona/', 'en', 'es') === '/es/clubes/barcelona/' &&
  twinPath('/jugadores/x-1/', 'es', 'en') === '/players/x-1/' && parseEntityAddress('/clubes/barcelona/', 'es')?.kind === 'club' && parseEntityAddress('/players/x-1/', 'es') === null);
check('the language comes from the address', languageOfPath('/es/') === 'es' && languageOfPath('/es') === 'es' && languageOfPath('/') === 'en' && languageOfPath('/estadio/') === 'en');

for (const language of LANGUAGES) {
  for (const a of allAddresses(language)) {
    const { league, tab } = parseAddress(a, language);
    const info = pageInfo(league, tab, language);
    const path = publicPath(a, language);
    check(`${path} has a generated page with its own language, title, description and links`,
      info.canonical === SITE_URL + path && headOk(read(path), language, info));
  }
}
// The information pages: one address per language, each with its own head, and the two are twins.
check('the information pages are in the list, with a Spanish twin', infoAddresses('en').join() === '/how-it-works/' && infoAddresses('es').join() === '/como-funciona/' &&
  twinPath('/how-it-works/', 'en', 'es') === '/es/como-funciona/' && twinPath('/como-funciona/', 'es', 'en') === '/how-it-works/' &&
  parseInfoAddress('/como-funciona/', 'es')?.id === 'howItWorks' && parseInfoAddress('/how-it-works/', 'es') === null && parseAddress('/how-it-works/', 'en') === null);
for (const language of LANGUAGES) {
  for (const { id } of INFO_PAGES) {
    const info = infoPageInfo(id, language);
    const path = publicPath(infoAddresses(language)[INFO_PAGES.findIndex(p => p.id === id)], language);
    check(`${path} has a generated page with its own language, title, description and links`,
      info.canonical === SITE_URL + path && headOk(read(path), language, info) && info.title !== pageInfoHome(language));
  }
}
function pageInfoHome(language) { return t('pages.homeTitle', {}, language); }
// Every player and club in the two indexes has its own generated page in both languages.
for (const { kind, index, list } of ENTITY_KINDS) {
  const file = dist + 'data/' + index;
  const entries = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8'))[list] : null;
  check(`dist/data/${index} is present and lists pages`, Array.isArray(entries) && entries.length > 0);
  for (const language of LANGUAGES) {
    let missing = 0;
    const examples = [];
    for (const { addressName, name } of entries ?? []) {
      const path = publicPath(entityPath(kind, addressName, language), language);
      if (!headOk(read(path), language, entityPageInfo(kind, addressName, name, language))) {
        missing++;
        if (examples.length < 3) examples.push(path);
      }
    }
    check(`every ${kind} in ${index} has a generated ${language} page${missing ? ` (${missing} do not, e.g. ${examples.join(', ')})` : ` (${entries?.length ?? 0})`}`, missing === 0);
  }
}
const nf = existsSync(dist + '404.html') ? readFileSync(dist + '404.html', 'utf8') : '';
check('404.html exists, says not found, links home', /not found/i.test(nf) && nf.includes(`href="${SITE_URL}/"`));
check('404.html also speaks Spanish', nf.includes(esc(t('notFound.heading', {}, 'es'))) && nf.includes(`href="${SITE_URL}/es/"`));
if (failures) { console.log(`\n${failures} check(s) failed. Run pnpm build and node scripts/make-pages.mjs first.`); process.exit(1); }
console.log('\nAll address pages are present.');
