export const CARD_KEYS: Record<string, string[]>;
export const CATEGORY_OF_TAB_ID: Record<string, string>;
export const WHY_KEY: Record<string, string>;
export const LOWER_IS_BETTER: Set<string>;
export function statKind(key: string): 'count' | 'percent' | 'rate';
export function cardStatKeys(category: string, stats: Record<string, unknown> | null | undefined): string[];
export function formatStatValue(key: string, value: unknown, label: string, fixed: (n: number, digits: number) => string, grouped?: (n: number) => string): string;
export function whyStatKey(ingredientKey: string): string | null;
