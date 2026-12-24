import { useEffect, useId, useMemo, useState, type KeyboardEvent, type RefObject } from 'react';
import { canCompare, kindOfCategory, searchEntries, type CompareCategory } from '../../data/compare.mjs';
import { loadPlayer } from '../../services/playerData';
import { t } from '../../text/text.mjs';
import { CATEGORIES } from '../top5/top5Data';

// The search box: finds players or clubs by name (no accents, no case) in the index loaded for this page, and
// offers at most eight. A player is offered only if his own page file has an entry for the chosen role, so the
// first matches' files are read (a few small files, kept for ten minutes) before the list is shown.
// It is a combobox: the arrow keys move through the suggestions, Enter chooses, Escape closes, and a polite
// message says how many there are.

const SHOWN = 8;
const BATCH = 8;
const MAX_FILES = 48;

interface Suggestion { addressName: string; name: string; club: string }
/** An entry of either index: the compare index also knows the club of a player. */
export interface SearchEntry { addressName: string; name: string; club?: string; currentlyRanked?: boolean }

export function CompareSearch({ category, view, entries, verified, exclude, full, onPick, inputRef }: {
  category: CompareCategory;
  /** The competition being compared (part of what makes a search result current). */
  view: string;
  entries: SearchEntry[];
  /** True when every entry already fits the category and competition (from the compare index): no file is read to check. */
  verified: boolean;
  /** Address names already chosen. */
  exclude: string[];
  full: boolean;
  onPick: (addressName: string, name: string) => void;
  inputRef: RefObject<HTMLInputElement | null>;
}) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [found, setFound] = useState<{ key: string; items: Suggestion[] } | null>(null);
  const kind = kindOfCategory(category);
  const trimmed = query.trim();
  const excludeKey = exclude.join(',');
  const searchKey = `${category}|${view}|${verified}|${trimmed}|${excludeKey}|${entries.length}`;
  const wanted = trimmed.length >= 2 && !full && entries.length > 0;

  useEffect(() => {
    if (!wanted) return;
    let live = true;
    const timer = window.setTimeout(async () => {
      const matches = searchEntries(entries, trimmed, { exclude: excludeKey ? excludeKey.split(',') : [], limit: MAX_FILES });
      const items: Suggestion[] = [];
      if (kind === 'club' || verified) {
        for (const m of matches.slice(0, SHOWN)) items.push({ addressName: m.addressName, name: m.name, club: m.club ?? '' });
      } else {
        for (let i = 0; i < matches.length && items.length < SHOWN; i += BATCH) {
          const batch = matches.slice(i, i + BATCH);
          const loaded = await Promise.allSettled(batch.map(m => loadPlayer(m.addressName)));
          if (!live) return;
          loaded.forEach((result, j) => {
            if (result.status === 'fulfilled' && canCompare(result.value, category) && items.length < SHOWN) {
              items.push({ addressName: batch[j].addressName, name: batch[j].name, club: result.value.club?.name ?? batch[j].club ?? '' });
            }
          });
        }
      }
      if (live) setFound({ key: searchKey, items });
    }, 150);
    return () => { live = false; window.clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchKey, wanted]);

  const settled = wanted && found?.key === searchKey;
  const items = useMemo(() => (settled ? found!.items : []), [settled, found]);
  const listOpen = open && wanted;
  const optionId = (i: number) => `${id}-option-${i}`;
  const roleLabel = CATEGORIES[category].leaderLabel;

  useEffect(() => { setActive(-1); }, [searchKey]);

  const status = full
    ? t('comparePage.search.full')
    : !wanted ? ''
    : !settled ? t('comparePage.search.searching')
    : items.length === 0 ? t('comparePage.search.none', { query: trimmed })
    : t('comparePage.search.count', { count: items.length });

  const pick = (item: Suggestion) => {
    onPick(item.addressName, item.name);
    setQuery('');
    setOpen(false);
    setActive(-1);
    inputRef.current?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!wanted) return;
      e.preventDefault();
      setOpen(true);
      if (items.length === 0) return;
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive(a => (a < 0 ? (step === 1 ? 0 : items.length - 1) : (a + step + items.length) % items.length));
    } else if (e.key === 'Enter') {
      if (listOpen && active >= 0 && items[active]) { e.preventDefault(); pick(items[active]); }
    } else if (e.key === 'Escape') {
      if (listOpen) { e.preventDefault(); setOpen(false); setActive(-1); } else if (query) setQuery('');
    }
  };

  return (
    <div className="relative">
      <label htmlFor={`${id}-input`} className="mb-1 block text-xs font-semibold text-gray-300">{t('comparePage.search.label')}</label>
      <input
        ref={inputRef}
        id={`${id}-input`}
        type="text"
        role="combobox"
        aria-expanded={listOpen}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={listOpen && active >= 0 ? optionId(active) : undefined}
        aria-describedby={`${id}-status`}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        disabled={full}
        value={query}
        placeholder={t('comparePage.search.placeholder')}
        onChange={e => { setQuery(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="block min-h-[44px] w-full rounded-lg border border-[#3a3d46] bg-[#0f1115] px-3 text-base text-white placeholder:text-gray-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 disabled:opacity-60"
      />
      <p id={`${id}-status`} role="status" aria-live="polite" className={full || (listOpen && (!settled || items.length === 0)) ? 'mt-1 text-xs text-gray-300' : 'sr-only'}>{status}</p>
      {listOpen && items.length > 0 && (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label={t('comparePage.search.label')}
          className="absolute left-0 right-0 z-30 mt-1 max-h-[26rem] overflow-y-auto rounded-lg border border-[#3a3d46] bg-[#16181d] py-1 shadow-xl"
        >
          {items.map((item, i) => (
            <li
              key={item.addressName}
              id={optionId(i)}
              role="option"
              aria-selected={i === active}
              // The input keeps focus: a mouse press must not blur it before the click is read.
              onMouseDown={e => e.preventDefault()}
              onClick={() => pick(item)}
              onMouseMove={() => setActive(i)}
              className={`flex min-h-[44px] cursor-pointer flex-col justify-center px-3 py-1.5 ${i === active ? 'bg-white/10' : ''}`}
            >
              <span className="text-sm font-semibold text-white">{item.name}</span>
              <span className="text-xs text-gray-300">{kind === 'club' ? roleLabel : t('comparePage.search.detail', { club: item.club, role: roleLabel })}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
