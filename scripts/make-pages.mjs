// Run after `pnpm build`: node scripts/make-pages.mjs
// GitHub Pages cannot rewrite addresses, so this writes a copy of the built
// index.html into a folder for every address in src/app/data/addresses.mjs
// (with that address's own title and canonical link), plus a real 404.html.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { t } from '../src/app/text/text.mjs';
import { allAddresses, parseAddress, pageInfo, entityPageInfo, entityPath, ENTITY_KINDS, SITE_URL } from '../src/app/data/addresses.mjs';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const template = readFileSync(dist + 'index.html', 'utf8');
if (!/<title>[^<]*<\/title>/.test(template)) throw new Error('dist/index.html has no <title>');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

function withHead(html, title, canonical) {
  let out = html.replace(/<title>[^<]*<\/title>/, () => `<title>${esc(title)}</title>`);
  out = out.replace(/(<meta name="description" content=")[^"]*/, (_, start) => start + esc(t('pages.description')));
  out = out.replace(/\s*<link rel="canonical"[^>]*>/, '');
  return out.replace('</title>', () => `</title>\n    <link rel="canonical" href="${canonical}" />`);
}

let count = 0;
for (const path of allAddresses()) {
  const { league, tab } = parseAddress(path);
  const { title, canonical } = pageInfo(league, tab);
  const html = withHead(template, title, canonical);
  if (path === '/') writeFileSync(dist + 'index.html', html);
  else {
    mkdirSync(dist + path.slice(1), { recursive: true });
    writeFileSync(dist + path.slice(1) + 'index.html', html);
  }
  count++;
}

// A page for every player and club in the two indexes the data step put in dist/data.
let entityCount = 0;
for (const { kind, index, list } of ENTITY_KINDS) {
  const file = dist + 'data/' + index;
  if (!existsSync(file)) throw new Error(`dist/data/${index} is missing: run the "Fetch latest data" step before this one`);
  const entries = JSON.parse(readFileSync(file, 'utf8'))[list];
  if (!Array.isArray(entries) || entries.length === 0) throw new Error(`dist/data/${index} has no "${list}" list`);
  for (const { addressName, name } of entries) {
    if (!/^[a-z0-9-]+$/.test(addressName)) throw new Error(`Unsafe address name in ${index}: ${addressName}`);
    const { title, canonical } = entityPageInfo(kind, addressName, name);
    const path = entityPath(kind, addressName);
    mkdirSync(dist + path.slice(1), { recursive: true });
    writeFileSync(dist + path.slice(1) + 'index.html', withHead(template, title, canonical));
    entityCount++;
  }
}

writeFileSync(dist + '404.html', `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(t('notFound.title'))}</title>
<meta name="robots" content="noindex, nofollow" />
<link rel="icon" type="image/svg+xml" href="/favicon.svg" />
<style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0d0d0d;color:#fff;font-family:Inter,system-ui,sans-serif;text-align:center}
a{color:#fff}
</style>
</head>
<body>
<main>
<h1>${esc(t('notFound.heading'))}</h1>
<p>${esc(t('notFound.body'))}</p>
<p><a href="${SITE_URL}/">${esc(t('notFound.homeLink'))}</a></p>
</main>
</body>
</html>
`);
console.log(`Wrote ${count} address pages, ${entityCount} player and club pages, and 404.html`);
