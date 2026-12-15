import { Link } from 'react-router';
import { entityPath } from '../../data/addresses.mjs';
import { TAB_OF_CATEGORY, leagueCodeOfView } from '../../data/playerPage.mjs';
import { squadGroups, squadRow, unscoredCount, RANKED_SHARE } from '../../data/squad.mjs';
import type { SquadPlayer, SquadRow } from '../../data/squad.mjs';
import { formatDate, formatGrouped } from '../../text/format.mjs';
import { pageLanguage, t } from '../../text/text.mjs';
import { formatScore } from '../top5/charts';
import { CATEGORIES } from '../top5/top5Data';

// The club page's Squad section: every player of the club in this view, in four
// groups, one row each. Everything it needs comes from the club's own page file
// (the view's "squad" and "unscoredPlayers"); a file without them shows nothing.

const GOLD = '#f4c95d';
const GREY_BAR = '#6b7280';
const LINK = 'inline-flex min-h-[44px] items-center rounded-md underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70';

function rankLine(rank: number, view: string): string {
  const code = leagueCodeOfView(view);
  if (!code) return t('clubPage.squad.rank.europe', { rank, inCompetition: t('in.europe') });
  if (code === 'ucl') return t('clubPage.squad.rank.championsLeague', { rank });
  return t('clubPage.squad.rank.league', { rank, inCompetition: t(`in.${code}`) });
}

/** The share of the club's minutes: a bar from 0 to 100% with a mark at 50% and the number beside it. */
function ShareBar({ share, colour }: { share: number; colour: string }) {
  const text = t('clubPage.squad.share', { share: String(share) });
  return (
    <div className="flex min-w-0 items-center gap-2" title={text}>
      <div role="img" aria-label={t('clubPage.squad.shareBar', { share: String(share) })} className="relative h-2 min-w-[72px] flex-1 rounded-full bg-[#2d2f36]">
        <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${share}%`, backgroundColor: colour }} />
        <div aria-hidden="true" className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded bg-gray-200" style={{ left: `${RANKED_SHARE}%` }} />
      </div>
      <span className="w-10 shrink-0 text-right text-sm tabular-nums text-gray-200">{share}%</span>
    </div>
  );
}

function Row({ player, row, view, colour }: { player: SquadPlayer; row: SquadRow; view: string; colour: string }) {
  const lang = pageLanguage();
  const ranked = row.state === 'ranked';
  const text = ranked ? 'text-gray-100' : 'text-gray-400';
  // The Spanish status is longer: it stays beside the score, with the last ranked day on its own line.
  const es = lang === 'es';
  return (
    <li className={`grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-0.5 border-t border-[#2a2c33] py-1.5 first:border-t-0 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1.4fr)_5rem_minmax(0,11rem)_7.5rem] ${text}`}>
      <Link
        to={{ pathname: entityPath('player', player.addressName), search: row.search }}
        className={`${LINK} col-span-2 min-w-0 break-words font-semibold sm:col-span-1 ${ranked ? 'text-white' : 'text-gray-300'}`}
      >
        {player.name}
      </Link>
      <p className="col-span-2 flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5 sm:col-span-1">
        <span className="min-w-[3.25rem] text-lg font-bold tabular-nums" aria-label={t('clubPage.squad.score')} style={{ color: ranked && row.rank === 1 ? GOLD : undefined }}>
          {formatScore(row.score)}
        </span>
        <span className={`text-sm ${es ? 'min-w-0 flex-1' : ''}`}>
          {ranked && row.rank !== null ? rankLine(row.rank, view) : t('clubPage.squad.notRanked')}
          {row.state === 'unranked' && row.lastRankedDate && (
            <span className={`block text-xs text-gray-400 ${es ? '' : "sm:inline sm:before:content-['_·_']"}`}>
              {t('clubPage.squad.lastRanked', { date: formatDate(lang, row.lastRankedDate, true) })}
            </span>
          )}
        </span>
      </p>
      <span className="text-sm tabular-nums">{t('clubPage.squad.minutes', { minutes: formatGrouped(lang, row.minutes) })}</span>
      <ShareBar share={row.share} colour={ranked ? colour : GREY_BAR} />
      {row.creatorScore !== null ? (
        <Link
          to={{ pathname: entityPath('player', player.addressName), search: row.creatorSearch }}
          aria-label={t('clubPage.squad.creatorLabel', { name: player.name, score: formatScore(row.creatorScore) })}
          className={`${LINK} col-span-2 min-w-[44px] justify-self-start text-sm text-gray-200 sm:col-span-1 sm:justify-self-end`}
        >
          {t('clubPage.squad.creator', { score: formatScore(row.creatorScore) })}
        </Link>
      ) : <span className="hidden sm:block" />}
    </li>
  );
}

export function SquadSection({ entry, view }: { entry: { squad?: SquadPlayer[]; unscoredPlayers?: number }; view: string }) {
  const squad = squadGroups(entry);
  if (!squad) return null; // an old file without a squad: nothing, no error
  const unscored = unscoredCount(entry);
  return (
    <section className="mb-4" aria-labelledby="squad-heading">
      <h2 id="squad-heading" className="text-display mb-3 flex flex-wrap items-baseline gap-x-3 text-base text-white">
        {t('clubPage.squad.heading')}
        <span className="text-sm font-normal normal-case tracking-normal text-gray-300">{t('clubPage.squad.players', { count: squad.count })}</span>
      </h2>
      <div className="space-y-3">
        {squad.groups.map(({ role, players }) => {
          const cat = CATEGORIES[TAB_OF_CATEGORY[role] as keyof typeof CATEGORIES];
          return (
            <div key={role} className="rounded-xl border border-[#2a2c33] border-t-4 bg-[#16181d] px-4 pb-2 pt-3" style={{ borderTopColor: cat.colour }}>
              <h3 className="text-xs font-bold uppercase tracking-widest" style={{ color: cat.colour }}>{cat.label}</h3>
              <ul>
                {players.map(p => <Row key={p.id} player={p} row={squadRow(p, view)} view={view} colour={cat.colour} />)}
              </ul>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-sm text-gray-300">
        {t('clubPage.squad.rule')}
        {unscored > 0 && ` ${t('clubPage.squad.unscored', { count: unscored })}`}
      </p>
    </section>
  );
}
