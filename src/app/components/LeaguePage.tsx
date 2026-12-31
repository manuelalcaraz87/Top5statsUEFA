import { useState } from 'react';
import { LEAGUES } from '../data/leagueData';
import { STAGE_CATEGORIES } from '../data/podium.mjs';
import { listForLeague } from '../services/scoresService';
import { t } from '../text/text.mjs';
import { HomeActions } from './home/HomeList';
import { HomeRanking, topClubs } from './home/HomeRanking';
import { Movers } from './league/Movers';
import { RaceCard } from './league/RaceCard';
import type { TabId } from './TopStatsSection';
import { ClubTableSection } from './league/ClubTableSection';
import { HowCalculated } from './top5/shared';
import { CATEGORIES, useTop5Data, type CategoryId } from './top5/top5Data';

// A competition's page (the five leagues and the Champions League) and its category pages, all from the scores of that
// competition's own view: the title card with the category switch, the podium and panel of the home page for its top
// five, the lists, the season race and the movers. The match strip is shown above it by App.

interface League {
  /** The league code, e.g. "epl" or "ucl"; its name comes from the wording file. */
  id: string;
}

export function LeaguePage({ league, tab }: { league: League; tab: TabId }) {
  if (!LEAGUES.some(l => l.id === league.id)) return null;
  return <LeagueContent key={league.id} league={league} tab={tab} />;
}

function LeagueContent({ league, tab }: { league: League; tab: TabId }) {
  const data = useTop5Data(league);
  // The competition's own page starts on the first category; a category page shows the one in its address.
  const [chosen, setChosen] = useState<CategoryId>(STAGE_CATEGORIES[0]);
  const page = tab !== 'top5';
  const id = page ? tab : chosen;
  const view = listForLeague(league.id);
  const entries = data[id].entries;
  const stage = { league, id, page, onCategory: setChosen };

  return (
    <div className="t5-wrap py-6">
      <HomeRanking data={data} stage={stage} />

      {/* Every club of the competition: under the competition's page and its clubs page. */}
      {(!page || id === 'clubs') && (
        <ClubTableSection
          data={data.clubs}
          league={league}
          actions={id === 'clubs' ? <HomeActions category={CATEGORIES.clubs} data={topClubs(data.clubs)} stage={stage} /> : undefined}
        />
      )}

      {entries.length > 0 && (
        <div className="mt-5 flex flex-wrap items-start gap-5">
          <RaceCard key={id} data={data[id]} category={id} view={view} />
          <Movers category={id} view={view} />
        </div>
      )}

      {page && id !== 'clubs' && entries.length > 0 && (
        <p className="mt-3 text-xs text-gray-400">{t('categoryView.playerScoreNote')}</p>
      )}
      {page && <HowCalculated id={id} inCompetition leagueId={league.id} />}
    </div>
  );
}
