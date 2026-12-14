export type TextParams = Record<string, string | number | null | undefined>;
export function languageOfPath(pathname: string): 'en' | 'es';
export function pageLanguage(): 'en' | 'es';
export function hasText(key: string, language?: string): boolean;
export function tryText(key: string, params?: TextParams, language?: string): string | null;
export function t(key: string, params?: TextParams, language?: string): string;
export function ordinal(n: number, language?: string): string;
