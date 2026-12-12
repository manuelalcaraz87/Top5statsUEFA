import type { Top5Entry } from './top5Data';
import { formatOneDecimal } from '../../text/format.mjs';
import { hasText, pageLanguage, t } from '../../text/text.mjs';

const WORDS: Record<string, string> = { W: 'won', D: 'drew', L: 'lost' };

/** The letter shown for a result; the file's own letter when the site has no wording for it. */
const letter = (r: string) => (hasText(`form.${r}`) ? t(`form.${r}`) : r);
const word = (r: string) => (r in WORDS ? t(`form.${WORDS[r]}`) : r);

/** A club's last five results and (home page) Champions League record. Nothing when it has neither. */
export function ClubExtras({ entry, lastFiveLabel }: { entry: Pick<Top5Entry, 'form' | 'championsLeague' | 'clAdjustment'>; lastFiveLabel: string }) {
  const form = entry.form && entry.form.length > 0 ? entry.form : null;
  const cl = entry.championsLeague;
  if (!form && !cl) return null;
  const adj = typeof entry.clAdjustment === 'number' ? entry.clAdjustment : null;
  return (
    <div className="space-y-1.5" style={{ fontFamily: 'Inter, sans-serif' }}>
      {form && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <span style={{ color: '#94a3b8' }}>{lastFiveLabel}</span>
          <span className="inline-flex gap-1" aria-hidden="true">
            {form.map((r, i) => (
              <span
                key={i}
                className="inline-flex h-[18px] w-[18px] items-center justify-center rounded text-[11px] font-semibold leading-none"
                style={
                  r === 'W'
                    ? { color: '#f1f5f9', backgroundColor: '#2a2a2a' }
                    : { color: '#94a3b8', border: '1px solid #2a2a2a' }
                }
              >
                {letter(r)}
              </span>
            ))}
          </span>
          <span className="sr-only">{t('clubExtras.resultsSummary', { results: form.map(word).join(t('common.listSeparator')) })}</span>
        </div>
      )}
      {cl && (
        <p className="text-xs">
          <span style={{ color: '#94a3b8' }}>{t('clubExtras.championsLeague')}</span>{' '}
          <span style={{ color: '#f1f5f9' }}>
            {t('clubExtras.record', { record: cl.record, points: cl.points })}
            {adj !== null && (
              <span title={t('clubExtras.adjustmentTitle')}>
                {' '}{t(adj >= 0 ? 'clubExtras.scoreUp' : 'clubExtras.scoreDown', { value: formatOneDecimal(pageLanguage(), Math.abs(adj)) })}
              </span>
            )}
          </span>
        </p>
      )}
    </div>
  );
}
