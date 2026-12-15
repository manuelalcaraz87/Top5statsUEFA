// The two ways to change language. Both are ordinary links that load the page
// again, so a page is in one language from start to finish. Nothing redirects by itself.
import { useState } from 'react';
import { useLocation } from 'react-router';
import { twinPath } from '../data/addresses.mjs';
import { pageLanguage, t } from '../text/text.mjs';

const DISMISSED_KEY = 'top5stats.spanishOfferDismissed';

/** The same page in the other language, keeping ?c= and ?r=. */
function useOtherLanguage() {
  const { pathname, search } = useLocation();
  const language = pageLanguage();
  const other = language === 'es' ? 'en' : 'es';
  return { other, href: twinPath(pathname, language, other) + search } as const;
}

/** In the navigation bar: "Español" on English pages, "English" on Spanish ones (two letters on a phone). */
export function LanguageSwitch() {
  const { other, href } = useOtherLanguage();
  const name = t('languageSwitch.name');
  return (
    <a
      href={href}
      hrefLang={other}
      lang={other}
      aria-label={name}
      data-language-switch
      className="flex shrink-0 items-center self-stretch border-l border-gray-800 px-3 text-sm font-semibold text-white transition-colors hover:bg-[#252525] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70 sm:px-4"
    >
      <span className="sm:hidden" aria-hidden="true">{t('languageSwitch.short')}</span>
      <span className="hidden sm:inline">{name}</span>
    </a>
  );
}

function prefersSpanish(): boolean {
  const first = navigator.languages?.[0] ?? navigator.language ?? '';
  return first.toLowerCase().split('-')[0] === 'es';
}

// Storage can be blocked (private windows, strict settings): then the offer is simply shown again next time.
function wasDismissed(): boolean {
  try { return window.localStorage.getItem(DISMISSED_KEY) === '1'; } catch { return false; }
}

function rememberDismissal(): void {
  try { window.localStorage.setItem(DISMISSED_KEY, '1'); } catch { /* not remembered */ }
}

/** One line on an English page for a visitor whose browser asks for Spanish first. */
export function LanguageOffer() {
  const { href } = useOtherLanguage();
  const [show, setShow] = useState(() => pageLanguage() === 'en' && prefersSpanish() && !wasDismissed());
  if (!show) return null;
  return (
    <div lang="es" data-language-offer className="flex items-center justify-center gap-1 border-b border-gray-800 bg-[#1a1a1a] px-2 text-[11px] text-gray-200 sm:gap-3 sm:px-3 sm:text-xs">
      <p className="min-w-0">
        {t('languageOffer.message', {}, 'es')}{' '}
        <a href={href} hrefLang="es" className="whitespace-nowrap font-semibold text-white underline underline-offset-2">{t('languageOffer.link', {}, 'es')}</a>
      </p>
      <button
        type="button"
        aria-label={t('common.close', {}, 'es')}
        onClick={() => { rememberDismissal(); setShow(false); }}
        className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded text-base text-gray-300 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
      >
        <span aria-hidden="true">✕</span>
      </button>
    </div>
  );
}
