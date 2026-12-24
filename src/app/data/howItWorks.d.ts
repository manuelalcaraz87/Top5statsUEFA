export interface HowItWorksWeight { key: string; weight: number }
export interface HowItWorksFile { rulesVersion: string | null; categories: Record<string, Record<string, HowItWorksWeight[]>> }
export const HOW_IT_WORKS_FILE: string;
export const FILE_CATEGORIES: string[];
export const PAGE_CATEGORIES: { id: 'clubs' | 'strikers' | 'creators' | 'defenders' | 'goalkeepers'; file: string }[];
export function deriveHowItWorks(scores: unknown): HowItWorksFile;
export function weightsFor(file: HowItWorksFile | null | undefined, category: string, list?: string): HowItWorksWeight[] | null;
