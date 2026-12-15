// Keeps the head of the page right while the visitor moves around inside the app:
// title, description, canonical link and the links to the page in each language.
// (The built page files already carry the same, written by scripts/make-pages.mjs.)
import type { PageInfo } from './addresses.mjs';

function element<T extends Element>(selector: string, create: () => T): T {
  return document.head.querySelector<T>(selector) ?? document.head.appendChild(create());
}

export function setPageHead({ title, description, canonical, alternates }: PageInfo): void {
  document.title = title;
  element('meta[name="description"]', () => Object.assign(document.createElement('meta'), { name: 'description' })).content = description;
  element('link[rel="canonical"]', () => Object.assign(document.createElement('link'), { rel: 'canonical' })).href = canonical;
  for (const { hreflang, href } of alternates) {
    element(`link[rel="alternate"][hreflang="${hreflang}"]`, () => Object.assign(document.createElement('link'), { rel: 'alternate', hreflang })).href = href;
  }
}
