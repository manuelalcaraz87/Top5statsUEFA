// The one place that turns a key from en.json into words. Plain JavaScript so
// the app, the page-writing script and the checks can all import it.
//
//   t('matchCard.today', { time: '20:00' })   -> "Today 20:00"
//   t('matchStrip.previousInGroup', { league: 'La Liga', count: 3 })   -> plural form for count
//
// A text is a string, or an object with plural forms (one / other / ...) chosen
// by `count` (or by `ordinal` for 1st, 2nd, 3rd). {name} marks a placeholder.
// A key missing from the chosen language falls back to English.
import en from './en.json' with { type: 'json' };
import es from './es.json' with { type: 'json' };
import { formatNumber } from './format.mjs';

const MESSAGES = { en, es };

/** The language an address belongs to: everything under /es/ is Spanish, the rest English. */
export function languageOfPath(pathname) {
  return /^\/es(\/|$)/.test(pathname) ? 'es' : 'en';
}

/** The language of the page. It comes from the address only; outside a browser it is English. */
export function pageLanguage() {
  return typeof location === 'undefined' ? 'en' : languageOfPath(location.pathname);
}

function find(language, key) {
  for (const messages of [MESSAGES[language], MESSAGES.en]) {
    const value = key.split('.').reduce((node, part) => node?.[part], messages);
    if (typeof value === 'string' || (value && typeof value === 'object' && 'other' in value)) return value;
  }
  return undefined;
}

export function hasText(key, language = pageLanguage()) {
  return find(language, key) !== undefined;
}

/** Like t, but null when the key is missing or a placeholder has no value. */
export function tryText(key, params = {}, language = pageLanguage()) {
  const value = find(language, key);
  if (value === undefined) return null;
  let template = value;
  if (typeof value === 'object') {
    const type = 'count' in params ? 'cardinal' : 'ordinal';
    const n = Number(params.count ?? params.ordinal);
    template = value[new Intl.PluralRules(language, { type }).select(n)] ?? value.other;
  }
  let complete = true;
  const text = template.replace(/\{(\w+)\}/g, (_, name) => {
    const v = params[name];
    if (v === undefined || v === null) { complete = false; return ''; }
    return typeof v === 'number' ? formatNumber(language, v) : String(v);
  });
  return complete ? text : null;
}

export function t(key, params = {}, language = pageLanguage()) {
  return tryText(key, params, language) ?? key;
}

/** 1 -> "1st", 12 -> "12th". The only copy of the ordinal endings. */
export function ordinal(n, language = pageLanguage()) {
  return t('ordinal', { ordinal: n }, language);
}
