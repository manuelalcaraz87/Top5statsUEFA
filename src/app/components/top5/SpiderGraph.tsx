import { useLayoutEffect, useRef, useState } from 'react';
import type { Top5Entry } from './top5Data';
import { formatWeight, ingredientName } from '../../services/scoresService';
import type { Ingredient, ScoreList } from '../../services/scoresService';
import { formatOneDecimal } from '../../text/format.mjs';
import { pageLanguage, t } from '../../text/text.mjs';

// The spider (radar) graph in "Why {name} scores {score}": one axis per
// ingredient, 0 at the centre to the top of the scale (100; under rules v3.1 the file's own number, e.g. 120)
// at the edge, a dashed ring at 50 (and a thin ring at 100 when the scale goes beyond it), all five rows
// drawn (the chosen one bold and filled, the others thin grey outlines).
// Each axis ends in a number; the list under the graph is the key to the numbers.

const FONT = 11;
const BADGE = 10; // radius of a numbered circle
const GAP = BADGE + 4; // from the edge of the graph to the centre of its number
const MAX_RADIUS = 140;
const GRID = '#2d2f36';
const MARK = '#9CA3AF';
const OTHER = '#8b8f98';
const RING_100 = '#5b5f6a';

/** The rings drawn: 25, 50 (dashed), 75, 100 (a thin ring once the scale goes beyond it) and the edge of the scale. */
export function spiderRings(top: number): number[] {
  return [...new Set([25, 50, 75, 100, top].filter(level => level <= top))];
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

export function SpiderGraph({ entries, chosenIndex, ingredients, list, colour, max }: {
  entries: Top5Entry[];
  chosenIndex: number;
  ingredients: Ingredient[];
  list: ScoreList | null;
  colour: string;
  /** Rules v3.1: the top of the scale from the file. Missing: 100, as before. */
  max?: number;
}) {
  const top = max ?? 100;
  const { ref, width } = useWidth();
  const lang = pageLanguage();
  // Rings at 25, 50 (dashed) and 75, the thin ring at 100 once the scale goes beyond it, and the edge of the scale.
  const rings = spiderRings(top);
  const geometry = width > 0 ? layout(ingredients.length, width) : null;

  const chosen = entries[chosenIndex];
  const description = t(max === undefined ? 'whyPanel.radarDescription' : 'whyPanel.radarDescriptionMax', {
    name: chosen.name,
    max: top,
    values: ingredients
      .map(item => t('whyPanel.radarValue', { name: ingredientName(item, list), weight: formatWeight(item.weight), score: formatOneDecimal(lang, item.score) }))
      .join(t('common.listSeparator')),
  });

  const polygon = (entry: Top5Entry) => {
    if (!geometry) return null;
    const points: string[] = [];
    for (let i = 0; i < ingredients.length; i++) {
      const found = entry.ingredients?.find(x => x.key === ingredients[i].key);
      if (!found) return null;
      const r = spokeRadius(found.score, top, geometry.radius);
      points.push(`${(geometry.dirs[i].ux * r).toFixed(1)},${(geometry.dirs[i].uy * r).toFixed(1)}`);
    }
    return points.join(' ');
  };

  return (
    <div ref={ref} className="-mx-2">
      {geometry && (
        <svg
          role="img"
          aria-label={description}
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
            ) : level === 100 && top > 100 ? (
              <polygon key={level} data-ring-100 points={points} fill="none" stroke={RING_100} strokeWidth={1} />
            ) : (
              <polygon key={level} points={points} fill="none" stroke={GRID} strokeWidth={1} />
            );
          })}
          {geometry.dirs.map((d, i) => (
            <line key={i} x1={0} y1={0} x2={d.ux * geometry.radius} y2={d.uy * geometry.radius} stroke={GRID} strokeWidth={1} />
          ))}
          {entries.map((entry, i) => {
            if (i === chosenIndex) return null;
            const points = polygon(entry);
            return points ? (
              <polygon key={entry.key} points={points} fill="none" stroke={OTHER} strokeWidth={1} strokeLinejoin="round" opacity={0.85} />
            ) : null;
          })}
          {(() => {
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
        {t(top > 100 ? 'whyPanel.radarLegendOver' : 'whyPanel.radarLegend')}
      </p>
    </div>
  );
}
