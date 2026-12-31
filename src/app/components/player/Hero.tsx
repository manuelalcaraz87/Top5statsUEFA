import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router';
import { formatDate } from '../../text/format.mjs';
import { pageLanguage, t } from '../../text/text.mjs';
import { withAlpha } from '../top5/categoryColours';
import { formatScore } from '../top5/charts';

// The top of a player's or club's page: the name card and, beside it (under it on a phone), the score card.
// Most visitors from a search or a shared link land here, so who it is and the score come first.

const GOLD = '#f4c95d';
const GREY = '#94a3b8';
const PANEL = 't5-card t5-card-stage min-w-0 p-[clamp(18px,2.4vw,30px)]';

export function Hero({ children }: { children: ReactNode }) {
  return <header className="mb-4 flex flex-col gap-4 lg:flex-row lg:items-stretch" data-hero>{children}</header>;
}

/** The name card: the category tag and where he plays, the name, the ranks, then the page's switches. */
export function HeroName({ tag, colour, meta, name, ranks, children, foot }: {
  tag: string; colour: string; meta?: ReactNode; name: string; ranks: string[]; children?: ReactNode;
  /** Sits at the bottom of the card, so that the two cards of a wide screen end together. */
  foot?: ReactNode;
}) {
  return (
    <div className={`${PANEL} t5-glow flex flex-col lg:flex-[3_1_0]`} style={{ '--glow': withAlpha(colour, 0.24) } as CSSProperties}>
      {/* One block, so that the switches inside keep their own width. */}
      <div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[15px]">
        <span className="text-display rounded-lg px-3 py-1 text-base uppercase text-[#0d0d0d]" style={{ backgroundColor: colour }}>{tag}</span>
        {meta}
      </div>
      <h1 className="text-display mt-3.5 break-words text-[clamp(40px,6.4vw,84px)] uppercase leading-[0.98] text-white">{name}</h1>
      {ranks.length > 0 && <p className="mt-2.5 text-[17px] text-[#c3cedb]" data-ranks>{ranks.join(' · ')}</p>}
      {children}
      </div>
      {foot && <div className="lg:mt-auto">{foot}</div>}
    </div>
  );
}

/** The 0 to 100 bar of a Top5 Score with its two fixed marks: 50 (typical) and 90 (last season's best). */
function Scale({ score, colour }: { score: number; colour: string }) {
  return (
    <div aria-hidden="true" className="mt-4" data-score-scale>
      <div className="relative h-2.5 rounded-full bg-[#0a0b0c]">
        <div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, score))}%`, backgroundColor: colour }} />
        <span className="absolute -bottom-[3px] -top-[3px] left-1/2 w-0.5 bg-[#f1f5f9]" data-mark="50" />
        <span className="absolute -bottom-[3px] -top-[3px] left-[90%] w-0.5 bg-[#94a3b8]" data-mark="90" />
      </div>
      <div className="relative mt-1 h-4 text-xs text-[#a9b5c6]">
        <span className="absolute left-1/2 -translate-x-1/2">50</span>
        <span className="absolute left-[90%] -translate-x-1/2">90</span>
      </div>
    </div>
  );
}

/** The score card. `lastRanked` is the day of the numbers when he is not ranked now. */
export function HeroScore({ score, gold, lastRanked, children }: { score: number | null; gold?: boolean; lastRanked?: string; children?: ReactNode }) {
  const colour = lastRanked ? GREY : GOLD;
  return (
    <div className={`${PANEL} lg:flex-[2_1_0]`} data-score-card>
      {score !== null && (
        <>
          <div className="flex items-end justify-between gap-3.5">
            <p className="min-w-0 text-[13px] text-[#a9b5c6]">
              <span className="block font-semibold text-[#f1f5f9]">{lastRanked ? t('playerPage.lastTopScore') : t('common.topScore')}</span>
              <span className="block text-[#c3cedb]">{t('playerPage.hero.scale', { typical: 50, best: 90 })}</span>
              {lastRanked && <span className="block">{formatDate(pageLanguage(), `${lastRanked}T12:00:00Z`, true)}</span>}
            </p>
            {/* Gold is the Top5 Score's colour; a score that is no longer current is grey. */}
            <p className="text-display shrink-0 text-[clamp(64px,7vw,84px)] leading-[0.82]" style={{ color: gold === false || lastRanked ? '#c3cedb' : GOLD }} data-hero-score>
              <span aria-hidden="true">{formatScore(score)}</span>
              <span className="sr-only">{t('scores.outOf100', { score: formatScore(score) })}</span>
            </p>
          </div>
          <Scale score={score} colour={colour} />
        </>
      )}
      {children}
    </div>
  );
}

/** The ways on from the foot of a page: plain buttons. */
export function Onward({ links }: { links: { to: string | { pathname: string; search?: string }; label: string }[] }) {
  return (
    <section className="t5-card mt-4 p-4 sm:p-5" aria-labelledby="onward-heading" data-onward>
      <h2 id="onward-heading" className="text-display mb-3 t5-h2 text-white">{t('static.player.moreHeading')}</h2>
      <ul className="flex flex-wrap gap-2.5">
        {links.map(l => (
          <li key={l.label} className="flex max-sm:w-full"><Link to={l.to} className="t5-btn max-sm:w-full">{l.label}</Link></li>
        ))}
      </ul>
    </section>
  );
}
