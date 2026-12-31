// The head tags, the structured data, the sitemap and robots.txt of the built site, and the one switch that decides
// whether search engines are invited. Plain JavaScript so scripts/make-pages.mjs and the tests share it.
//
// THE SWITCH: scripts/make-pages.mjs reads the build setting ALLOW_INDEXING (a GitHub repository variable; anything but
// the word "true" means off). Off: every page says "noindex, nofollow" and robots.txt asks search engines not to crawl.
// On: the pages that should be found say "index, follow"; a player who is not ranked now says "noindex, follow" and is not
// in the sitemap; robots.txt allows crawling and points at the sitemap.

import { LANGUAGES, SITE_URL } from './addresses.mjs';
import { LOCALES, SITE_NAME, esc, frame } from './staticPages.mjs';

/** True only for the word "true" (any capitals): the build setting is a text, and anything else means off. */
export function indexingFromSetting(value) {
  return String(value ?? '').trim().toLowerCase() === 'true';
}

/** The robots meta of a page. Off: always "noindex, nofollow". On: "index, follow", or "noindex, follow" for a page that should not be found. */
export function robotsContent(page, indexing) {
  if (!indexing) return 'noindex, nofollow';
  return page.indexable ? 'index, follow' : 'noindex, follow';
}

const jsonLd = object => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...object }).replace(/</g, '\\u003c')}</script>`;

/** The structured data of a page: a breadcrumb trail on list, player and club pages, and the page's own entity. Names and addresses only. */
export function structuredData(page) {
  const out = [];
  if (page.crumbs.length) {
    out.push(jsonLd({ '@type': 'BreadcrumbList', itemListElement: page.crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: SITE_URL + c.path })) }));
  }
  const e = page.entity;
  if (e?.type === 'WebSite') out.push(jsonLd({ '@type': 'WebSite', name: e.name, url: e.url, inLanguage: page.language }));
  if (e?.type === 'SportsTeam') out.push(jsonLd({ '@type': 'SportsTeam', name: e.name, url: e.url }));
  if (e?.type === 'Person') out.push(jsonLd({ '@type': 'Person', name: e.name, url: e.url, memberOf: { '@type': 'SportsTeam', name: e.team.name, url: e.team.url } }));
  return out;
}

/** Everything the head gets from a page, as lines of HTML, in order. */
export function headTags(page, indexing) {
  const other = LANGUAGES.find(l => l !== page.language);
  return [
    `<link rel="canonical" href="${esc(page.canonical)}" />`,
    ...page.alternates.map(a => `<link rel="alternate" hreflang="${a.hreflang}" href="${esc(a.href)}" />`),
    `<meta name="robots" content="${robotsContent(page, indexing)}" />`,
    `<meta property="og:title" content="${esc(page.title)}" />`,
    `<meta property="og:description" content="${esc(page.description)}" />`,
    `<meta property="og:url" content="${esc(page.canonical)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:locale" content="${LOCALES[page.language]}" />`,
    `<meta property="og:locale:alternate" content="${LOCALES[other]}" />`,
    `<meta name="twitter:card" content="summary" />`,
    `<!-- SHARE IMAGE (a later task): the og:image and twitter:image tags go here. None yet. -->`,
    ...structuredData(page),
  ];
}

/**
 * The built index.html as the build tool wrote it. make-pages overwrites dist/index.html with the home page, so running it twice
 * would otherwise start from a finished page: everything this file adds is taken out again first.
 */
export function pristineTemplate(html) {
  return html
    .replace(/\s*<script>document\.documentElement\.classList\.add\('js'\)<\/script>/, '')
    .replace(/\s*<link [^>]*data-page-preload[^>]*>/g, '')
    .replace(/\s*<meta property="og:[^>]*>/g, '').replace(/\s*<meta name="twitter:[^>]*>/g, '')
    .replace(/\s*<!-- SHARE IMAGE[^>]*-->/, '').replace(/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')
    .replace(/<div id="root"><div class="sp" data-static-page>[\s\S]*?<\/footer>\n<\/div><\/div>/, '<div id="root"></div>');
}

/** Puts a page's language, title, description, head tags and static content into the built index.html. */
export function renderPage(rawTemplate, page, { indexing, preload = [] }) {
  const template = pristineTemplate(rawTemplate);
  if (!template.includes('<div id="root"></div>')) throw new Error('dist/index.html has no empty <div id="root"></div>');
  let out = template.replace(/<html lang="[^"]*"/, () => `<html lang="${page.language}"`);
  out = out.replace(/<title>[^<]*<\/title>/, () => `<title>${esc(page.title)}</title>`);
  out = out.replace(/(<meta name="description" content=")[^"]*/, (_, start) => start + esc(page.description));
  out = out.replace(/\s*<link rel="(?:canonical|alternate)"[^>]*>/g, '').replace(/\s*<meta name="robots"[^>]*>/g, '');
  // The class "js" tells the stylesheet to keep the plain page hidden when scripts run (see src/styles/static-page.css).
  const lines = [`<script>document.documentElement.classList.add('js')</script>`, ...headTags(page, indexing), ...preload];
  out = out.replace('</title>', () => `</title>\n    ${lines.join('\n    ')}`);
  return out.replace('<div id="root"></div>', () => `<div id="root">${frame(page.language, { path: page.innerPath, twin: page.twin, main: page.main })}</div>`);
}

// ── Sitemap and robots.txt ────────────────────────────────────────────────────────────────────

/** The pages that belong in the sitemap: those that should be found. */
export const sitemapPages = pages => pages.filter(p => p.indexable);

const SITEMAP_LIMIT = 45000; // the standard allows 50,000 addresses a file; stay well under

function urlEntry(page) {
  return `<url><loc>${esc(page.canonical)}</loc><lastmod>${page.lastmod}</lastmod>${page.alternates.map(a => `<xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${esc(a.href)}"/>`).join('')}</url>`;
}

const urlset = entries => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join('\n')}\n</urlset>\n`;

/** [{ name, content }]: sitemap.xml alone, or (only past the standard's size) an index sitemap.xml plus sitemap-1.xml, sitemap-2.xml ... */
export function sitemapFiles(pages) {
  const entries = sitemapPages(pages).map(urlEntry);
  if (entries.length <= SITEMAP_LIMIT) return [{ name: 'sitemap.xml', content: urlset(entries) }];
  const files = [];
  for (let i = 0; i < entries.length; i += SITEMAP_LIMIT) files.push({ name: `sitemap-${files.length + 1}.xml`, content: urlset(entries.slice(i, i + SITEMAP_LIMIT)) });
  const lastmod = sitemapPages(pages)[0].lastmod;
  const index = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${files.map(f => `<sitemap><loc>${SITE_URL}/${f.name}</loc><lastmod>${lastmod}</lastmod></sitemap>`).join('\n')}\n</sitemapindex>\n`;
  return [{ name: 'sitemap.xml', content: index }, ...files];
}

export function robotsTxt(indexing) {
  if (!indexing) return 'User-agent: *\nDisallow: /\n';
  return `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
}
