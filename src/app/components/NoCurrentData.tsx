// Honest empty state: shown wherever real data is missing (see CLAUDE.md
// "Hard rules"). While a request is still in flight it says "Loading…".
import { t } from '../text/text.mjs';

export function NoCurrentData({ title, loading = false, compact = false, announce = false }: {
  title?: string;
  loading?: boolean;
  compact?: boolean;
  /** Read "Loading…" out to a screen reader (once, when it appears). Used by the page-level loading box only. */
  announce?: boolean;
}) {
  return (
    <div className={`bg-[#1a1a1a] rounded-lg border border-gray-800 ${compact ? 'p-3' : 'p-5'}`}>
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
    <div aria-busy="true" className="mx-auto min-h-[100svh] max-w-[1800px] p-4 sm:p-6">
      <NoCurrentData loading announce />
    </div>
  );
}
