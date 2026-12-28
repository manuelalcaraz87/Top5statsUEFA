// Neutral placeholder badge: the same plain shield and slate/grey colours for
// every club, with a short text code. No real crests, logos or club colours.
import { clubCode } from '../data/clubCodes.mjs';

const SHIELD = 'M24,2 L44,9 L44,27 Q44,42 24,47 Q4,42 4,27 L4,9 Z';
const FILL = '#334155';   // slate-700
const BORDER = '#64748B'; // slate-500
const TEXT = '#F1F5F9';   // slate-100

export function ClubCrest({ club, addressName, size = 32 }: { club: string; addressName?: string | null; size?: number }) {
  const code = clubCode({ addressName, name: club });
  const fontSize = code.length >= 3 ? 12 : 15;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={club}
      style={{ flexShrink: 0, display: 'block' }}
    >
      <path d={SHIELD} fill={FILL} stroke={BORDER} strokeWidth="2" />
      <text
        x="24"
        y="25"
        textAnchor="middle"
        dominantBaseline="middle"
        fill={TEXT}
        fontSize={fontSize}
        fontWeight="700"
        fontFamily="Arial, Helvetica, sans-serif"
      >
        {code}
      </text>
    </svg>
  );
}
