import type { ScoreCategory, ScoreEntry, ScoreList, ScoresFile } from '../services/scoresService';

export const MOVERS_TOP: number;
export const MOVERS_PER_SIDE: number;
export const ROUND_DAYS: number;
export const RACE_TOP: number;
export interface Mover { entry: ScoreEntry; rank: number; before: number; places: number }
export interface Movers { rises: Mover[]; falls: Mover[] }
export function newestKickoff(entries: ScoreEntry[]): number | null;
export function moversOf(list: ScoreEntry[], options: { players: boolean; newest: number | null }): Movers | null;
export function moversFromFile(scores: ScoresFile | null, category: ScoreCategory, view: ScoreList): (Movers & { through: string }) | null;
export function raceHistory(file: unknown, category: ScoreCategory, view: string): [string, number | null][];
export function raceRows(histories: [string, number | null][][]): { day: string; scores: (number | null)[] }[];
