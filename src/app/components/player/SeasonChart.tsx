import { useEffect, useMemo, useRef, useState } from 'react';
import { NoCurrentData } from '../NoCurrentData';
import { CATEGORY_COLOURS, withAlpha } from '../top5/categoryColours';
import {
  buildSeries, darken, metricsFor, monthStarts, sharedZeroScales, stepSeries,
  type Category, type ChartMatch, type Metric,
} from '../../data/playerPage.mjs';
import { formatDayMonthUtc, formatGrouped, formatMonth, formatNumber, formatOneDecimal, formatWeekdayDate } from '../../text/format.mjs';
import { pageLanguage, t } from '../../text/text.mjs';
import { clubCode } from '../../data/clubCodes.mjs';

// "This season": one card with a row of buttons. "Top5 Score" shows the score
// over the season as a stepped line; every other button shows one bar per match
// with a running line. Plain SVG, drawn at the width of its box so text stays
// readable on a phone. A text version for screen readers follows the drawing.

const HEIGHT = 250;
const LINE = '#e5e7eb';
const GRID = '#3a3d46';
const MUTED = '#9ca3af';
const GOLD = '#f4c95d';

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

type Choice = 'score' | string;

export function SeasonChart({ category, colour, roleNoun, history, matches, lastDay, subject = 'player', hasScore = true, leagueTotalOnly = false }: {
  /** A player's role, or "club". */
  category: Category | 'club';
  colour: string;
  /** Lower-case role, for "last season's typical striker". */
  roleNoun: string;
  history: [string, number | null][];
  /** The matches of the chosen view, oldest first. */
  matches: ChartMatch[];
  /** The latest day the page knows about (a day string), so the score line reaches it. */
  lastDay?: string;
  /** Whose page this is; it words the note under the score line and the key of the bars. */
  subject?: 'player' | 'club';
  /** False for a competition he is not ranked in: no "Top5 Score" button, the chart opens on the first stat. */
  hasScore?: boolean;
  /** A club's all-competitions chart: every match is drawn but the running total counts league matches only. */
  leagueTotalOnly?: boolean;
}) {
  const [choice, setChoice] = useState<Choice>('score');
  const metrics = metricsFor(category);
  const metric = metrics.find(m => m.id === choice) ?? (hasScore ? undefined : metrics[0]);
  const active: Choice = metric ? metric.id : 'score';

  return (
    <section className="rounded-xl border border-[#2a2c33] bg-[#16181d] p-4" aria-labelledby="season-heading">
      <h2 id="season-heading" className="text-display mb-3 text-base text-white">{t('playerPage.season.heading')}</h2>
      <div role="group" aria-label={t('playerPage.season.buttons')} className="mb-4 flex flex-wrap gap-2">
        {[...(hasScore ? [{ id: 'score', label: t('common.topScore') }] : []), ...metrics.map(m => ({ id: m.id, label: t(`playerPage.metric.${m.id}`) }))].map(b => {
          const on = b.id === active;
          return (
            <button
              key={b.id}
              type="button"
              aria-pressed={on}
              onClick={() => setChoice(b.id)}
              className="min-h-[44px] rounded-lg border px-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              style={{ borderColor: on ? colour : '#2a2c33', backgroundColor: on ? withAlpha(colour, 0.22) : 'transparent' }}
            >
              {b.label}
            </button>
          );
        })}
      </div>
      {metric
        ? <MatchBars metric={metric} matches={matches} colour={colour} subject={subject} leagueTotalOnly={leagueTotalOnly} />
        : <ScoreLine history={history} colour={colour} roleNoun={roleNoun} lastDay={lastDay} subject={subject} />}
    </section>
  );
}

// ── Top5 Score over the season ──────────────────────────────────────────────

function ScoreLine({ history, colour, roleNoun, lastDay, subject }: { history: [string, number | null][]; colour: string; roleNoun: string; lastDay?: string; subject: 'player' | 'club' }) {
  const [ref, width] = useWidth();
  const series = useMemo(() => stepSeries(history, lastDay), [history, lastDay]);
  const lang = pageLanguage();
  if (series.points.length === 0) return <NoCurrentData compact />;

  const scores = series.points.map(p => p.score);
  const yMin = Math.max(0, Math.floor((Math.min(...scores, 50) - 6) / 10) * 10);
  const yMax = 100;
  // The right-hand gutter holds the latest score and, beside it, the "90" and
  // "50" tags of the two dashed lines. Nothing is written over the plot itself.
  const left = 6, right = 70, top = 14, bottom = 30;
  const w = Math.max(width, 200);
  const x = (tm: number) => left + ((tm - series.start) / (series.end - series.start)) * (w - left - right);
  const y = (v: number) => top + (1 - (v - yMin) / (yMax - yMin)) * (HEIGHT - top - bottom);
  const months = monthStarts(series.start, series.end);
  const last = series.points[series.points.length - 1];
  const lastRun = series.segments[series.segments.length - 1];
  const endsRanked = lastRun.points[lastRun.points.length - 1] === last && lastRun.until === series.end;

  const path = (run: typeof lastRun) => run.points.map((p, i) =>
    i === 0 ? `M${x(p.t)} ${y(p.score)}` : `H${x(p.t)}V${y(p.score)}`).join('') + `H${x(run.until)}`;

  const hi = series.points.reduce((a, p) => (p.score > a.score ? p : a));
  const lo = series.points.reduce((a, p) => (p.score < a.score ? p : a));
  const day = (tm: number) => formatDayMonthUtc(lang, tm);

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-300">
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-0 w-4 border-t border-dashed" style={{ borderColor: MUTED }} />90 · {t('playerPage.season.bestLine')}</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-0 w-4 border-t border-dashed" style={{ borderColor: MUTED }} />50 · {t('playerPage.season.typicalLine', { role: roleNoun })}</span>
      </div>
      <div ref={ref} className="w-full">
        {width > 0 && (
          <svg width={w} height={HEIGHT} aria-hidden="true" className="block max-w-full">
            {[90, 50].map(v => (
              <g key={v}>
                <line x1={left} x2={w - right} y1={y(v)} y2={y(v)} stroke={MUTED} strokeDasharray="5 4" strokeWidth="1" />
                <text x={w - 26} y={y(v) + 4} fontSize="11" fill={MUTED}>{v}</text>
              </g>
            ))}
            {months.map(m => (
              <g key={m}>
                <line x1={x(m)} x2={x(m)} y1={top} y2={HEIGHT - bottom} stroke={GRID} strokeWidth="1" />
                <text x={x(m) + 3} y={HEIGHT - 10} fontSize="11" fill={MUTED}>{formatMonth(lang, m)}</text>
              </g>
            ))}
            {series.gaps.map(g => {
              const gx1 = x(g.from), gx2 = x(g.to);
              return (
                <g key={g.from}>
                  <line x1={gx1} x2={gx2} y1={y(g.score)} y2={y(g.score)} stroke={MUTED} strokeWidth="1.8" strokeDasharray="1.5 4" strokeLinecap="round" />
                  {gx2 - gx1 >= 54 && <text x={(gx1 + gx2) / 2} y={y(g.score) - 6} textAnchor="middle" fontSize="10" fill={MUTED}>{t('playerPage.season.notRankedLabel')}</text>}
                </g>
              );
            })}
            {series.segments.map((run, i) => <path key={i} d={path(run)} fill="none" stroke={colour} strokeWidth="2.4" strokeLinejoin="round" />)}
            {series.points.map(p => <circle key={p.t} cx={x(p.t)} cy={y(p.score)} r="2.6" fill={colour} />)}
            {endsRanked && (
              <text x={x(series.end) + 5} y={y(last.score) + 4} fontSize="13" fontWeight="700" fill="#ffffff">{formatOneDecimal(lang, last.score)}</text>
            )}
          </svg>
        )}
      </div>
      <p className="mt-2 text-xs text-gray-400">{t(subject === 'club' ? 'clubPage.season.scoreNote' : 'playerPage.season.scoreNote')}</p>
      <div className="sr-only">
        <p>{t('playerPage.season.scoreSummary', { count: series.points.length, high: formatOneDecimal(lang, hi.score), highDate: day(hi.t), low: formatOneDecimal(lang, lo.score), lowDate: day(lo.t), now: formatOneDecimal(lang, last.score), nowDate: day(last.t) })}</p>
        <ul>
          {history.map(([d, score]) => (
            <li key={d}>{score === null ? t('playerPage.season.scoreGap', { date: day(Date.parse(`${d}T00:00:00Z`)) }) : t('playerPage.season.scorePoint', { date: day(Date.parse(`${d}T00:00:00Z`)), score: formatOneDecimal(lang, score) })}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// ── One bar per match ───────────────────────────────────────────────────────

function MatchBars({ metric, matches, colour, subject, leagueTotalOnly }: { metric: Metric; matches: ChartMatch[]; colour: string; subject: 'player' | 'club'; leagueTotalOnly: boolean }) {
  const [ref, width] = useWidth();
  const [shown, setShown] = useState<number | null>(null);
  const series = useMemo(
    () => buildSeries(matches, metric, leagueTotalOnly ? { counts: m => m.competition !== 'champions-league' } : {}),
    [matches, metric, leagueTotalOnly],
  );
  const lang = pageLanguage();
  const bars = series.bars;
  // A "did not play" slot is a bar with no value: it keeps its place and its opponent code, and has no bar.
  const played = bars.filter(b => b.value !== null) as (typeof bars[number] & { value: number })[];
  useEffect(() => setShown(null), [metric.id, matches]);
  if (played.length === 0) return <NoCurrentData compact />;

  const isPercent = series.kind === 'percent';
  const name = t(`playerPage.metric.${metric.id}`);
  const clColour = darken(colour, 0.55);
  const hasChampions = bars.some(b => b.match.competition === 'champions-league');
  // A club's Champions League page has no league matches, so it has no "League" key.
  const hasLeague = subject === 'player' || bars.some(b => b.match.competition !== 'champions-league');
  const BELOW_ZERO = CATEGORY_COLOURS.goalkeepers;
  const left = 6, right = 46, top = 22, bottom = 34;
  const w = Math.max(width, 200);
  const plotW = w - left - right;
  const step = plotW / bars.length;
  const bw = Math.max(3, Math.min(30, step * 0.66));
  const cx = (i: number) => left + step * (i + 0.5);
  // Bars and running line have their own heights, but zero sits at the same
  // height on both, so a match below zero hangs under one line.
  const [barScale, lineScale] = isPercent
    ? [{ min: 0, max: 100 }, { min: 0, max: 100 }]
    : sharedZeroScales([
      { min: Math.min(...played.map(b => b.value)), max: Math.max(...played.map(b => b.value)) },
      { min: Math.min(...played.map(b => b.running as number)), max: Math.max(...played.map(b => b.running as number)) },
    ]);
  const plotH = HEIGHT - top - bottom;
  const scaled = (v: number, s: { min: number; max: number }) => top + 4 + (1 - (v - s.min) / (s.max - s.min)) * (plotH - 4);
  const yBar = (v: number) => scaled(v, barScale);
  const yLine = (v: number) => scaled(v, lineScale);
  const baseline = yBar(0);
  const rotate = step < 26;
  // A number below zero gets a real minus sign, never colour alone.
  const signedNumber = (v: number) => (v < 0 ? `−${formatGrouped(lang, -v)}` : formatGrouped(lang, v));
  const fmt = (v: number) => (isPercent ? `${formatNumber(lang, Math.round(v))}` : signedNumber(v));
  // A value is written above a bar only where it fits. Latest bar first, then
  // the highest, then the rest left to right; a label is skipped when it would
  // come within a few pixels of one already chosen. Every value stays available
  // by tap or hover, and in the text version.
  const labelW = Math.max(...played.map(b => fmt(b.value).length)) * 6.6 + 4;
  const labelled = new Set<number>();
  {
    const order = bars.map((_, i) => i).filter(i => bars[i].value !== null);
    const highest = order.reduce((a, i) => ((bars[i].value as number) > (bars[a].value as number) ? i : a), order[0]);
    const priority = [order[order.length - 1], highest, ...order];
    for (const i of priority) {
      if ([...labelled].every(j => Math.abs(j - i) * step >= labelW + 4)) labelled.add(i);
    }
  }
  const fullValue = (b: (typeof played)[number]) => isPercent
    ? t('playerPage.chart.percentOf', { value: formatOneDecimal(lang, b.value), num: b.num ?? 0, den: b.den ?? 0 })
    : signedNumber(b.value);
  const endText = isPercent ? formatOneDecimal(lang, series.total ?? 0) : signedNumber(series.total ?? 0);
  const linePoints = bars.flatMap((b, i) => (b.running === null ? [] : [`${cx(i)},${yLine(b.running)}`])).join(' ');

  const tip = shown !== null ? bars[shown] : null;
  const lastRunning = bars[bars.length - 1].running ?? series.total ?? 0;
  const showChampionsNote = leagueTotalOnly && hasChampions;

  const summaryKey = isPercent ? 'playerPage.chart.summaryPercent' : 'playerPage.chart.summaryCount';

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-300">
        {hasLeague && <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: colour }} />{t('playerPage.chart.league')}</span>}
        {hasChampions && <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: clColour }} />{t('playerPage.chart.championsLeague')}</span>}
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-0.5 w-4" style={{ backgroundColor: LINE }} />{isPercent ? t('playerPage.chart.seasonSoFar') : t(leagueTotalOnly ? 'playerPage.chart.leagueTotal' : 'playerPage.chart.runningTotal')}</span>
      </div>
      <div ref={ref} className="relative w-full" onPointerLeave={e => { if (e.pointerType === 'mouse') setShown(null); }}>
        {width > 0 && (
          <svg width={w} height={HEIGHT} aria-hidden="true" className="block max-w-full" onKeyDown={e => { if (e.key === 'Escape') setShown(null); }}>
            <line x1={left} x2={w - right} y1={HEIGHT - bottom} y2={HEIGHT - bottom} stroke={GRID} strokeWidth="1" />
            {baseline < HEIGHT - bottom - 1 && <line x1={left} x2={w - right} y1={baseline} y2={baseline} stroke={MUTED} strokeWidth="1" />}
            {bars.map((b, i) => {
              const isCl = b.match.competition === 'champions-league';
              const value = b.value;
              const below = value !== null && value < 0;
              const yValue = value === null ? baseline : yBar(value);
              const barTop = below ? baseline : yValue;
              const barHeight = Math.max(1.5, Math.abs(yValue - baseline));
              const code = clubCode(b.match.opponent);
              return (
                <g key={b.match.kickoff} tabIndex={0} focusable="true" onPointerEnter={() => setShown(i)} onClick={() => setShown(i)} onFocus={() => setShown(i)} style={{ outline: 'none', cursor: 'pointer' }}>
                  <rect x={cx(i) - step / 2} y={top} width={step} height={HEIGHT - top - bottom + 24} fill="transparent" />
                  {value !== null && <rect x={cx(i) - bw / 2} y={below ? barTop : Math.min(barTop, baseline - 1.5)} width={bw} height={barHeight} rx="2" fill={below ? BELOW_ZERO : isCl ? clColour : colour} stroke={shown === i ? '#ffffff' : 'none'} strokeWidth="1.5" />}
                  {value === null && <line x1={cx(i) - bw / 2} x2={cx(i) + bw / 2} y1={baseline} y2={baseline} stroke={shown === i ? '#ffffff' : GRID} strokeWidth="1.5" strokeDasharray="2 3" />}
                  {value !== null && labelled.has(i) && <text x={cx(i)} y={below ? baseline - 4 : yValue - 4} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#ffffff">{fmt(value)}</text>}
                  <text
                    x={rotate ? cx(i) + 3 : cx(i)} y={rotate ? HEIGHT - bottom + 8 : HEIGHT - bottom + 13} fontSize="9.5" fill={shown === i ? '#ffffff' : MUTED}
                    textAnchor={rotate ? 'end' : 'middle'}
                    transform={rotate ? `rotate(-90 ${cx(i) + 3} ${HEIGHT - bottom + 8})` : undefined}
                  >{code}</text>
                </g>
              );
            })}
            <polyline points={linePoints} fill="none" stroke={LINE} strokeWidth="2" strokeLinejoin="round" pointerEvents="none" />
            {bars.map((b, i) => (b.value !== null && b.counted ? <circle key={i} cx={cx(i)} cy={yLine(b.running as number)} r="2" fill={LINE} pointerEvents="none" /> : null))}
            <text x={cx(bars.length - 1) + labelW / 2 + 5} y={yLine(lastRunning) + 4} fontSize="12.5" fontWeight="700" fill="#ffffff">{endText}{isPercent ? '%' : ''}</text>
          </svg>
        )}
      </div>
      {/* The match details sit in a fixed line under the chart, never over it. */}
      <div role="status" className="mt-2 min-h-[2.75rem] rounded-lg border border-[#2a2c33] bg-[#0f1115] px-3 py-2 text-xs leading-snug text-gray-100">
        {tip ? (
          <>
            <span className="font-semibold text-white">{formatWeekdayDate(lang, tip.match.kickoff)}</span>
            {' · '}{t(tip.match.home ? 'playerPage.chart.vsHome' : 'playerPage.chart.vsAway', { opponent: tip.match.opponent.name })}
            {' · '}{t('playerPage.chart.result', { for: tip.match.goalsFor, against: tip.match.goalsAgainst })}
            {' · '}{tip.value === null
              ? <span className="font-semibold">{t('playerPage.chart.didNotPlay')}</span>
              : <span className="font-semibold">{name}: {fullValue(tip as (typeof played)[number])}</span>}
          </>
        ) : <span className="text-gray-400">{t('playerPage.chart.hint')}</span>}
      </div>
      {showChampionsNote && <p className="mt-2 text-xs text-gray-400">{t('clubPage.season.championsNote')}</p>}
      {series.skipped > 0 && <p className="mt-2 text-xs text-gray-400">{t('playerPage.chart.skipped', { count: series.skipped })}</p>}
      <div className="sr-only">
        <p>{t(summaryKey, { metric: name, count: played.length, total: endText })}</p>
        <ul>
          {bars.map(b => (
            <li key={b.match.kickoff}>
              {b.value === null
                ? t('playerPage.chart.lineDidNotPlay', { date: formatWeekdayDate(lang, b.match.kickoff), opponent: b.match.opponent.name, for: b.match.goalsFor, against: b.match.goalsAgainst })
                : t('playerPage.chart.line', {
                  date: formatWeekdayDate(lang, b.match.kickoff), opponent: b.match.opponent.name, for: b.match.goalsFor, against: b.match.goalsAgainst, metric: name, value: fullValue(b as (typeof played)[number]),
                })}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
