import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import {
  MAX_NAMES, MIN_NAMES, COMPARE_CATEGORIES, clubFits, columnOf, kindOfCategory, mixedRules, parseCompareSearch, playerFits, validNames, writeCompareSearch,
  type CompareCategory,
} from '../../data/compare.mjs';
import { VIEWS } from '../../data/playerPage.mjs';
import { useCompareDerived } from '../../services/compareData';
import { loadClub, loadClubsIndex, loadPlayer, loadPlayersIndex, useLoaded } from '../../services/playerData';
import { isV31, rulesVersionOfPageFile } from '../../services/scoresService';
import { t } from '../../text/text.mjs';
import { LoadError, NoCurrentData } from '../NoCurrentData';
import { CARD, viewName } from '../player/PageParts';
import { withAlpha } from '../top5/categoryColours';
import { CATEGORIES, type CategoryId } from '../top5/top5Data';
import { CompareChart } from './CompareChart';
import { CompareDuel } from './CompareDuel';
import { CompareHeader, CompareSpider, CompareTable, CopyLink, Legend, type Chosen } from './CompareParts';
import { CompareSearch, type SearchEntry } from './CompareSearch';
import { LineSample, seriesStyle } from './series';

// The compare page: two to four players or clubs side by side. What is chosen lives in the address (see
// data/compare.mjs), so a comparison can be shared. All numbers come from each chosen name's own page file
// under /data/ and from the one index this page needs; scores.json is never read here.

type FileResult = { state: 'ready'; data: any } | { state: 'notFound' } | { state: 'error' };

/** Reads the page file of every address name asked for, each once (the loader keeps them for ten minutes). */
function useFiles(kind: 'player' | 'club', names: string[], attempt: number) {
  // `names` are only those the index lists: a name it does not list is never asked for.
  const [results, setResults] = useState<Record<string, FileResult>>({});
  const key = (name: string) => `${attempt}:${kind}:${name}`;
  const wanted = names.join(',');
  useEffect(() => {
    let live = true;
    for (const name of wanted ? wanted.split(',') : []) {
      (kind === 'club' ? loadClub : loadPlayer)(name).then(
        data => live && setResults(r => ({ ...r, [key(name)]: { state: 'ready', data } })),
        (err: { status?: number }) => live && setResults(r => ({ ...r, [key(name)]: { state: 'error' } })), // a name the index lists always has a file: a missing one is a failed load, not a page that does not exist
      );
    }
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, wanted, attempt]);
  return {
    files: Object.fromEntries(names.flatMap(n => (results[key(n)]?.state === 'ready' ? [[n, (results[key(n)] as { data: any }).data]] : []))) as Record<string, any>,
    pending: names.some(n => !results[key(n)]),
    failed: names.some(n => results[key(n)]?.state === 'error'),
  };
}

export function ComparePage() {
  const [attempt, setAttempt] = useState(0);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { category, view, names } = useMemo(() => parseCompareSearch(params.toString()), [params]);
  const kind = kindOfCategory(category);
  // The compare index (made at build time) tells which names fit which category and competition. Without it the page reads the two
  // plain indexes and checks a name by reading its file, as it did before the compare index existed.
  const derived = useCompareDerived();
  const source = derived.state === 'loading' ? 'wait' : derived.index ? 'derived' : 'legacy';
  const legacy = useLoaded(
    `compare-index:${kind}:${source}`,
    source === 'legacy' ? (kind === 'club' ? loadClubsIndex : loadPlayersIndex) : () => new Promise<never>(() => {}),
    attempt,
  );
  const indexState: 'loading' | 'ready' | 'error' = source === 'derived' ? 'ready' : source === 'wait' || legacy.state === 'loading' ? 'loading' : legacy.state === 'ready' ? 'ready' : 'error';
  const entries: (SearchEntry & { roles?: string; competitions?: number })[] = useMemo(() => {
    if (source === 'derived' && derived.state === 'ready' && derived.index) return kind === 'club' ? derived.index.clubs : derived.index.players;
    if (source === 'legacy' && legacy.state === 'ready') return 'clubs' in legacy.data ? legacy.data.clubs : legacy.data.players;
    return [];
  }, [source, kind, derived, legacy]);
  const known = useMemo(() => new Set(entries.map(e => e.addressName)), [entries]);
  // Names that fit the chosen category and competition: from the compare index, no file needed.
  const searchable = useMemo(
    () => (source !== 'derived' ? entries : entries.filter(e => (kind === 'club' ? clubFits(e as any, view) : playerFits(e as any, category, view)))),
    [source, entries, kind, category, view],
  );
  const { files, pending, failed } = useFiles(kind, indexState === 'ready' ? names.filter(n => known.has(n)) : [], attempt);
  const topList = (derived.state === 'ready' && derived.top?.[category]?.[view]) || [];
  const searchInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');

  const valid = useMemo(() => (indexState === 'ready' ? validNames(names, category, known, files) : []), [indexState, names, category, known, files]);
  const nameOf = (addressName: string): string => files[addressName]?.name ?? addressName;

  const go = (next: { category: CompareCategory; view: string; names: string[] }) =>
    navigate({ search: writeCompareSearch(next) }, { replace: true });

  // Names that are unknown, not valid for the category or beyond the fourth are dropped from the address once everything has loaded.
  const settled = indexState === 'ready' && !pending && !failed;
  useEffect(() => {
    if (settled && valid.join(',') !== names.join(',')) go({ category, view, names: valid });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settled, valid.join(','), names.join(',')]);

  // After removing the name that filled the box, the cursor goes back to the search.
  const refocus = useRef(false);
  useEffect(() => {
    if (refocus.current && valid.length < MAX_NAMES) { refocus.current = false; searchInput.current?.focus(); }
  }, [valid.length]);

  const chosen: Chosen[] = valid.map((addressName, i) => ({ index: i, file: files[addressName], column: columnOf(files[addressName], category, view) }));
  const mixed = mixedRules(chosen.map(c => c.file));
  const v31 = chosen.length > 0 && chosen.every(c => isV31(rulesVersionOfPageFile(c.file)));
  const cat = CATEGORIES[category as CategoryId];

  const drawn = useRef(false); // set below; every hook comes before the early return

  if (indexState === 'error' || failed) return <LoadError onRetry={() => setAttempt(a => a + 1)} />;

  const choose = (button: string, on: boolean, colour?: string) => ({
    'aria-pressed': on,
    // A category is a key filled with its colour; a competition is a pill.
    className: colour ? 't5-key text-display' : 't5-pill',
    style: colour ? ({ '--key': colour } as CSSProperties) : undefined,
    'data-choice': button,
  });

  // On a first load nothing that depends on the names is drawn until every file has been read: drawn one file at a time,
  // the page would be rebuilt under the reader (two names are even laid out differently from four). Once a comparison is
  // up, it stays while another name's file is read.
  if (chosen.length < MIN_NAMES) drawn.current = false;
  const ready = !pending || drawn.current;
  const listed = ready ? valid : [];
  const showComparison = ready && chosen.length >= MIN_NAMES && !mixed;
  if (showComparison) drawn.current = true;
  const withData = chosen.filter(c => c.column.state !== 'none');

  return (
    // With names in the address a comparison is on its way (it is longer than a screen): while the names are being read the room
    // of a screen is held, so the footer stays below the fold and does not jump when the comparison arrives.
    <main className={`t5-wrap py-5 ${names.length > 0 && !settled ? 'min-h-[100svh]' : ''}`}>
      <header className="mb-4">
        <h1 className="text-display t5-title text-white">{t('comparePage.heading')}</h1>
        <p className="mt-2 max-w-3xl text-sm text-gray-300">{t('comparePage.intro')}</p>
      </header>

      <section className={`${CARD} mb-4`} aria-label={t('comparePage.heading')}>
        <div role="group" aria-label={t('comparePage.categoryLabel')} className="flex flex-wrap gap-2">
          {COMPARE_CATEGORIES.map(id => {
            const c = CATEGORIES[id as CategoryId];
            return (
              <button key={id} type="button" onClick={() => id !== category && go({ category: id, view, names: [] })} {...choose(id, id === category, c.colour)}>
                {c.label}
              </button>
            );
          })}
        </div>
        <div role="group" aria-label={t('comparePage.competitionLabel')} className="mt-3 flex flex-wrap gap-2">
          {VIEWS.map(v => (
            <button key={v} type="button" onClick={() => v !== view && go({ category, view: v, names: valid })} {...choose(v, v === view)}>
              {viewName(v)}
            </button>
          ))}
        </div>

        <div className="mt-4 max-w-xl">
          <CompareSearch
            category={category}
            view={view}
            entries={searchable}
            verified={source === 'derived'}
            exclude={names}
            full={listed.length >= MAX_NAMES}
            inputRef={searchInput}
            onPick={(addressName, name) => { setMessage(t('comparePage.chips.added', { name })); go({ category, view, names: [...valid, addressName] }); }}
          />
        </div>

        {listed.length > 0 && (
          <ul aria-label={t('comparePage.chips.label')} className="mt-3 flex flex-wrap gap-2">
            {listed.map((addressName, i) => (
              <li key={addressName} className="inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-[22px] border-2 bg-[#0b0c0e] pl-4 text-sm font-semibold text-white" style={{ borderColor: seriesStyle(i).colour }}>
                <LineSample style={seriesStyle(i)} width={26} />
                {nameOf(addressName)}
                <button
                  type="button"
                  aria-label={t('comparePage.chips.remove', { name: nameOf(addressName) })}
                  onClick={() => { refocus.current = true; setMessage(t('comparePage.chips.removed', { name: nameOf(addressName) })); go({ category, view, names: valid.filter(n => n !== addressName) }); if (valid.length < MAX_NAMES) searchInput.current?.focus(); }}
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-r-[20px] text-base text-gray-200 hover:bg-white/10 hover:text-white"
                >
                  <span aria-hidden="true">✕</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <p role="status" className="sr-only">{message}</p>
        {listed.length > 0 && <div className="mt-3"><CopyLink /></div>}
        {/* Fewer than two names (and, when the address names some, not while they are still being read): three one-tap starts from the list itself (the top two, three and four of this category in this competition). */}
        {valid.length < MIN_NAMES && topList.length >= MIN_NAMES && (settled || names.length === 0) && (
          <div className="mt-4" data-compare-suggestions>
            <p className="mb-2 text-xs font-semibold text-gray-300">{t('comparePage.suggest.heading')}</p>
            <div className="flex flex-wrap gap-2">
              {[2, 3, 4].filter(n => n <= topList.length).map(n => (
                <button
                  key={n}
                  type="button"
                  aria-label={t('compare.theseLabel', { number: n })}
                  data-top={n}
                  onClick={() => go({ category, view, names: topList.slice(0, n) })}
                  className="t5-btn"
                >
                  {t('comparePage.suggest.button', { number: n })}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* With no names yet, the box also holds the room the suggestions and the prompt will take, so the footer does not move. */}
      {(indexState === 'loading' || (!ready && names.length > 0)) && <div className={names.length === 0 ? 'min-h-[104px]' : undefined}><NoCurrentData loading /></div>}

      {settled && valid.length < MIN_NAMES && <p className="text-sm text-gray-300" data-compare-prompt>{t('comparePage.prompt')}</p>}

      {settled && chosen.length >= MIN_NAMES && mixed && (
        <div role="status" className="t5-card p-4 text-sm text-gray-100" data-compare-mixed>{t('comparePage.mixed')}</div>
      )}

      {showComparison && (
        <div aria-busy={pending}>
          <CompareHeader chosen={chosen} category={category} view={view} />
          {withData.length > 0 ? (
            <>
              {chosen.length === 2
                ? <CompareDuel chosen={chosen} category={category} view={view} noun={cat.noun} v31={v31} />
                : <>
                  <CompareSpider chosen={chosen} category={category} view={view} noun={cat.noun} />
                  <CompareTable chosen={chosen} category={category} view={view} v31={v31} />
                </>}
              <section className={`${CARD} mb-4 min-w-0`} aria-labelledby="compare-chart-heading">
                <h2 id="compare-chart-heading" className="text-display mb-3 t5-h2 text-white">{t('comparePage.chart.heading')}</h2>
                <Legend chosen={withData} />
                <CompareChart series={withData.map(c => ({ key: c.column.addressName, name: c.column.name, style: seriesStyle(c.index), history: c.column.history }))} roleNoun={cat.noun} />
              </section>
            </>
          ) : <NoCurrentData />}
        </div>
      )}
    </main>
  );
}
