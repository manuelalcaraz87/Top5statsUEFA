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
export function searchEntries<T extends { addressName: string; name: string; currentlyRanked?: boolean; score?: number }>(entries: T[], query: string, options?: { exclude?: string[]; limit?: number }): T[];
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
export interface CompareRow { id: string; section: 'card' | 'value' | 'score'; key: string; fewerIsBetter: boolean;
 marked: boolean; values: (number | string | null)[]; best: boolean[] }
export function compareRows(category: CompareCategory, columns: CompareColumn[], options: { v31: boolean; display?: (score: number, max?: number) => number }): CompareRow[];
export function sharedIngredients(columns: CompareColumn[]): Ingredient[];
export interface SeriesStyle { colour: string; dash: string; marker: 'circle' | 'square' | 'triangle' | 'diamond' | 'triangle-down' }
export const SERIES_STYLES: SeriesStyle[];

export const COMPARE_TOP_FILE: string;
export const COMPARE_INDEX_FILE: string;
export const TOP_COUNT: number;
export const ROLE_BIT: Record<'striker' | 'creator' | 'defender' | 'goalkeeper', number>;
export type CompareTop = Partial<Record<CompareCategory, Record<string, string[]>>>;
export function deriveCompareTop(scores: unknown): { v: 1; rulesVersion: string | null; top: CompareTop };
export function decodeCompareTop(json: unknown): CompareTop | null;
export function deriveCompareIndex(input: { players: { currentlyRanked?: boolean; file: any }[]; clubs: any[] }): { v: 1; k: string[]; p: [string, string, number, string, 0 | 1][]; c: [string, string, number][] };
export interface DecodedPlayer { addressName: string; name: string; club: string; roles: string; currentlyRanked: boolean; score: number }
export interface DecodedClub { addressName: string; name: string; competitions: number; score: number }
export function decodeCompareIndex(json: unknown): { players: DecodedPlayer[]; clubs: DecodedClub[] } | null;
export function playerFits(entry: DecodedPlayer, category: CompareCategory, view: string): boolean;
export function clubFits(entry: DecodedClub, view: string): boolean;
export function rolesInView(entry: DecodedPlayer, view: string): string[];
export type DuelLead = 'a' | 'b' | 'tie' | 'none';
export function duelLead(values: (number | string | null)[], texts: string[], fewerIsBetter?: boolean): DuelLead;
