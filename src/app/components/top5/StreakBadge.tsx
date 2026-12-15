import { Flame } from 'lucide-react';
import { t } from '../../text/text.mjs';

/** A small pill for a current streak. Shows nothing when there is no badge. */
export function StreakBadge({ badge, colour }: { badge: { label: string; detail: string } | null; colour: string }) {
  if (!badge) return null;
  return (
    <span
      title={badge.detail}
      className="relative inline-flex max-w-full items-center rounded-xl border border-[#2a2a2a] px-2 py-0.5 text-[11px] font-semibold leading-tight text-[#f1f5f9]"
      style={{ fontFamily: 'Inter, sans-serif' }}
    >
      {/* The flame sits in the first line's indent, so a long label's second line gets the full width. */}
      {/* The empty span holds the flame's place, so the pill lines up with its surroundings as before. */}
      <span aria-hidden="true" className="h-3 w-0 shrink-0" />
      <Flame size={12} color={colour} aria-hidden="true" className="absolute left-2 top-[2.875px]" />
      <span className="min-w-0 indent-4" aria-hidden="true">{badge.label}</span>
      <span className="sr-only">{t('streakBadge.spoken', { label: badge.label, detail: badge.detail })}</span>
    </span>
  );
}
