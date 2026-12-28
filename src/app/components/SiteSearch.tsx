// "Find a player or club": the search box at the top of every page. It reads the compare index (one small file of the site's
// own, made at build time), and only once the box is first used. Accents and case do not matter and the nicknames of
// data/searchNames.mjs count. At most eight suggestions, each with club and role; choosing one opens its page in this language.
// It is a combobox: the arrow keys move, Enter chooses (the first suggestion when none is marked), Escape closes.
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { entityPath } from '../data/addresses.mjs';
import { CATEGORY_OF_TAB, VIEWS } from '../data/playerPage.mjs';
import { rolesInView, searchEntries } from '../data/compare.mjs';
import { loadCompareIndex, type CompareIndex } from '../services/compareData';
import { t } from '../text/text.mjs';

const SHOWN = 8;
const TAB_OF_ROLE = Object.fromEntries(Object.entries(CATEGORY_OF_TAB).map(([tab, role]) => [role, tab]));

interface Suggestion { kind: 'player' | 'club'; addressName: string; name: string; detail: string }

/** A player's roles: those of the all-competitions view, or of any competition when he has none there. */
function rolesOfEntry(entry: CompareIndex['players'][number]): string[] {
  const overall = rolesInView(entry, 'overall');
  return overall.length ? overall : [...new Set(VIEWS.flatMap(view => rolesInView(entry, view)))];
}

function suggestionsFor(index: CompareIndex, query: string): Suggestion[] {
  const all = [
    ...index.players.map(p => ({ ...p, kind: 'player' as const })),
    ...index.clubs.map(c => ({ ...c, kind: 'club' as const, currentlyRanked: true })),
  ];
  return searchEntries(all, query, { limit: SHOWN }).map(entry => {
    if (entry.kind === 'club') return { kind: entry.kind, addressName: entry.addressName, name: entry.name, detail: t('header.clubRole') };
    const roles = rolesOfEntry(entry).map(role => t(`categories.${TAB_OF_ROLE[role]}.leaderLabel`)).join(t('common.listSeparator'));
    const club = entry.club ?? '';
    return { kind: entry.kind, addressName: entry.addressName, name: entry.name, detail: club && roles ? t('comparePage.search.detail', { club, role: roles }) : club || roles };
  });
}

export function SiteSearch() {
  const id = useId();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [used, setUsed] = useState(false);
  const [index, setIndex] = useState<CompareIndex | null | undefined>(undefined); // undefined: not read yet; null: could not be read

  useEffect(() => {
    if (!used) return;
    let live = true;
    loadCompareIndex().then(value => live && setIndex(value));
    return () => { live = false; };
  }, [used]);

  // A new page: the box is empty again.
  useEffect(() => { setQuery(''); setOpen(false); setActive(-1); }, [pathname]);

  const trimmed = query.trim();
  const wanted = trimmed.length >= 2;
  const items = useMemo(() => (wanted && index ? suggestionsFor(index, trimmed) : []), [index, trimmed, wanted]);
  const listOpen = open && wanted;
  useEffect(() => { setActive(-1); }, [trimmed]);

  const status = !listOpen ? ''
    : index === undefined ? t('comparePage.search.searching')
    : index === null ? t('common.noCurrentData')
    : items.length === 0 ? t('comparePage.search.none', { query: trimmed })
    : t('comparePage.search.count', { count: items.length });

  const pick = (item: Suggestion) => {
    setQuery('');
    setOpen(false);
    inputRef.current?.blur();
    navigate(entityPath(item.kind, item.addressName));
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
      const item = items[active < 0 ? 0 : active];
      if (listOpen && item) { e.preventDefault(); pick(item); }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (listOpen) { setOpen(false); setActive(-1); } else setQuery('');
    }
  };

  return (
    <div className="relative min-w-0 flex-1" data-site-search>
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-label={t('header.search')}
        aria-expanded={listOpen && items.length > 0}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={listOpen && active >= 0 ? `${id}-option-${active}` : undefined}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        placeholder={t('header.search')}
        value={query}
        onChange={e => { setQuery(e.target.value); setOpen(true); setUsed(true); }}
        onFocus={() => { setOpen(true); setUsed(true); }}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="t5-input"
      />
      {/* Always there, so a screen reader hears it change; drawn inside the drop-down when there is nothing to list. */}
      <p role="status" aria-live="polite" className={listOpen && items.length === 0 ? 't5-popover absolute left-0 right-0 top-[50px] z-40 px-4 py-3 text-sm text-[#c3cedb]' : 'sr-only'}>{status}</p>
      {/* The list is wider than a narrow box: it spans from the box's left edge, never past the screen. */}
      <ul
        id={`${id}-list`}
        role="listbox"
        aria-label={t('header.search')}
        hidden={!(listOpen && items.length > 0)}
        className="t5-popover absolute left-0 top-[50px] z-40 w-[min(360px,calc(100vw-28px))] p-1.5"
      >
        {listOpen && items.map((item, i) => (
          <li
            key={`${item.kind}:${item.addressName}`}
            id={`${id}-option-${i}`}
            role="option"
            aria-selected={i === active}
            // The box keeps focus: a mouse press must not blur it before the click is read.
            onMouseDown={e => e.preventDefault()}
            onClick={() => pick(item)}
            onMouseMove={() => setActive(i)}
            className={`flex min-h-[44px] cursor-pointer flex-col justify-center rounded-xl px-3 py-1.5 ${i === active ? 'bg-white/10' : ''}`}
          >
            <span className="break-words text-sm font-semibold text-[#f1f5f9]">{item.name}</span>
            <span className="break-words text-xs text-[#a9b5c6]">{item.detail}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
