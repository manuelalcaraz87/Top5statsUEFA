import { useLayoutEffect, useRef, useState } from 'react';
import type { Top5Entry } from './top5Data';
import { displayIngredientScore, formatWeight, ingredientName } from '../../services/scoresService';
import type { Ingredient, ScoreList } from '../../services/scoresService';
import { formatOneDecimal } from '../../text/format.mjs';
import { pageLanguage, t } from '../../text/text.mjs';
import type { SeriesStyle } from '../../data/compare.mjs';
import { Marker } from '../compare/series';

// The spider (radar) graph in "Why {name} scores {score}": one axis per
// ingredient, 0 at the centre to 100 at the edge (under rules v3.1 scores come through displayIngredientScore,
// so the file's ingredientMax is the edge), a dashed ring at 50, all five rows
// drawn (the chosen one bold and filled, the others thin grey outlines).
// Each axis ends in a number; the list under the graph is the key to the numbers.

const FONT = 11;
const BADGE = 10; // radius of a numbered circle
const GAP = BADGE + 4; // from the edge of the graph to the centre of its number
const MAX_RADIUS = 140;
const GRID = '#2d2f36';
const MARK = '#9CA3AF';
const OTHER = '#8b8f98';

/** The rings drawn: 25, 50 (dashed), 75 and the edge of the scale, which is 100. */
export function spiderRings(top: number): number[] {
  return [...new Set([25, 50, 75, top])];
}

/** How far from the centre a score is drawn, on a graph whose edge (radius) is the top of the scale. Nothing is cut off below the top. */
export function spokeRadius(score: number, top: number, radius: number): number {
  return (Math.min(top, Math.max(0, score)) / top) * radius;
}

function layout(n: number, width: number) {
  const dirs = Array.from({ length: n }, (_, i) => ({ ux: Math.sin((2 * Math.PI * i) / n), uy: -Math.cos((2 * Math.PI * i) / n) }));
  // The largest radius at which every number still fits inside the width.
  let radius = MAX_RADIUS;
  for (const { ux } of dirs) {
    if (Math.abs(ux) > 0.01) radius = Math.min(radius, (width / 2 - BADGE - 1) / Math.abs(ux) - GAP);
  }
  radius = Math.max(28, radius);
  const ys = dirs.map(d => d.uy * (radius + GAP));
  const minY = Math.min(...ys) - BADGE - 1;
  return { radius, dirs, minY, height: Math.max(...ys) + BADGE + 1 - minY };
}

/** One name drawn over others on the compare page: its own colour, line style and marker. */
export interface SpiderOverlay {
  key: string;
  name: string;
  style: SeriesStyle;
  ingredients: Ingredient[];
  /** Rules v3.1: this name's ingredientMax, for displayIngredientScore. */
  max?: number;
}

/** The numbered circle that ties a spoke of the graph to its row in the list. */
export function SpokeNumber({ n }: { n: number }) {
  return (
    <span
      aria-hidden="true"
      data-spoke-key
      className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#9CA3AF] text-[11px] leading-none tabular-nums text-gray-200"
    >
      {n}
    </span>
  );
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setWidth(Math.round(el.clientWidth));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

export function SpiderGraph({ entries = [], chosenIndex = 0, ingredients, list, colour = MARK, max, overlay, description }: {
  entries?: Top5Entry[];
  chosenIndex?: number;
  ingredients: Ingredient[];
  list: ScoreList | null;
  colour?: string;
  /** Rules v3.1: the file's ingredientMax, for displayIngredientScore. Missing: scores are drawn as they are. */
  max?: number;
  /** The compare page: draw every one of these, each in its own colour and line style, instead of one chosen entry over grey ones. */
  overlay?: SpiderOverlay[];
  /** The compare page's text description of the graph (the graph is read aloud from this). */
  description?: string;
}) {
  const top = 100;
  const { ref, width } = useWidth();
  const lang = pageLanguage();
  // Rings at 25, 50 (dashed) and 75, and the edge of the scale (100).
  const rings = spiderRings(top);
  const geometry = width > 0 ? layout(ingredients.length, width) : null;

  const chosen = entries[chosenIndex];
  const label = description ?? t('whyPanel.radarDescription', {
    name: chosen.name,
    values: ingredients
      .map(item => t('whyPanel.radarValue', { name: ingredientName(item, list), weight: formatWeight(item.weight), score: formatOneDecimal(lang, displayIngredientScore(item.score, max)) }))
      .join(t('common.listSeparator')),
  });

  // The corners of a polygon, as drawn (null when an axis has no score for this name).
  const corners = (scores: Ingredient[] | null | undefined, scale: number | undefined) => {
    if (!geometry) return null;
    const out: { x: number; y: number }[] = [];
    for (let i = 0; i < ingredients.length; i++) {
      const found = scores?.find(x => x.key === ingredients[i].key);
      if (!found) return null;
      const r = spokeRadius(displayIngredientScore(found.score, scale), top, geometry.radius);
      out.push({ x: geometry.dirs[i].ux * r, y: geometry.dirs[i].uy * r });
    }
    return out;
  };
  const toPoints = (list: { x: number; y: number }[] | null) => (list ? list.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') : null);
  const polygon = (entry: Top5Entry) => toPoints(corners(entry.ingredients, entry.ingredientMax ?? max));

  return (
    <div ref={ref} className="-mx-2">
      {geometry && (
        <svg
          role="img"
          aria-label={label}
          width={width}
          height={geometry.height}
          viewBox={`${-width / 2} ${geometry.minY} ${width} ${geometry.height}`}
          className="block"
          style={{ fontSize: FONT }}
        >
          {rings.map(level => {
            const r = (level / top) * geometry.radius;
            const points = geometry.dirs.map(d => `${(d.ux * r).toFixed(1)},${(d.uy * r).toFixed(1)}`).join(' ');
            return level === 50 ? (
              <polygon key={level} points={points} fill="none" stroke={MARK} strokeWidth={1.25} strokeDasharray="4 3" />
            ) : (
              <polygon key={level} points={points} fill="none" stroke={GRID} strokeWidth={1} />
            );
          })}
          {geometry.dirs.map((d, i) => (
            <line key={i} x1={0} y1={0} x2={d.ux * geometry.radius} y2={d.uy * geometry.radius} stroke={GRID} strokeWidth={1} />
          ))}
          {overlay?.map(series => {
            const points = corners(series.ingredients, series.max);
            if (!points) return null;
            return (
              <g key={series.key}>
                <polygon points={toPoints(points)!} fill={series.style.colour} fillOpacity={0.07} stroke={series.style.colour} strokeWidth={2.2} strokeDasharray={series.style.dash || undefined} strokeLinejoin="round" />
                {points.map((p, i) => <Marker key={i} style={series.style} x={p.x} y={p.y} r={3.2} />)}
              </g>
            );
          })}
          {!overlay && entries.map((entry, i) => {
            if (i === chosenIndex) return null;
            const points = polygon(entry);
            return points ? (
              <polygon key={entry.key} points={points} fill="none" stroke={OTHER} strokeWidth={1} strokeLinejoin="round" opacity={0.85} />
            ) : null;
          })}
          {!overlay && (() => {
            const points = polygon(chosen);
            return points ? (
              <polygon points={points} fill={colour} fillOpacity={0.3} stroke={colour} strokeWidth={2.5} strokeLinejoin="round" />
            ) : null;
          })()}
          {geometry.dirs.map((d, i) => {
            const x = d.ux * (geometry.radius + GAP);
            const y = d.uy * (geometry.radius + GAP);
            return (
              <g key={i} aria-hidden="true" data-axis-number>
                <circle cx={x} cy={y} r={BADGE - 0.5} fill="#16181d" stroke={MARK} strokeWidth={1} />
                <text x={x} y={y} dy="0.35em" textAnchor="middle" fill="#e5e7eb">{i + 1}</text>
              </g>
            );
          })}
        </svg>
      )}
      <p className="mt-2 flex items-center justify-center gap-2 text-[11px] text-gray-300" data-typical>
        <svg aria-hidden="true" width="24" height="2" className="shrink-0">
          <line x1="0" y1="1" x2="24" y2="1" stroke={MARK} strokeWidth={1.25} strokeDasharray="4 3" />
        </svg>
        {t('whyPanel.radarLegend')}
      </p>
    </div>
  );
}
