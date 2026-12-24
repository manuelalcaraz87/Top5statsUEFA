import type { Language } from './addresses.mjs';
import type { Ingredient } from '../services/scoresService';

export type CompareCategory = 'clubs' | 'strikers' | 'creators' | 'defenders' | 'goalkeepers';
export interface CompareSelection { category: CompareCategory; view: string; names: string[] }
export const COMPARE_CATEGORIES: CompareCategory[];
export const DEFAULT_CATEGORY: CompareCategory;
export const MIN_NAMES: number;
export const MAX_NAMES: number;
export const MAX_PARSED_NAMES: number;
export function kindOfCategory(category: CompareCategory): 'club' | 'player';
export function compareView(word: string | null): string;
export function compareViewWord(view: string): string;
export function parseCompareSearch(search: string): CompareSelection;
export function writeCompareSearch(selection: CompareSelection): string;
export function compareLink(selection: CompareSelection, language?: Language): { pathname: string; search: string };
export function compareHref(selection: CompareSelection, language?: Language): string;
export function normaliseName(text: string): string;
export function matchScore(name: string, query: string): number;
export function searchEntries<T extends { addressName: string; name: string; currentlyRanked?: boolean }>(entries: T[], query: string, options?: { exclude?: string[]; limit?: number }): T[];
export function canCompare(file: unknown, category: CompareCategory): boolean;
export function validNames(names: string[], category: CompareCategory, known: Set<string>, files: Record<string, unknown>): string[];
export function mixedRules(files: ({ rulesVersion?: string } | null | undefined)[]): boolean;

export interface CompareColumn {
  addressName: string;
  name: string;
  rulesVersion: string | null;
  club: string | null;
  clubAddressName: string | null;
  competition: string | null;
  state: 'ranked' | 'notRanked' | 'none';
  rank: number | null;
  score: number | null;
  asOf: string | null;
  stats: Record<string, string | number | null>;
  ingredients: Ingredient[];
  ingredientMax: number | undefined;
  history: [string, number | null][];
  fewMatches: boolean;
}
export function columnOf(file: any, category: CompareCategory, view: string): CompareColumn;
export const FEWER_IS_BETTER: Set<string>;
export const FEWER_IS_BETTER_INGREDIENTS: Set<string>;
export function markBest(values: (number | string | null)[], fewerIsBetter?: boolean): boolean[];
export interface CompareRow { id: string; section: 'card' | 'value' | 'score'; key: string; fewerIsBetter: boolean; values: (number | string | null)[]; best: boolean[] }
export function compareRows(category: CompareCategory, columns: CompareColumn[], options: { v31: boolean; display?: (score: number, max?: number) => number }): CompareRow[];
export function sharedIngredients(columns: CompareColumn[]): Ingredient[];
export interface SeriesStyle { colour: string; dash: string; marker: 'circle' | 'square' | 'triangle' | 'diamond' }
export const SERIES_STYLES: SeriesStyle[];
