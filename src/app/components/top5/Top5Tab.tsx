import { ClubCrest } from '../ClubCrest';
import { PhoneLabel } from '../PhoneLabel';
import { EntityLink } from '../EntityLink';
import { LeagueBadge } from '../LeagueBadge';
import { NoCurrentData } from '../NoCurrentData';
import { CATEGORIES, CATEGORY_ORDER, statColumns, type CategoryData, type CategoryId, type Top5Entry, type Category, type Top5League, homeClubsCategory } from './top5Data';
import { LastUpdated, OpponentsInfo, formatCell } from './shared';
import { StreakBadge } from './StreakBadge';
import { ClubExtras } from './ClubExtras';
import { OpponentsMeter, ScoreRing } from './charts';
import { t } from '../../text/text.mjs';

// Top 5 tab: one card per category showing the current leader.

function LeaderCard({ category, leader, loading, lastFiveLabel, announce }: { category: Category; leader?: Top5Entry; loading: boolean; lastFiveLabel: string; announce: boolean }) {
  const { columns, rows, v31 } = statColumns(category, leader ? [leader] : []);
  return (
    <div
      // While the scores file is on its way the card holds the height a leader card has (a little under it, on a phone and on a wide screen).
      className={`flex flex-col rounded-xl border border-[#2a2c33] border-t-4 bg-[#16181d] p-4 ${!leader && loading ? 'min-h-[360px] xl:min-h-[540px]' : ''}`}
      style={{ borderTopColor: category.colour }}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <p
          className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest"
          style={{ color: category.colour }}
        >
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: category.colour }} />
          {category.leaderLabel}
        </p>
        {leader && <LeagueBadge league={leader.league} size={20} />}
      </div>

      {!leader ? (
        <NoCurrentData loading={loading} compact announce={announce} />
      ) : (
        <>
          <div className="flex min-h-[2.75rem] items-center gap-2.5">
            <ClubCrest club={leader.club} addressName={leader.clubAddressName} size={36} />
            <div className="min-w-0">
              <p className="truncate font-semibold text-white">
                <EntityLink kind={category.id === 'clubs' ? 'club' : 'player'} addressName={leader.addressName} role={category.id}>{leader.name}</EntityLink>
              </p>
              {leader.club !== leader.name && (
                <p className="truncate text-xs text-gray-300"><EntityLink kind="club" addressName={leader.clubAddressName}>{leader.club}</EntityLink></p>
              )}
              {leader.badge && <div className="mt-1"><StreakBadge badge={leader.badge} colour={category.colour} /></div>}
            </div>
          </div>

          <div className="my-4 flex items-center gap-4">
            <ScoreRing score={leader.top5Score} colour={category.colour} size={76} />
            <div>
              <p className="mb-1 text-[11px] leading-tight text-gray-400">
                {t('common.opponentsFaced')}<OpponentsInfo />
              </p>
              <OpponentsMeter level={leader.opponentsFaced} colour={category.colour} />
            </div>
          </div>

          <dl className="space-y-1.5 border-t border-gray-800 pt-3">
            {columns.map((column, i) => (
              <div key={column.key} className="flex items-baseline justify-between gap-2 text-sm">
                <dt className="text-gray-300"><PhoneLabel full={column.label} short={column.short} /></dt>
                <dd className="shrink-0 tabular-nums text-gray-100">{formatCell(category.id, column, rows[0][i], v31)}</dd>
              </div>
            ))}
          </dl>

          {category.id === 'clubs' && (leader.form || leader.championsLeague) && (
            <div className="mt-3 border-t border-[#2a2a2a] pt-3">
              <ClubExtras entry={leader} lastFiveLabel={lastFiveLabel} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function Top5Tab({ data, league }: { data: Record<CategoryId, CategoryData>; league?: Top5League }) {
  const Heading = league ? 'h2' : 'h1';
  const times = CATEGORY_ORDER.map(id => data[id].lastUpdated).filter((t): t is Date => t !== null);
  const latest = times.length ? new Date(Math.max(...times.map(t => t.getTime()))) : null;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          {/* The home page has no other heading; a competition's page already has its own h1 (the competition's name). */}
          <Heading className="text-display text-xl text-white">
            {league ? t('topTab.currentLeaders') : t('topTab.bestInEurope')}
          </Heading>
          <p className="text-sm text-gray-300">
            {league
              ? t(`leagues.${league.id}.name`)
              : t('topTab.leadersBlurb')}
          </p>
        </div>
        <LastUpdated time={latest} />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {CATEGORY_ORDER.map((id, i) => (
          <LeaderCard
            key={id}
            announce={i === 0} // the five boxes say the same: only the first is read out
            category={id === 'clubs' && !league ? homeClubsCategory() : CATEGORIES[id]}
            leader={data[id].entries[0]}
            loading={data[id].loading}
            lastFiveLabel={league?.id === 'ucl' ? t('clubExtras.lastFiveChampions') : t('clubExtras.lastFiveLeague')}
          />
        ))}
      </div>
    </div>
  );
}
