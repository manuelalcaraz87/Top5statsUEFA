// The podium: five blocks whose height is the Top5 Score on one fixed scale (data/podium.mjs), with the lines at 50 and 90.
// Rank 1 is in the middle. On a phone the same five entries are stacked in rank order, each with a bar on the same scale
// drawn sideways, because five full names do not fit side by side at 320 px; the panel opens under the chosen one.
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { barPercent, blockHeight, PODIUM_ORDER } from '../../data/podium.mjs';
import { formatScore } from '../top5/charts';
import { useRankMove } from '../top5/shared';
import type { Category, Top5Entry } from '../top5/top5Data';
import { t } from '../../text/text.mjs';

const GOLD = '#f4c95d';

/** Arrow keys move between the blocks (Tab does too); Enter or Space chooses the one with the focus. */
function onArrows(e: KeyboardEvent<HTMLElement>) {
  const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
  if (!step) return;
  const blocks = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-podium-block]')];
  const at = blocks.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return;
  e.preventDefault();
  blocks[(at + step + blocks.length) % blocks.length].focus();
}

interface PodiumProps {
  category: Category;
  entries: Top5Entry[];
  chosen: number;
  onChoose: (index: number, button: HTMLElement) => void;
}

function useBlocks({ category, entries }: PodiumProps) {
  const rankMove = useRankMove();
  return entries.map((entry, index) => {
    const rank = entry.fileRank ?? index + 1;
    const move = rankMove(entry, category, rank);
    const club = entry.club !== entry.name ? entry.club : null;
    const score = formatScore(entry.top5Score);
    const label = club
      ? t('homeStage.blockLabelClub', { rank, name: entry.name, club, score })
      : t('homeStage.blockLabel', { rank, name: entry.name, score });
    return { entry, index, rank, move, club, score, aria: move ? `${label} ${move.sentence}.` : label };
  });
}

/** A piece of a marked line, in pixels from its left end. */
type Segment = [from: number, to: number];

/** The pieces of the lines at 50 and 90 that cross nothing written: a line stops at any column whose words are at its height. */
function useLineSegments(row: React.RefObject<HTMLOListElement | null>, entries: Top5Entry[]) {
  const [segments, setSegments] = useState<Record<number, Segment[]>>({});
  useLayoutEffect(() => {
    const list = row.current;
    if (!list) return;
    const measure = () => {
      const line = list.parentElement?.querySelector<HTMLElement>('[data-podium-line]');
      if (!line) return;
      const left = line.getBoundingClientRect().left;
      const width = line.clientWidth;
      // Heights are read from the layout, and a block's from its score, so a growing block does not move the answer.
      const columns = [...list.children].map(li => {
        const block = li.querySelector<HTMLElement>('[data-podium-height]')!;
        const top = li.querySelector<HTMLElement>('.t5-plinth-top')!;
        const words = li.firstElementChild!.getBoundingClientRect().height - block.getBoundingClientRect().height - top.offsetHeight;
        const from = parseFloat(block.style.height) + top.offsetHeight;
        const box = li.getBoundingClientRect();
        return { x0: box.left - left, x1: box.right - left, from, to: from + words };
      });
      const next: Record<number, Segment[]> = {};
      for (const value of [50, 90]) {
        const at = blockHeight(value);
        const pieces: Segment[] = [];
        let start = 0;
        for (const column of columns) {
          if (at < column.from - 2 || at > column.to + 4) continue;
          if (column.x0 > start) pieces.push([start, column.x0]);
          start = column.x1;
        }
        if (width > start) pieces.push([start, width]);
        next[value] = pieces;
      }
      setSegments(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    for (const li of list.children) observer.observe(li);
    document.fonts?.ready.then(measure);
    return () => observer.disconnect();
  }, [row, entries]);
  return segments;
}

/** From 768 px: the five blocks side by side. */
export function PodiumBlocks(props: PodiumProps) {
  const blocks = useBlocks(props);
  const order = PODIUM_ORDER.map(rank => blocks[rank - 1]).filter(Boolean);
  const row = useRef<HTMLOListElement>(null);
  const segments = useLineSegments(row, props.entries);
  return (
    <div className="t5-podium" data-podium="blocks">
      <svg aria-hidden="true" viewBox="0 0 800 130" preserveAspectRatio="none" className="t5-pitch">
        <path d="M90 0H710L800 130H0Z" fill="#16221d" />
        <path d="M214 0H338L307 130H160ZM462 0H586L640 130H493Z" fill="#1a2a23" />
        <path d="M90 0H710M400 0V130M90 0L0 130M710 0L800 130M300 44A100 24 0 0 0 500 44A100 24 0 0 0 300 44M70 30H170L140 92H26M730 30H630L660 92H774" fill="none" stroke="#7f9a8c" strokeOpacity=".5" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
      </svg>
      {[90, 50].map(value => (
        <div key={value} className="t5-podium-line" data-podium-line={value} style={{ bottom: `calc(var(--floor) + ${blockHeight(value)}px)` }}>
          {segments[value]?.map(([from, to]) => <i key={from} data-line-segment style={{ left: from, width: to - from }} />)}
          <span>
            <b className="text-display">{value}</b>
            {t(value === 90 ? 'homeStage.scaleBest' : 'homeStage.scaleTypical')}
          </span>
        </div>
      ))}
      <ol ref={row} className="t5-podium-row" aria-label={t('homeStage.podium', { category: props.category.label.toLowerCase() })} onKeyDown={onArrows}>
        {order.map(b => {
          const on = b.index === props.chosen;
          return (
            // Keyed by rank, so a block grows or shrinks to the next category's score.
            <li key={b.rank} className="min-w-0">
              <button type="button" className="t5-plinth" data-podium-block data-rank={b.rank} aria-pressed={on} aria-label={b.aria} onClick={e => props.onChoose(b.index, e.currentTarget)}>
                <span className="t5-plinth-score text-display" style={b.rank === 1 ? { color: GOLD } : undefined}>{b.score}</span>
                <span className="t5-plinth-name" data-podium-name>{b.entry.name}</span>
                {b.club && <span className="t5-plinth-club" data-podium-club>{b.club}</span>}
                <span className="t5-plinth-move" data-podium-move>{b.move?.text}</span>
                <span aria-hidden="true" className="t5-plinth-top" />
                <span className="t5-plinth-block text-display" data-podium-height data-gold={b.rank === 1 || undefined} style={{ height: blockHeight(b.entry.top5Score) }}>
                  <span aria-hidden="true">{b.rank}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Under 768 px: the same five, stacked; `panel` is drawn under the chosen one. */
export function PodiumStack({ panel, ...props }: PodiumProps & { panel: ReactNode }) {
  const blocks = useBlocks(props);
  return (
    <div data-podium="stack">
      <p className="t5-stack-scale">
        {[50, 90].map(value => (
          <span key={value}><b className="text-display">{value}</b> {t(value === 90 ? 'homeStage.scaleBest' : 'homeStage.scaleTypical')}</span>
        ))}
      </p>
      <ol aria-label={t('homeStage.podium', { category: props.category.label.toLowerCase() })} onKeyDown={onArrows}>
        {blocks.map(b => {
          const on = b.index === props.chosen;
          return (
            <li key={b.rank}>
              <button type="button" className="t5-stack" data-podium-block data-rank={b.rank} aria-pressed={on} aria-label={b.aria} onClick={e => props.onChoose(b.index, e.currentTarget)}>
                <span className="t5-stack-rank text-display" aria-hidden="true">{b.rank}</span>
                <span className="min-w-0">
                  <span className="t5-stack-name" data-podium-name>{b.entry.name}</span>
                  {b.club && <span className="t5-stack-club" data-podium-club>{b.club}</span>}
                  <span className="t5-stack-club" data-podium-move>{b.move?.text}</span>
                  {b.entry.fewMatches && <span className="t5-stack-club">{t('fewMatches.mark')}</span>}
                </span>
                <span className="t5-stack-score text-display" style={b.rank === 1 ? { color: GOLD } : undefined}>{b.score}</span>
                <span className="t5-stack-track" aria-hidden="true">
                  <span className="t5-stack-bar" data-podium-bar style={{ width: `${barPercent(b.entry.top5Score)}%` }} />
                  {[50, 90].map(value => <span key={value} className="t5-stack-line" data-line={value} style={{ left: `${barPercent(value)}%` }} />)}
                </span>
              </button>
              {on && panel}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
