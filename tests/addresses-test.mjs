// Fails if any address in the list has no generated page. Run after the build
// and scripts/make-pages.mjs:   node tests/addresses-test.mjs
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { allAddresses, parseAddress, pageInfo, entityPageInfo, entityPath, ENTITY_KINDS } from '../src/app/data/addresses.mjs';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
let failures = 0;
function check(label, ok) {
  console.log(`${ok ? 'pass' : 'FAIL'}  ${label}`);
  if (!ok) failures++;
}
const addresses = allAddresses();
check('the list has 42 addresses', addresses.length === 42 && new Set(addresses).size === 42);
check('every address ends in a slash', addresses.every(a => a.startsWith('/') && a.endsWith('/')));
for (const a of addresses) {
  const file = dist + (a === '/' ? '' : a.slice(1)) + 'index.html';
  const html = existsSync(file) ? readFileSync(file, 'utf8') : '';
  const { league, tab } = parseAddress(a);
  const { title, canonical } = pageInfo(league, tab);
  check(`${a} has a generated page with its own title and canonical`,
    html.includes(`<link rel="canonical" href="${canonical}"`) && html.includes('<title>') &&
    html.includes(title.replace(/&/g, '&amp;')) && html.includes('noindex'));
}
// Every player and club in the two indexes has its own generated page.
for (const { kind, index, list } of ENTITY_KINDS) {
  const file = dist + 'data/' + index;
  const entries = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8'))[list] : null;
  check(`dist/data/${index} is present and lists pages`, Array.isArray(entries) && entries.length > 0);
  let missing = 0;
  const examples = [];
  for (const { addressName, name } of entries ?? []) {
    const page = dist + entityPath(kind, addressName).slice(1) + 'index.html';
    const html = existsSync(page) ? readFileSync(page, 'utf8') : '';
    const { title, canonical } = entityPageInfo(kind, addressName, name);
    const ok = html.includes(`<link rel="canonical" href="${canonical}"`) && html.includes(`<title>${title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')}</title>`) && html.includes('noindex');
    if (!ok) { missing++; if (examples.length < 3) examples.push(entityPath(kind, addressName)); }
  }
  check(`every ${kind} in ${index} has a generated page with its own title and canonical${missing ? ` (${missing} do not, e.g. ${examples.join(', ')})` : ` (${entries?.length ?? 0})`}`, missing === 0);
}
const nf = existsSync(dist + '404.html') ? readFileSync(dist + '404.html', 'utf8') : '';
check('404.html exists, says not found, links home', /not found/i.test(nf) && nf.includes('href="https://top5stats.com/"'));
if (failures) { console.log(`\n${failures} check(s) failed. Run pnpm build and node scripts/make-pages.mjs first.`); process.exit(1); }
console.log('\nAll address pages are present.');
