// A league's name in small grey text, where a list mixes competitions. Names only: no codes, logos, drawings or colours.

import { hasText, t } from '../text/text.mjs';

/** `league` is the league code (la-liga, epl, serie-a, bundesliga, ligue-1, ucl). */
export function LeagueBadge({ league }: { league: string; size?: number }) {
  if (!hasText(`leagues.${league}.name`)) return null;
  return <span className="text-xs text-[#a9b5c6]">{t(`leagues.${league}.name`)}</span>;
}
