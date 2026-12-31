import type { ScoreCategory, ScoreList } from '../services/scoresService';

export const MOVERS_FILE: string;
export const MOVERS_TOP: number;
export const MOVERS_PER_SIDE: number;
export const ROUND_DAYS: number;
export const MOVERS_CATEGORIES: ScoreCategory[];
export const MOVERS_VIEWS: ScoreList[];
export interface Mover { name: string; addressName: string; club: string | null; rank: number; before: number }
export interface Movers { rises: Mover[]; falls: Mover[] }
export interface MoversRound { from: string; to: string; categories: Partial<Record<ScoreCategory, Movers>> }
export interface MoversFile { v: 1; generatedAt: string; views: Partial<Record<ScoreList, MoversRound>> }
export function roundWindow(kickoffs: string[]): { from: string; to: string } | null;
export function scoreOn(history: [string, number | null][] | undefined, day: string): number | null;
export function moversOf(
  entries: { name: string; addressName: string; club?: string; rank: number }[],
  before: Map<string, number>,
  played: (entry: { addressName: string }) => boolean,
): Movers | null;
export function deriveMovers(data: unknown): MoversFile;
export function moversNote(language: string, round: { from: string; to: string }, textOf: (key: string, values: Record<string, string>) => string): string;
