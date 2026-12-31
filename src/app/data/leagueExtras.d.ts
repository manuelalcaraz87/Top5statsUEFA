import type { ScoreCategory } from '../services/scoresService';

export const RACE_TOP: number;
export function raceHistory(file: unknown, category: ScoreCategory, view: string): [string, number | null][];
export function raceRows(histories: [string, number | null][][]): { day: string; scores: (number | null)[] }[];
