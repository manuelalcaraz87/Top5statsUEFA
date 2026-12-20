// The one place that formats dates, times and numbers. Every function takes the
// page's language first. Times are shown in the visitor's own time zone unless
// a function says UTC.

// Used when the visitor's browser has no setting in the page's language.
const DEFAULT_LOCALE = { en: 'en-GB' };
// Spanish pages always use Mexican formats, whatever the visitor's own Spanish setting is.
const FIXED_LOCALE = { es: 'es-MX' };

/** Spanish pages: Mexican. English pages: the visitor's own setting (e.g. en-US), else en-GB. */
export function localeFor(language) {
  if (FIXED_LOCALE[language]) return FIXED_LOCALE[language];
  // The browser's own formatting setting first (what it formats with when no locale is given), then its language list.
  const preferred = [new Intl.DateTimeFormat().resolvedOptions().locale, ...(typeof navigator !== 'undefined' ? (navigator.languages ?? []) : [])];
  return preferred.find(l => l && l.toLowerCase().split('-')[0] === language) ?? DEFAULT_LOCALE[language] ?? language;
}

const asDate = d => (d instanceof Date ? d : new Date(d));
// es-MX writes "sáb 5 de dic" next to a weekday; the site writes "sáb 5 dic", like "5 dic 2026".
const plainDay = (language, text) => (language === 'es' ? text.replace(' de ', ' ') : text);

/** "20:00" */
export function formatTime(language, date) {
  return asDate(date).toLocaleTimeString(localeFor(language), { hour: language === 'es' ? 'numeric' : '2-digit', minute: '2-digit' });
}

/** "Sat 21 Nov"; with utc, read in UTC instead of the visitor's time zone. */
export function formatWeekdayDate(language, date, utc = false) {
  return plainDay(language, asDate(date).toLocaleDateString(localeFor(language),
    { weekday: 'short', day: 'numeric', month: 'short', ...(utc ? { timeZone: 'UTC' } : {}) }));
}

/** "24 Nov" */
export function formatDayMonth(language, date) {
  return asDate(date).toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short' });
}

/** "21 Nov 2026, 15:00" */
export function formatDateTime(language, date) {
  return asDate(date).toLocaleString(localeFor(language), { dateStyle: 'medium', timeStyle: 'short' });
}

/** "Sat 21 Nov, 15:00" */
export function formatWeekdayDateTime(language, date) {
  return plainDay(language, asDate(date).toLocaleString(localeFor(language),
    { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }));
}

function withDecimalSign(language, text) {
  const part = new Intl.NumberFormat(localeFor(language)).formatToParts(1.1).find(p => p.type === 'decimal');
  return part && part.value !== '.' ? text.replace('.', part.value) : text;
}

/** 78.5 -> "78.5"; no thousands separators (1259 stays "1259"). */
export function formatNumber(language, n) {
  return withDecimalSign(language, String(n));
}

/** Like formatNumber, but 1,000 and over get the language's thousands separator: 1313 -> "1,313". */
export function formatGrouped(language, n) {
  if (Math.abs(n) < 1000) return formatNumber(language, n);
  return new Intl.NumberFormat(localeFor(language), { useGrouping: true, maximumFractionDigits: 10 }).format(n);
}

/** One decimal: 92.5 -> "92.5", 70 -> "70.0". */
export function formatOneDecimal(language, n) {
  return withDecimalSign(language, n.toFixed(1));
}

/** A fixed number of decimals: (2.5, 2) -> "2.50"; 0 decimals gives a whole number. */
export function formatFixed(language, n, digits) {
  return withDecimalSign(language, n.toFixed(digits));
}

/** A weight in percent of the score: 40 -> "40", 12.5 -> "12.5" (the % sign comes from the wording file). */
export function formatWeightNumber(language, weight) {
  const rounded = Math.round(weight * 10) / 10;
  return Number.isInteger(rounded) ? formatNumber(language, rounded) : formatOneDecimal(language, rounded);
}

/** "21 Nov 2026"; with utc, read in UTC (for a plain day such as 2026-11-21). */
export function formatDate(language, date, utc = false) {
  return asDate(date).toLocaleDateString(localeFor(language),
    { day: 'numeric', month: 'short', year: 'numeric', ...(utc ? { timeZone: 'UTC' } : {}) });
}

/** "Nov", in UTC. */
export function formatMonth(language, date) {
  return asDate(date).toLocaleDateString(localeFor(language), { month: 'short', timeZone: 'UTC' });
}

/** "24 Nov", read in UTC (for a plain day). */
export function formatDayMonthUtc(language, date) {
  return asDate(date).toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short', timeZone: 'UTC' });
}
