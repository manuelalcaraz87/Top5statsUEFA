import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { addressPath, tabSlug } from '../data/addresses.mjs';
import { CATEGORIES, useTop5Data } from './top5/top5Data';
import { NEUTRAL_COLOUR } from './top5/categoryColours';
import { t } from '../text/text.mjs';
import { HomeRanking } from './home/HomeRanking';
import { ClubsTab } from './top5/ClubsTab';
import { StrikersTab } from './top5/StrikersTab';
import { CreatorsTab } from './top5/CreatorsTab';
import { DefendersTab } from './top5/DefendersTab';
import { GoalkeepersTab } from './top5/GoalkeepersTab';

// The home page's Top 5 area: "/" itself shows the podium (./home/); each category page has the tab bar and its list,
// one file per tab in ./top5/. A competition's pages are LeaguePage.tsx.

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

export function TopStatsSection({ tab: activeTab }: { tab: TabId }) {
  const data = useTop5Data();

  // The home page: the podium with its own category buttons, in place of the tabs.
  if (activeTab === 'top5') return <HomeRanking data={data} />;

  return (
    <div>
      {/* Tabs: keys that wrap (never a sideways scroll); the current one is filled with its category colour. */}
      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map(tab => (
          <Link
            key={tab.id}
            to={addressPath('', tabSlug(tab.id))}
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
        {activeTab === 'clubs'       && <ClubsTab data={data.clubs} />}
        {activeTab === 'strikers'    && <StrikersTab data={data.strikers} />}
        {activeTab === 'creators'    && <CreatorsTab data={data.creators} />}
        {activeTab === 'defenders'   && <DefendersTab data={data.defenders} />}
        {activeTab === 'goalkeepers' && <GoalkeepersTab data={data.goalkeepers} />}
      </div>
    </div>
  );
}
