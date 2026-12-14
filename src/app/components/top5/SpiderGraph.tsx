import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Top5Entry } from './top5Data';
import { formatWeight, ingredientName } from '../../services/scoresService';
import type { Ingredient, ScoreList } from '../../services/scoresService';
import { formatOneDecimal } from '../../text/format.mjs';
import { pageLanguage, t } from '../../text/text.mjs';

// The spider (radar) graph in "Why {name} scores {score}": one axis per
// ingredient, 0 at the centre to 100 at the edge, a ring at 50, all five rows
// drawn (the chosen one bold and filled, the others thin grey outlines).
// Plain SVG, drawn at the width it is given so the text stays a readable size.

const FONT = 11;
const LINE = 13;
const GAP = 10; // space between the edge of the graph and its labels
const MARGIN = 4;
const GRID = '#2d2f36';
const MARK = '#9CA3AF';
const OTHER = '#8b8f98';

type Measure = (text: string) => number;

/** Greedy wrap to a pixel width; a word wider than the line is split with a hyphen. */
function wrap(text: string, maxWidth: number, measure: Measure): string[] {
  const words: string[] = [];
  for (const w of text.split(' ')) {
    let rest = w;
    while (measure(rest) > maxWidth && rest.length > 2) {
      let cut = rest.length - 1;
      while (cut > 1 && measure(`${rest.slice(0, cut)}-`) > maxWidth) cut--;
      words.push(`${rest.slice(0, cut)}-`);
      rest = rest.slice(cut);
    }
    words.push(rest);
  }
  const lines: string[] = [];
  for (const word of words) {
    const last = lines[lines.length - 1];
    if (last !== undefined && measure(`${last} ${word}`) <= maxWidth) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

interface Label { lines: string[]; x: number; y: number; anchor: 'start' | 'middle' | 'end'; top: number; width: number }

function layout(texts: string[], width: number, measure: Measure) {
  const n = texts.length;
  // Labels wrap between words; the room grows to the longest single word ("intercepciones"), so none is split.
  const longestWord = Math.max(0, ...texts.flatMap(text => text.split(' ')).map(measure));
  const maxWidth = Math.max(Math.min(120, Math.max(70, width * 0.3)), Math.min(longestWord, width * 0.4));
  const dirs = texts.map((_, i) => ({ ux: Math.sin((2 * Math.PI * i) / n), uy: -Math.cos((2 * Math.PI * i) / n) }));
  // Keep the "· 50%" with the last word of the name.
  const wrapped = texts.map(text => wrap(text.replace(' · ', ' · '), maxWidth, measure).map(l => l.replace(' ', ' ')));
  const widths = wrapped.map(lines => Math.max(...lines.map(measure)));
  // The largest radius at which every label still fits inside the width.
  let radius = 140;
  dirs.forEach(({ ux }, i) => {
    const space = width / 2 - MARGIN;
    if (ux > 0.25 || ux < -0.25) radius = Math.min(radius, (space - widths[i]) / Math.abs(ux) - GAP);
    else radius = Math.min(radius, (space - widths[i] / 2) / Math.max(Math.abs(ux), 0.01) - GAP);
  });
  radius = Math.max(28, radius);

  const labels: Label[] = dirs.map(({ ux, uy }, i) => {
    const lines = wrapped[i];
    const height = lines.length * LINE;
    const px = ux * (radius + GAP);
    const py = uy * (radius + GAP);
    const anchor = ux > 0.25 ? 'start' : ux < -0.25 ? 'end' : 'middle';
    const top = anchor === 'middle' ? (uy < 0 ? py - height : py) : py - height / 2;
    return { lines, x: px, y: 0, anchor, top, width: widths[i] };
  });
  const height = (l: Label) => l.lines.length * LINE;
  const left = (l: Label) => (l.anchor === 'start' ? l.x : l.anchor === 'end' ? l.x - l.width : l.x - l.width / 2);
  // Labels on the same side must not touch: push each one down past the one above it.
  for (const side of ['start', 'end'] as const) {
    const group = labels.filter(l => l.anchor === side).sort((a, b) => a.top - b.top);
    for (let i = 1; i < group.length; i++) {
      const min = group[i - 1].top + height(group[i - 1]) + 3;
      if (group[i].top < min) group[i].top = min;
    }
  }
  // A label above or below the graph moves out of the way of any side label it would touch.
  for (const l of labels.filter(x => x.anchor === 'middle')) {
    const above = l.top + height(l) / 2 < 0;
    for (const o of labels) {
      if (o === l || o.anchor === 'middle') continue;
      const xOverlap = left(l) < left(o) + o.width + 3 && left(o) < left(l) + l.width + 3;
      if (!xOverlap) continue;
      if (above && l.top + height(l) > o.top - 3) l.top = o.top - 3 - height(l);
      if (!above && l.top < o.top + height(o) + 3) l.top = o.top + height(o) + 3;
    }
  }
  labels.forEach(l => { l.y = l.top + FONT; });

  let minY = -radius, maxY = radius;
  for (const l of labels) {
    minY = Math.min(minY, l.top); maxY = Math.max(maxY, l.top + height(l));
  }
  return { radius, labels, dirs, minY: minY - MARGIN, height: maxY - minY + 2 * MARGIN };
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  // Measure again once the page's font has loaded, so the label widths are the real ones.
  const [fontsReady, setFontsReady] = useState(false);
  useLayoutEffect(() => {
    let live = true;
    document.fonts?.ready.then(() => { if (live) setFontsReady(true); });
    return () => { live = false; };
  }, []);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setWidth(Math.round(el.clientWidth));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, width, fontsReady };
}

export function SpiderGraph({ entries, chosenIndex, ingredients, list, colour }: {
  entries: Top5Entry[];
  chosenIndex: number;
  ingredients: Ingredient[];
  list: ScoreList | null;
  colour: string;
}) {
  const { ref, width, fontsReady } = useWidth();
  const lang = pageLanguage();
  const texts = ingredients.map(item => t('whyPanel.radarAxis', { name: ingredientName(item, list, true), weight: formatWeight(item.weight) }));
  const geometry = useMemo(() => {
    if (width <= 0) return null;
    // Measure the real text, so a label never runs wider than the room it was given.
    const ctx = document.createElement('canvas').getContext('2d');
    const family = ref.current ? getComputedStyle(ref.current).fontFamily : 'sans-serif';
    if (ctx) ctx.font = `${FONT}px ${family}`;
    const measure: Measure = text => (ctx ? ctx.measureText(text).width : text.length * 6.5) + 1;
    return layout(texts, width, measure);
  }, [texts.join('|'), width, fontsReady]); // eslint-disable-line react-hooks/exhaustive-deps

  const chosen = entries[chosenIndex];
  const description = t('whyPanel.radarDescription', {
    name: chosen.name,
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
      const r = (Math.min(100, Math.max(0, found.score)) / 100) * geometry.radius;
      points.push(`${(geometry.dirs[i].ux * r).toFixed(1)},${(geometry.dirs[i].uy * r).toFixed(1)}`);
    }
    return points.join(' ');
  };

  return (
    <div ref={ref} className="w-full">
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
          {[25, 50, 75, 100].map(level => {
            const r = (level / 100) * geometry.radius;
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
          <text
            x={0}
            y={-(0.5 * geometry.radius) - 3}
            textAnchor="middle"
            fill="#d1d5db"
            stroke="#16181d"
            strokeWidth={3}
            paintOrder="stroke"
            aria-hidden="true"
            data-typical
          >
            {t('whyPanel.radarTypical')}
          </text>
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
          {geometry.labels.map((label, i) => (
            <text key={i} x={label.x} y={label.y} textAnchor={label.anchor} fill="#e5e7eb" aria-hidden="true" data-axis-label>
              {label.lines.map((line, j) => (
                <tspan key={j} x={label.x} dy={j === 0 ? 0 : LINE}>{line}</tspan>
              ))}
            </text>
          ))}
        </svg>
      )}
    </div>
  );
}
