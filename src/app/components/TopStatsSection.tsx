import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { addressPath, LEAGUE_ADDRESSES, tabSlug } from '../data/addresses.mjs';
import { CATEGORIES, useTop5Data, type Top5League } from './top5/top5Data';
import { NEUTRAL_COLOUR } from './top5/categoryColours';
import { t } from '../text/text.mjs';
import { Top5Tab } from './top5/Top5Tab';
import { HomeRanking } from './home/HomeRanking';
import { ClubsTab } from './top5/ClubsTab';
import { StrikersTab } from './top5/StrikersTab';
import { CreatorsTab } from './top5/CreatorsTab';
import { DefendersTab } from './top5/DefendersTab';
import { GoalkeepersTab } from './top5/GoalkeepersTab';

// Top 5 area: the tab bar. Each tab lives in its own file in ./top5/.
// Home page: no league (five leagues combined); "/" itself shows the podium (./home/). League pages pass their
// league so every tab shows only that competition.

export type TabId = 'top5' | 'clubs' | 'strikers' | 'creators' | 'defenders' | 'goalkeepers';

// Each tab's colour; the Top 5 tab is neutral grey.
const TABS: { id: TabId; colour: string }[] = [
  { id: 'top5',        colour: NEUTRAL_COLOUR },
  { id: 'clubs',       colour: CATEGORIES.clubs.colour },
  { id: 'strikers',    colour: CATEGORIES.strikers.colour },
  { id: 'creators',    colour: CATEGORIES.creators.colour },
  { id: 'defenders',   colour: CATEGORIES.defenders.colour },
  { id: 'goalkeepers', colour: CATEGORIES.goalkeepers.colour },
];

export function TopStatsSection({ league, tab: activeTab }: { league?: Top5League; tab: TabId }) {
  const leagueSlug = LEAGUE_ADDRESSES.find(l => l.code === league?.id)?.slug ?? '';
  const data = useTop5Data(league);

  // The home page: the podium with its own category buttons, in place of the tabs and the leader cards.
  if (!league && activeTab === 'top5') return <HomeRanking data={data} />;

  return (
    <div>
      {/* Tabs: keys that wrap (never a sideways scroll); the current one is filled with its category colour. */}
      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map(tab => (
          <Link
            key={tab.id}
            to={addressPath(leagueSlug, tabSlug(tab.id))}
            aria-current={activeTab === tab.id ? 'page' : undefined}
            className="t5-key text-display"
            style={{ '--key': tab.colour } as CSSProperties}
          >
            {t(`tabs.${tab.id}`)}
          </Link>
        ))}
      </div>

      {/* Content */}
      <div>
        {activeTab === 'top5'        && <Top5Tab data={data} league={league} />}
        {activeTab === 'clubs'       && <ClubsTab data={data.clubs} league={league} />}
        {activeTab === 'strikers'    && <StrikersTab data={data.strikers} />}
        {activeTab === 'creators'    && <CreatorsTab data={data.creators} />}
        {activeTab === 'defenders'   && <DefendersTab data={data.defenders} />}
        {activeTab === 'goalkeepers' && <GoalkeepersTab data={data.goalkeepers} />}
      </div>
    </div>
  );
}
