import { TopStatsSection, type TabId } from './TopStatsSection';
import { LEAGUES } from '../data/leagueData';
import { t } from '../text/text.mjs';

// League page (also used for the Champions League): a plain-text heading,
// then the same Top 5 area as the home page,
// filtered to this one competition. The match strip is shown above it by App.

interface League {
  /** The league code, e.g. "epl" or "ucl"; its name comes from the wording file. */
  id: string;
}

export function LeaguePage({ league, tab }: { league: League; tab: TabId }) {
  if (!LEAGUES.some(l => l.id === league.id)) return null;

  return (
    <div key={league.id}>
      <div className="t5-wrap py-6">
        <h1 className="text-display t5-title mb-4 text-[#f1f5f9]">{t(`leagues.${league.id}.name`)}</h1>
        <TopStatsSection tab={tab} key={league.id} league={{ id: league.id }} />
      </div>
    </div>
  );
}
