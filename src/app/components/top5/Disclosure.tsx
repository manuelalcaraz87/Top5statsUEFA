import { useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';

/**
 * A button that opens and closes a table under it. The table is always in the page (a closed <details>, which search engines
 * and find-in-page read), never created only after a tap. The button is the <summary>; it tells screen readers whether
 * the table is open. Opening and closing never move the visitor: the button keeps its place on the screen, and the
 * page makes up for any change in its own height above it.
 */
export function Disclosure({ label, children, name }: {
  /** The button's words, which change with the state. */
  label: (open: boolean) => string;
  children: ReactNode;
  /** Names this disclosure for the tests ("top-list", "clubs-table"). */
  name: string;
}) {
  const [open, setOpen] = useState(false);
  const summary = useRef<HTMLElement>(null);
  // Where the button was on the screen just before it changed, to put it back there afterwards.
  const top = useRef<number | null>(null);

  const toggle = (e: MouseEvent) => {
    e.preventDefault(); // the state is ours, not the browser's
    top.current = summary.current?.getBoundingClientRect().top ?? null;
    setOpen(o => !o);
  };

  useLayoutEffect(() => {
    if (top.current === null || !summary.current) return;
    const moved = summary.current.getBoundingClientRect().top - top.current;
    top.current = null;
    if (Math.abs(moved) >= 1) window.scrollBy({ top: moved, behavior: 'instant' });
  }, [open]);

  return (
    <details open={open} data-disclosure={name} className="mt-4">
      <summary
        ref={summary}
        role="button"
        aria-expanded={open}
        onClick={toggle}
        data-disclosure-button
        className="inline-flex min-h-[44px] cursor-pointer list-none items-center justify-center gap-2 rounded-lg border border-[#3a3d46] bg-[#16181d] px-4 text-sm font-semibold text-white hover:bg-[#1b1e24] focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 [&::-webkit-details-marker]:hidden"
      >
        {label(open)}
      </summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}
