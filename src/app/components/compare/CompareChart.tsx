import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { monthStarts, stepSeries } from '../../data/playerPage.mjs';
import type { SeriesStyle } from '../../data/compare.mjs';
import { formatDayMonthUtc, formatMonth, formatOneDecimal } from '../../text/format.mjs';
import { pageLanguage, t } from '../../text/text.mjs';
import { NoCurrentData } from '../NoCurrentData';
import { Marker } from './series';

// The Top5 Score history of every chosen name as a stepped line each, on the 0 to 100 scale. It uses the same
// stepSeries as the season chart on a player's page, so a stretch where the name was not ranked is a dotted gap
// at his last score, exactly as there. Each line has its own colour, line style and end marker, and a text version follows.

const HEIGHT = 270;
const GRID = '#3a3d46';
const MUTED = '#9ca3af';
const LEFT = 30;
const RIGHT = 62;
const TOP = 14;
const BOTTOM = 30;

export interface ChartSeries { key: string; name: string; style: SeriesStyle; history: [string, number | null][] }

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setWidth(Math.floor(el.getBoundingClientRect().width));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

export function CompareChart({ series, roleNoun, textVersion }: { series: ChartSeries[]; roleNoun: string; /** Replaces the short text version under the drawing. */ textVersion?: ReactNode }) {
  const [ref, width] = useWidth();
  const lang = pageLanguage();
  // Every line runs to the same last day, so a name that stopped being ranked earlier still gets its dotted gap to the right edge.
  const lastDay = useMemo(() => {
    const days = series.flatMap(s => s.history.map(([day]) => day));
    return days.length ? days.reduce((a, b) => (a > b ? a : b)) : undefined;
  }, [series]);
  const steps = useMemo(() => series.map(s => ({ s, steps: stepSeries(s.history, lastDay) })).filter(x => x.steps.points.length > 0), [series, lastDay]);
  if (steps.length === 0) return <NoCurrentData compact />;

  const start = Math.min(...steps.map(x => x.steps.start));
  const end = Math.max(...steps.map(x => x.steps.end));
  const w = Math.max(width, 240);
  const x = (tm: number) => LEFT + ((tm - start) / (end - start)) * (w - LEFT - RIGHT);
  const y = (v: number) => TOP + (1 - v / 100) * (HEIGHT - TOP - BOTTOM);
  const months = monthStarts(start, end);
  const day = (tm: number) => formatDayMonthUtc(lang, tm);
  const path = (run: { points: { t: number; score: number }[]; until: number }) =>
    run.points.map((p, i) => (i === 0 ? `M${x(p.t)} ${y(p.score)}` : `H${x(p.t)}V${y(p.score)}`)).join('') + `H${x(run.until)}`;

  // The latest score of each line is written at its right end; labels that would touch are pushed apart.
  const ends = steps
    .map(({ s, steps: st }) => {
      const lastRun = st.segments[st.segments.length - 1];
      const stillRanked = lastRun.until === st.end;
      const last = st.points[st.points.length - 1];
      return { s, score: last.score, ranked: stillRanked, y: y(last.score) };
    })
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;

  const names = steps.map(x => x.s.name).join(t('common.listSeparator'));

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-300">
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-0 w-4 border-t border-dashed" style={{ borderColor: MUTED }} />90 · {t('playerPage.season.bestLine')}</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-0 w-4 border-t border-dashed" style={{ borderColor: MUTED }} />50 · {t('playerPage.season.typicalLine', { role: roleNoun })}</span>
      </div>
      <div ref={ref} className="w-full">
        {width > 0 && (
          <svg width={w} height={HEIGHT} role="img" aria-label={t('comparePage.chart.label', { names })} className="block max-w-full">
            {[0, 25, 75, 100].map(v => (
              <g key={v}>
                <line x1={LEFT} x2={w - RIGHT} y1={y(v)} y2={y(v)} stroke={GRID} strokeWidth="1" />
                <text x={LEFT - 5} y={y(v) + 4} fontSize="11" fill={MUTED} textAnchor="end">{v}</text>
              </g>
            ))}
            {[90, 50].map(v => (
              <g key={v}>
                <line x1={LEFT} x2={w - RIGHT} y1={y(v)} y2={y(v)} stroke={MUTED} strokeDasharray="5 4" strokeWidth="1" />
                <text x={LEFT - 5} y={y(v) + 4} fontSize="11" fill={MUTED} textAnchor="end">{v}</text>
              </g>
            ))}
            {months.map(m => (
              <g key={m}>
                <line x1={x(m)} x2={x(m)} y1={TOP} y2={HEIGHT - BOTTOM} stroke={GRID} strokeWidth="1" opacity={0.6} />
                <text x={x(m) + 3} y={HEIGHT - 10} fontSize="11" fill={MUTED}>{formatMonth(lang, m)}</text>
              </g>
            ))}
            {steps.map(({ s, steps: st }) => (
              <g key={s.key}>
                {st.gaps.map(g => {
                  const gx1 = x(g.from), gx2 = x(g.to);
                  return (
                    <g key={g.from}>
                      <line x1={gx1} x2={gx2} y1={y(g.score)} y2={y(g.score)} stroke={s.style.colour} strokeOpacity={0.75} strokeWidth="1.8" strokeDasharray="1.5 4" strokeLinecap="round" />
                      {gx2 - gx1 >= 54 && <text x={(gx1 + gx2) / 2} y={y(g.score) - 6} textAnchor="middle" fontSize="10" fill={MUTED}>{t('playerPage.season.notRankedLabel')}</text>}
                    </g>
                  );
                })}
                {st.segments.map((run, i) => <path key={i} d={path(run)} fill="none" stroke={s.style.colour} strokeWidth="2.4" strokeDasharray={s.style.dash || undefined} strokeLinejoin="round" />)}
              </g>
            ))}
            {ends.map(e => (
              <g key={e.s.key}>
                <Marker style={e.s.style} x={w - RIGHT + 9} y={e.y} r={4} />
                <text x={w - RIGHT + 18} y={e.y + 4} fontSize="12.5" fontWeight="700" fill="#ffffff">{formatOneDecimal(lang, e.score)}</text>
              </g>
            ))}
          </svg>
        )}
      </div>
      <p className="mt-2 text-xs text-gray-400">{t('comparePage.chart.note')}</p>
      {textVersion ?? <ul className="sr-only">
        {steps.map(({ s, steps: st }) => {
          const hi = st.points.reduce((a, p) => (p.score > a.score ? p : a));
          const lo = st.points.reduce((a, p) => (p.score < a.score ? p : a));
          const last = st.points[st.points.length - 1];
          return (
            <li key={s.key}>
              {t('comparePage.chart.seriesSummary', { name: s.name, count: st.points.length, high: formatOneDecimal(lang, hi.score), highDate: day(hi.t), low: formatOneDecimal(lang, lo.score), lowDate: day(lo.t), now: formatOneDecimal(lang, last.score), nowDate: day(last.t) })}
            </li>
          );
        })}
      </ul>}
    </div>
  );
}
