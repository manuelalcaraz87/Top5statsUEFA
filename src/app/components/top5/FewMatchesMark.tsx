import { useEffect, useId, useRef, useState } from 'react';
import { t } from '../../text/text.mjs';

// The small "Few matches" mark beside a Champions League score (rules v3.0).
// It is a label only: it never changes a score or a rank. It is a real button
// with its own words, so a screen reader reads it and a keyboard can reach it;
// the explanation opens on hover, focus or a tap, and closes on Escape,
// scrolling or touching anywhere else. The explanation is also always present
// for screen readers (linked with aria-describedby).

export function FewMatchesMark({ subject }: { subject: 'player' | 'club' }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0, width: 240 });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const describedBy = useId();
  const explanation = t(subject === 'club' ? 'fewMatches.tooltipClub' : 'fewMatches.tooltipPlayer');

  const show = () => {
    const rect = buttonRef.current?.firstElementChild?.getBoundingClientRect();
    if (rect) {
      const width = Math.min(240, window.innerWidth - 16);
      const left = Math.max(8, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - 8));
      setPos({ top: rect.bottom + 6, left, width });
    }
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus({ preventScroll: true });
      }
    };
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!buttonRef.current?.contains(target) && !popRef.current?.contains(target)) setOpen(false);
    };
    const close = () => setOpen(false);
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  return (
    <span data-few-matches data-keep-choice className="inline-flex">
      <button
        ref={buttonRef}
        type="button"
        aria-describedby={describedBy}
        aria-expanded={open}
        onClick={show}
        onMouseEnter={show}
        onMouseLeave={() => setOpen(false)}
        onFocus={show}
        onBlur={() => setOpen(false)}
        // On a phone the button is 44 px tall, with margins that give the room back: what is drawn is the small label.
        className="group/few relative inline-flex items-center justify-center before:absolute before:-inset-x-2 before:-inset-y-3.5 before:content-[''] max-[700px]:-my-[15px] max-[700px]:min-h-11 max-[700px]:min-w-11 max-[700px]:before:hidden"
      >
        <span className="inline-flex items-center whitespace-nowrap rounded-full border border-gray-500 px-1.5 py-px text-[10px] font-semibold leading-tight text-gray-200 group-hover/few:border-gray-300 group-hover/few:text-white">{t('fewMatches.mark')}</span>
      </button>
      <span id={describedBy} className="sr-only">{explanation}</span>
      {open && (
        <div
          ref={popRef}
          role="tooltip"
          aria-hidden="true"
          style={{ position: 'fixed', top: pos.top, left: pos.left, width: pos.width }}
          className="t5-popover z-50 whitespace-normal p-2.5 text-left text-xs font-normal normal-case leading-snug tracking-normal text-gray-200 shadow-lg"
        >
          {explanation}
        </div>
      )}
    </span>
  );
}
