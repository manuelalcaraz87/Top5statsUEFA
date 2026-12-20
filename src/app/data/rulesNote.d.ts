export const RULES_UPDATED_ON: string;
export const RULES_V30_UPDATED_ON: string;
export function noteDayFor(rules: string): string;
export const NOTE_DAYS: number;
export function noteDay(value: string): Date | null;
export function noteIsDue(value: string, now?: Date): boolean;
