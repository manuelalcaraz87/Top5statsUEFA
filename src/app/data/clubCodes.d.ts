export const FIXED_CLUB_CODES: Record<number, [addressName: string, code: string]>;
export function codeFromName(name: string): string;
export function clubCode(club: { id?: number | null; addressName?: string | null; name: string }): string;
