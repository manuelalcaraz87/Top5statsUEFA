// Fails if any address in the list has no generated page, in either language.
// Run after the build and scripts/make-pages.mjs:   node tests/addresses-test.mjs
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fitTitle, allAddresses, INFO_PAGES, infoAddresses, infoPageInfo, infoPath, parseInfoAddress, parseAddress, parseEntityAddress, pageInfo, entityPageInfo, entityPath, publicPath, twinPath, ENTITY_KINDS, LANGUAGES, SITE_URL } from '../src/app/data/addresses.mjs';
import { defaultRole, rolesOf } from '../src/app/data/playerPage.mjs';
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
  /<meta name="robots" content="(noindex, nofollow|index, follow|noindex, follow)"/.test(html);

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
check('the information pages are in the list, with a Spanish twin', infoAddresses('en').join() === '/how-it-works/,/compare/,/players/,/all-clubs/' && infoAddresses('es').join() === '/como-funciona/,/comparar/,/jugadores/,/todos-los-clubes/' &&
  twinPath('/how-it-works/', 'en', 'es') === '/es/como-funciona/' && twinPath('/como-funciona/', 'es', 'en') === '/how-it-works/' &&
  parseInfoAddress('/como-funciona/', 'es')?.id === 'howItWorks' && parseInfoAddress('/how-it-works/', 'es') === null && parseAddress('/how-it-works/', 'en') === null);
check('the compare page: /compare/ and /es/comparar/ are twins, in the list, and a selection in the address is not part of the path', infoAddresses('en').includes('/compare/') && infoAddresses('es').includes('/comparar/') &&
  twinPath('/compare/', 'en', 'es') === '/es/comparar/' && twinPath('/comparar/', 'es', 'en') === '/compare/' &&
  parseInfoAddress('/compare/', 'en')?.id === 'compare' && parseInfoAddress('/comparar/', 'es')?.id === 'compare' &&
  parseInfoAddress('/compare/', 'es') === null && parseInfoAddress('/comparar/', 'en') === null &&
  parseInfoAddress('/compare/?t=strikers', 'en') === null && parseAddress('/compare/', 'en') === null && parseEntityAddress('/compare/', 'en') === null);
check('the compare page has its own title and description in both languages, and its canonical never has parameters', LANGUAGES.every(language => {
  const info = infoPageInfo('compare', language);
  return info.title === fitTitle(t('pages.title.compare', {}, language), language) && info.description === t('pages.descriptionCompare', {}, language) &&
    info.title !== t('pages.homeTitle', {}, language) && !info.canonical.includes('?') &&
    info.canonical === SITE_URL + publicPath(infoPath('compare', language), language) && info.alternates.length === 3;
}));
const INDEXING = String(process.env.ALLOW_INDEXING ?? '').trim().toLowerCase() === 'true';
check(`the compare page follows the indexing switch (${INDEXING ? 'on' : 'off: noindex'})`, ['/compare/', '/es/comparar/'].every(path => read(path).includes(`<meta name="robots" content="${INDEXING ? 'index, follow' : 'noindex, nofollow'}" />`)));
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
      let details = {};
      if (kind === 'player') {
        const file = JSON.parse(readFileSync(`${dist}data/players/${addressName}.json`, 'utf8'));
        details = { club: file.club.name, role: defaultRole(file.position, rolesOf(file)) };
      }
      if (!headOk(read(path), language, entityPageInfo(kind, addressName, name, language, details))) {
        missing++;
        if (examples.length < 3) examples.push(path);
      }
    }
    check(`every ${kind} in ${index} has a generated ${language} page${missing ? ` (${missing} do not, e.g. ${examples.join(', ')})` : ` (${entries?.length ?? 0})`}`, missing === 0);
  }
}
const nf = existsSync(dist + '404.html') ? readFileSync(dist + '404.html', 'utf8') : '';
check('404.html exists, says not found, links home', /not found/i.test(nf) && nf.includes(`href="${SITE_URL}/"`));
check('404.html also speaks Spanish', nf.includes(esc(t('notFound.heading', {}, 'es'))) && nf.includes(`${SITE_URL}/es/`));
check('404.html has one heading and the full menu', (nf.match(/<h1[\s>]/g) ?? []).length === 1 && nf.includes('class="sp-nav"'));
if (failures) { console.log(`\n${failures} check(s) failed. Run pnpm build and node scripts/make-pages.mjs first.`); process.exit(1); }
console.log('\nAll address pages are present.');
