import { Fragment, useState } from 'react';
import { Link } from 'react-router';
import { entityPath } from '../../data/addresses.mjs';
import { CATEGORY_OF_TAB, defaultRole, pageSearch, rolesOf, viewSlug } from '../../data/playerPage.mjs';
import { compareRows, sharedIngredients, type CompareCategory, type CompareColumn, type CompareRow } from '../../data/compare.mjs';
import { whyStatKey } from '../../data/statsV31.mjs';
import { displayIngredientScore, ingredientName, type ScoreList } from '../../services/scoresService';
import { statLabel, statValueText } from '../../services/statText';
import { formatDate, formatOneDecimal } from '../../text/format.mjs';
import { pageLanguage, t, tryText } from '../../text/text.mjs';
import { NoCurrentData } from '../NoCurrentData';
import { SpiderGraph, SpokeNumber } from '../top5/SpiderGraph';
import { ScoreRing, formatScore } from '../top5/charts';
import { FewMatchesMark } from '../top5/FewMatchesMark';
import { CARD } from '../player/PageParts';
import { LineSample, Marker, seriesStyle } from './series';

/** A chosen name with everything the sections below need. `index` is its place in the chosen list (it fixes its colour and line style). */
export interface Chosen { index: number; file: any; column: CompareColumn }

const DASH = '–';

/** The page address of one chosen name, in the competition being compared (and, for a player, the role being compared). */
function pageLink(category: CompareCategory, view: string, c: Chosen) {
  const base = entityPath(category === 'clubs' ? 'club' : 'player', c.column.addressName);
  if (category === 'clubs') return { pathname: base, search: viewSlug(view) ? `?c=${viewSlug(view)}` : '' };
  const role = CATEGORY_OF_TAB[category];
  const fallback = defaultRole(c.file.position, rolesOf(c.file));
  return { pathname: base, search: pageSearch(view, role, fallback) };
}

// ── The header row ──────────────────────────────────────────────────────────

export function CompareHeader({ chosen, category, view }: { chosen: Chosen[]; category: CompareCategory; view: string }) {
  const lang = pageLanguage();
  // Two names stand head to head, each with its score drawn large.
  const duel = chosen.length === 2;
  return (
    <ul aria-label={t('comparePage.header.label')} className={`mb-4 grid grid-cols-1 gap-3 ${duel ? 'sm:grid-cols-2' : 'min-[420px]:grid-cols-2 lg:grid-cols-4'}`}>
      {chosen.map(c => {
        const { column } = c;
        const style = seriesStyle(c.index);
        const leagueCode = category === 'clubs' ? column.competition : null;
        return (
          <li key={column.addressName} className={`${CARD} min-w-0`} style={{ borderColor: style.colour, borderStyle: column.state === 'notRanked' ? 'dashed' : 'solid', borderWidth: 2 }} data-column={column.addressName} data-state={column.state}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <LineSample style={style} />
                <h2 className="text-display mt-1 break-words text-lg leading-tight text-white">
                  <Link to={pageLink(category, view, c)} className="t5-name underline-offset-2 hover:underline">{column.name}</Link>
                </h2>
                {category === 'clubs'
                  ? leagueCode && <p className="mt-1 text-sm text-gray-300">{leagueNameOf(leagueCode)}</p>
                  : column.club && (
                    <p className="mt-1 text-sm text-gray-300">
                      {column.clubAddressName
                        ? <Link to={entityPath('club', column.clubAddressName)} className="t5-name underline-offset-2 hover:underline">{column.club}</Link>
                        : column.club}
                    </p>
                  )}
              </div>
              {column.state !== 'none' && duel && (
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <p className="text-xs text-[#a9b5c6]">{column.state === 'notRanked' ? t('playerPage.lastTopScore') : t('common.topScore')}</p>
                  {/* Gold is the Top5 Score's colour; a score that is no longer current is grey. */}
                  <p className="text-display text-[clamp(44px,6vw,72px)] leading-none" style={{ color: column.state === 'notRanked' ? '#c3cedb' : '#f4c95d' }} data-score>
                    <span aria-hidden="true">{formatScore(column.score)}</span>
                    <span className="sr-only">{t('scores.outOf100', { score: formatScore(column.score) })}</span>
                  </p>
                  {column.fewMatches && <FewMatchesMark subject={category === 'clubs' ? 'club' : 'player'} />}
                </div>
              )}
              {column.state !== 'none' && !duel && (
                <ScoreRing
                  score={column.score}
                  colour={style.colour}
                  size={72}
                  label={column.state === 'notRanked' ? t('playerPage.lastTopScore') : undefined}
                  fewMatches={column.fewMatches ? (category === 'clubs' ? 'club' : 'player') : undefined}
                />
              )}
            </div>
            {column.state === 'ranked' && <p className="mt-2 text-sm font-semibold text-white">{t('comparePage.header.rank', { rank: column.rank })}</p>}
            {column.state === 'notRanked' && column.asOf && (
              <p className="mt-2 text-sm font-semibold text-gray-100">{t('comparePage.header.notRanked', { date: formatDate(lang, `${column.asOf}T12:00:00Z`, true) })}</p>
            )}
            {column.state === 'none' && <p className="mt-2 text-sm text-gray-300">{t('comparePage.header.noData')}</p>}
          </li>
        );
      })}
    </ul>
  );
}

function leagueNameOf(competition: string): string {
  const codes: Record<string, string> = { 'La Liga': 'la-liga', 'Premier League': 'epl', 'Serie A': 'serie-a', 'Bundesliga': 'bundesliga', 'Ligue 1': 'ligue-1', 'Champions League': 'ucl' };
  const code = codes[competition];
  return code ? t(`leagues.${code}.name`) : competition;
}

// ── The key to the lines ────────────────────────────────────────────────────

export function Legend({ chosen }: { chosen: Chosen[] }) {
  return (
    <ul aria-label={t('comparePage.spider.legendLabel')} className="mb-3 flex flex-wrap gap-x-4 gap-y-2 text-sm text-gray-100">
      {chosen.map(c => (
        <li key={c.column.addressName} className="inline-flex items-center gap-2"><LineSample style={seriesStyle(c.index)} />{c.column.name}</li>
      ))}
    </ul>
  );
}

// ── The spider graph (or bars) ──────────────────────────────────────────────

export function CompareSpider({ chosen, category, view, noun }: { chosen: Chosen[]; category: CompareCategory; view: string; noun: string }) {
  const lang = pageLanguage();
  const drawn = chosen.filter(c => c.column.state !== 'none');
  const axes = sharedIngredients(drawn.map(c => c.column));
  const list = view as ScoreList;
  const shown = (c: Chosen, key: string) => {
    const item = c.column.ingredients.find(i => i.key === key);
    return item ? displayIngredientScore(item.score, c.column.ingredientMax) : null;
  };
  const description = t('comparePage.spider.description', {
    names: drawn.map(c => c.column.name).join(t('common.listSeparator')),
    values: axes.map(axis => t('comparePage.spider.axis', {
      axis: ingredientName(axis, list),
      scores: drawn.map(c => t('comparePage.spider.axisScore', { name: c.column.name, score: formatOneDecimal(lang, shown(c, axis.key) ?? 0) })).join(t('common.listSeparator')),
    })).join('; '),
  });
  return (
    <section className={`${CARD} mb-4 min-w-0`} aria-labelledby="compare-spider-heading">
      <h2 id="compare-spider-heading" className="text-display mb-3 t5-h2 text-white">{t('comparePage.spider.heading')}</h2>
      <Legend chosen={drawn} />
      {axes.length === 0 ? (
        <NoCurrentData compact />
      ) : axes.length >= 3 ? (
        <div className="mx-auto max-w-[460px]">
          <SpiderGraph
            ingredients={axes}
            list={list}
            description={description}
            overlay={drawn.map(c => ({ key: c.column.addressName, name: c.column.name, style: seriesStyle(c.index), ingredients: c.column.ingredients, max: c.column.ingredientMax }))}
          />
        </div>
      ) : null}
      {axes.length > 0 && (
        <ol aria-label={t('comparePage.spider.axesLabel')} className="mt-3 space-y-2 border-t border-[#2a2e35] pt-3">
          {axes.map((axis, i) => (
            <li key={axis.key} className="text-sm">
              <div className="flex items-baseline gap-2 text-gray-100">
                {axes.length >= 3 && <SpokeNumber n={i + 1} />}
                <span className="min-w-0 flex-1">{ingredientName(axis, list)}</span>
              </div>
              {axes.length >= 3 ? (
                <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 pl-7 text-gray-200">
                  {drawn.map(c => (
                    <li key={c.column.addressName} className="inline-flex items-center gap-1.5 tabular-nums">
                      <svg aria-hidden="true" width="12" height="12" className="shrink-0"><Marker style={seriesStyle(c.index)} x={6} y={6} r={3.6} /></svg>
                      <span className="sr-only">{c.column.name}: </span>
                      {formatOneDecimal(lang, shown(c, axis.key) ?? 0)}
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="mt-1 space-y-1">
                  {drawn.map(c => {
                    const score = shown(c, axis.key);
                    return (
                      <li key={c.column.addressName} className="flex items-center gap-2">
                        <svg aria-hidden="true" width="12" height="12" className="shrink-0"><Marker style={seriesStyle(c.index)} x={6} y={6} r={3.6} /></svg>
                        <span className="sr-only">{c.column.name}: </span>
                        <span className="relative h-2.5 min-w-0 flex-1 rounded-full bg-[#2d2f36]" aria-hidden="true">
                          <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min(100, Math.max(0, score ?? 0))}%`, backgroundColor: seriesStyle(c.index).colour }} />
                          <span className="absolute -inset-y-0.5 left-1/2 w-px bg-[#9CA3AF]" />
                        </span>
                        <span className="w-12 text-right font-bold tabular-nums text-white">{score === null ? DASH : formatOneDecimal(lang, score)}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}
      <p className="mt-3 text-xs text-gray-400">{axes.length >= 3 ? t('whyPanel.radarNote', { role: noun }) : t('whyPanel.note', { noun })}</p>
    </section>
  );
}

// ── The table ───────────────────────────────────────────────────────────────

export function rowLabel(row: CompareRow, category: CompareCategory, view: string, chosen: Chosen[], v31: boolean): string {
  if (row.section === 'card') {
    if (v31) return statLabel(category, row.key);
    const group = category === 'clubs' ? (view === 'overall' ? 'clubsHome' : 'clubs') : category;
    return tryText(`stats.${group}.${row.key}`) ?? row.key;
  }
  const item = chosen.flatMap(c => c.column.ingredients).find(i => i.key === row.key);
  const name = ingredientName(item ?? { key: row.key, label: row.key }, view as ScoreList);
  return row.section === 'score' ? t('comparePage.table.scoreRow', { name }) : name;
}

export function cellText(row: CompareRow, value: number | string | null, category: CompareCategory, v31: boolean): string {
  if (value === null || value === undefined) return DASH;
  if (row.section === 'score') return formatOneDecimal(pageLanguage(), value as number);
  if (row.section === 'value') return statValueText(category, whyStatKey(row.key) ?? row.key, value);
  return v31 ? statValueText(category, row.key, value, true) : typeof value === 'number' ? new Intl.NumberFormat(pageLanguage()).format(value) : String(value);
}

export function CompareTable({ chosen, category, view, v31 }: { chosen: Chosen[]; category: CompareCategory; view: string; v31: boolean }) {
  const lang = pageLanguage();
  const rows = compareRows(category, chosen.map(c => c.column), { v31, display: displayIngredientScore });
  const sections: { id: CompareRow['section']; rows: CompareRow[] }[] = (['card', 'value', 'score'] as const)
    .map(id => ({ id, rows: rows.filter(r => r.section === id) }))
    .filter(s => s.rows.length > 0);
  const anyFewer = rows.some(r => r.fewerIsBetter);
  const stickyCell = 'sticky left-0 z-10 bg-[#16181d] w-[8.25rem] min-w-[8.25rem] max-w-[8.25rem] whitespace-normal break-words sm:w-auto sm:max-w-none sm:min-w-[11rem]';
  return (
    <section className={`${CARD} mb-4 min-w-0`} aria-labelledby="compare-table-heading">
      <h2 id="compare-table-heading" className="text-display mb-3 t5-h2 text-white">{t('comparePage.table.heading')}</h2>
      {/* The table scrolls sideways inside its own box (focusable, so the keyboard can scroll it); its first column stays put.
      "relative" makes the box the home of the screen-reader-only spans in its cells (they are positioned absolutely), so none of them can sit outside it and widen the page. */}
      <div role="region" aria-label={t('comparePage.table.region')} tabIndex={0} className="t5-table-box" data-compare-table>
        <table className="w-full min-w-max border-separate border-spacing-0 text-sm">
          <caption className="sr-only">{t('comparePage.table.caption')}</caption>
          <thead>
            <tr>
              <th scope="col" className={`${stickyCell} border-b border-[#2a2e35] px-3 py-3 text-left text-xs font-semibold text-gray-300`}>{t('comparePage.table.stat')}</th>
              {chosen.map(c => (
                <th key={c.column.addressName} scope="col" className={`min-w-[7.75rem] border-b border-[#2a2e35] px-3 py-3 text-left align-bottom ${c.column.state === 'notRanked' ? 'border-x border-dashed border-x-[#6b7280] bg-white/[0.04]' : ''}`}>
                  <LineSample style={seriesStyle(c.index)} width={30} />
                  <span className="mt-1 block text-sm font-bold text-white">{c.column.name}</span>
                  {c.column.state === 'notRanked' && c.column.asOf && (
                    <span className="mt-0.5 block text-[11px] font-normal text-gray-300">{t('comparePage.header.notRanked', { date: formatDate(lang, `${c.column.asOf}T12:00:00Z`, true) })}</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sections.map(section => (
              <Fragment key={section.id}>
                <tr>
                  <th scope="colgroup" colSpan={chosen.length + 1} className="bg-[#1b1d23] px-3 py-2 text-left text-[11px] font-bold uppercase tracking-wide text-gray-300">
                    <span className="sticky left-3 block max-w-[calc(100vw-4.5rem)] whitespace-normal sm:max-w-none">{t(`comparePage.table.section.${section.id}`)}</span>
                  </th>
                </tr>
                {section.rows.map(row => (
                  <tr key={row.id} data-row={row.id}>
                    <th scope="row" className={`${stickyCell} border-b border-[#2a2e35] px-3 py-2.5 text-left text-sm font-normal text-gray-100`}>{rowLabel(row, category, view, chosen, v31)}</th>
                    {chosen.map((c, i) => {
                      const best = row.best[i];
                      return (
                        <td key={c.column.addressName} data-best={best ? 'true' : undefined} className={`border-b border-[#2a2e35] px-3 py-2.5 tabular-nums ${c.column.state === 'notRanked' ? 'border-x border-dashed border-x-[#6b7280] bg-white/[0.04]' : ''}`}>
                          <span className={best ? 'inline-flex items-center gap-1 rounded-md bg-white/15 px-1.5 py-0.5 font-bold text-white' : 'text-gray-200'}>
                            {best && <span aria-hidden="true">✓</span>}
                            {cellText(row, row.values[i], category, v31)}
                            {best && <span className="sr-only"> ({t('comparePage.table.best')})</span>}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      {anyFewer && <p className="mt-2 text-xs text-gray-400">{t('comparePage.table.fewerNote')}</p>}
    </section>
  );
}

// ── Copy link ───────────────────────────────────────────────────────────────

export function CopyLink() {
  const [state, setState] = useState<'idle' | 'copied' | 'blocked'>('idle');
  const copy = async () => {
    const address = window.location.href;
    try {
      await navigator.clipboard.writeText(address);
      setState('copied');
    } catch {
      setState('blocked');
    }
  };
  return (
    <div>
      <button
        type="button"
        onClick={copy}
        className="t5-btn-primary"
      >
        {t('comparePage.copy.button')}
      </button>
      <p role="status" className={state === 'copied' ? 'mt-1 text-sm font-semibold text-white' : 'sr-only'}>{state === 'copied' ? t('comparePage.copy.done') : ''}</p>
      {state === 'blocked' && (
        <div className="mt-2 text-sm text-gray-200">
          <p>{t('comparePage.copy.fallback')}</p>
          <p className="mt-1 break-all rounded-lg border border-[#3a414b] bg-[#0b0c0e] p-2 text-white select-all" aria-label={t('comparePage.copy.label')} data-compare-link>{window.location.href}</p>
        </div>
      )}
    </div>
  );
}
