import { SERIES_STYLES, type SeriesStyle } from '../../data/compare.mjs';

// How one chosen name is drawn: its colour, its line style and its marker shape. The three together mean a name
// can be told apart without colour. Used by the spider graph, the history chart, the legend and the headers.

export function seriesStyle(index: number): SeriesStyle {
  return SERIES_STYLES[index % SERIES_STYLES.length];
}

/** The points of a marker shape centred at (cx, cy) with size r, as an SVG path. */
export function markerPath(shape: SeriesStyle['marker'], cx: number, cy: number, r: number): string {
  switch (shape) {
    case 'square': return `M${cx - r} ${cy - r}h${2 * r}v${2 * r}h${-2 * r}z`;
    case 'triangle': return `M${cx} ${cy - r * 1.15}L${cx + r * 1.1} ${cy + r * 0.85}L${cx - r * 1.1} ${cy + r * 0.85}z`;
    case 'triangle-down': return `M${cx} ${cy + r * 1.15}L${cx + r * 1.1} ${cy - r * 0.85}L${cx - r * 1.1} ${cy - r * 0.85}z`;
    case 'diamond': return `M${cx} ${cy - r * 1.25}L${cx + r * 1.25} ${cy}L${cx} ${cy + r * 1.25}L${cx - r * 1.25} ${cy}z`;
    default: return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
  }
}

/** A marker inside an SVG. */
export function Marker({ style, x, y, r = 3.5 }: { style: SeriesStyle; x: number; y: number; r?: number }) {
  return <path d={markerPath(style.marker, x, y, r)} fill={style.colour} stroke="#0d0d0d" strokeWidth={1} />;
}

/** A short sample of a name's line with its marker, for legends and headers. Decorative: the name is always beside it as text. */
export function LineSample({ style, width = 34 }: { style: SeriesStyle; width?: number }) {
  return (
    <svg aria-hidden="true" width={width} height={14} className="shrink-0">
      <line x1={1} x2={width - 1} y1={7} y2={7} stroke={style.colour} strokeWidth={2.4} strokeDasharray={style.dash || undefined} strokeLinecap="butt" />
      <Marker style={style} x={width / 2} y={7} r={3.5} />
    </svg>
  );
}
