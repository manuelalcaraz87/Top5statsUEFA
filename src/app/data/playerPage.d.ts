export type Category = 'striker' | 'creator' | 'defender' | 'goalkeeper';
export interface MatchRow {
  kickoff: string;
  competition: string;
  views: string[];
  opponent: { name: string; addressName: string };
  home: boolean;
  goalsFor: number;
  goalsAgainst: number;
  minutes: number;
  stats: Record<string, number | boolean | null>;
}
export interface Metric { id: string; kind: 'count' | 'percent'; read: (m: MatchRow) => any }
export interface Bar { match: MatchRow; value: number; num?: number; den?: number; running: number }
export const VIEWS: string[];
export const STAT_KEYS: Record<Category, string[]>;
export const TAB_OF_CATEGORY: Record<Category, 'strikers' | 'creators' | 'defenders' | 'goalkeepers'>;
export const METRICS: Record<Category, Metric[]>;
export const TABLE_METRICS: Record<Category, string[]>;
export function leagueCodeOfView(view: string): string | null;
export function viewSlug(view: string): string;
export function viewFromParam(param: string | null, available: string[]): string;
export function mainCategory(position: string | null): Category;
export function metricsFor(category: Category): Metric[];
export function matchesOfView(matches: MatchRow[], view: string): MatchRow[];
export function buildSeries(matches: MatchRow[], metric: Metric): { kind: 'count' | 'percent'; bars: Bar[]; total: number | null; skipped: number };
export function dayMs(day: string): number;
export interface StepPoint { t: number; score: number }
export function stepSeries(history: [string, number | null][], lastDay?: string): { segments: { points: StepPoint[]; until: number }[]; points: StepPoint[]; start: number; end: number };
export function monthStarts(start: number, end: number): number[];
export function threeLetterCode(name: string): string;
export function darken(hex: string, factor: number): string;
