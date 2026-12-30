// Honest empty state: shown wherever real data is missing (see CLAUDE.md
// "Hard rules"). While a request is still in flight it says "Loading…".
import { useEffect } from 'react';
import type { PageInfo } from '../data/addresses.mjs';
import { setPageHead } from '../data/pageHead';
import { t } from '../text/text.mjs';

export function NoCurrentData({ title, loading = false, compact = false, announce = false }: {
  title?: string;
  loading?: boolean;
  compact?: boolean;
  /** Read "Loading…" out to a screen reader (once, when it appears). Used by the page-level loading box only. */
  announce?: boolean;
}) {
  return (
    <div className={`t5-card ${compact ? 'p-3' : 'p-5'}`}>
      {title && <p className="text-gray-300 font-medium text-sm mb-1">{title}</p>}
      <p role={loading && announce ? 'status' : undefined} className={`text-sm ${loading ? 'text-[#94a3b8] italic' : 'text-[#94a3b8]'}`}>
        {loading ? t('common.loading') : t('common.noCurrentData')}
      </p>
    </div>
  );
}

/**
 * What a player, club or other page shows while its data file is on its way: the loading box, with the room of a screen held under
 * it. The real page is longer than a screen, so the footer stays below the fold and nothing visible moves when the page arrives.
 */
export function PageLoading() {
  return (
    <div aria-busy="true" className="t5-wrap min-h-[100svh] py-4 sm:py-6">
      <NoCurrentData loading announce />
    </div>
  );
}

/** Sets the head (title, canonical link, language links) for a page that is loaded from data. */
export function usePageHead(info: PageInfo | null) {
  useEffect(() => {
    if (info) setPageHead(info);
  }, [info?.title, info?.canonical]);
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  // The room of a screen, as the loading box holds, so the footer does not jump into view when the error replaces it.
  return (
    <main className="t5-wrap min-h-[100svh] py-10">
      <div role="alert" className="t5-card p-5">
        <h1 className="text-display t5-title text-white">{t('playerPage.loadError.heading')}</h1>
        <p className="mt-2 text-sm text-gray-300">{t('playerPage.loadError.body')}</p>
        <button type="button" onClick={onRetry} className="t5-btn mt-4">
          {t('playerPage.loadError.retry')}
        </button>
      </div>
    </main>
  );
}
