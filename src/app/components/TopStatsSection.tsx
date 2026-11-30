import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { CATEGORIES, useTop5Data, type Top5League } from './top5/top5Data';
import { NEUTRAL_COLOUR } from './top5/categoryColours';
import { Top5Tab } from './top5/Top5Tab';
import { ClubsTab } from './top5/ClubsTab';
import { StrikersTab } from './top5/StrikersTab';
import { CreatorsTab } from './top5/CreatorsTab';
import { DefendersTab } from './top5/DefendersTab';
import { GoalkeepersTab } from './top5/GoalkeepersTab';

type TabId = 'top5' | 'clubs' | 'strikers' | 'creators' | 'defenders' | 'goalkeepers';

const TABS: { id: TabId; label: string; colour: string }[] = [
  { id: 'top5', label: 'Top 5', colour: NEUTRAL_COLOUR },
  { id: 'clubs', label: 'Clubs', colour: CATEGORIES.clubs.colour },
  { id: 'strikers', label: 'Strikers', colour: CATEGORIES.strikers.colour },
  { id: 'creators', label: 'Creators', colour: CATEGORIES.creators.colour },
  { id: 'defenders', label: 'Defenders', colour: CATEGORIES.defenders.colour },
  { id: 'goalkeepers', label: 'Goalkeepers', colour: CATEGORIES.goalkeepers.colour },
];

export function TopStatsSection({ league }: { league?: Top5League }) {
  const [activeTab, setActiveTab] = useState<TabId>('top5');
  const data = useTop5Data(league);

  return (
    <div className="overflow-clip rounded-xl border border-white/10 bg-[#101216] shadow-2xl shadow-black/20">
      <div className="border-b border-white/10 bg-[#0b0d0f]" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
        <div className="relative p-3 sm:hidden">
          <select
            aria-label="Statistics category"
            value={activeTab}
            onChange={(event) => setActiveTab(event.target.value as TabId)}
            className="h-11 w-full appearance-none rounded-md border border-white/15 bg-[#17191e] px-3 pr-10 text-sm font-semibold text-white outline-none focus:border-white/35"
          >
            {TABS.map(tab => <option key={tab.id} value={tab.id}>{tab.label}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute right-6 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        </div>
        <div className="hidden min-w-max sm:flex sm:min-w-0">
          {TABS.map(tab => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-5 py-4 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70 ${
                  active ? 'bg-white/[0.055] text-white' : 'border-transparent text-gray-400 hover:bg-white/[0.035] hover:text-white'
                }`}
                style={active ? { borderBottomColor: tab.colour } : undefined}
              >
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: tab.colour }} />
                <span className="text-display text-sm sm:text-base">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="p-4 sm:p-6">
        {activeTab === 'top5' && <Top5Tab data={data} league={league} />}
        {activeTab === 'clubs' && <ClubsTab data={data.clubs} league={league} />}
        {activeTab === 'strikers' && <StrikersTab data={data.strikers} />}
        {activeTab === 'creators' && <CreatorsTab data={data.creators} />}
        {activeTab === 'defenders' && <DefendersTab data={data.defenders} />}
        {activeTab === 'goalkeepers' && <GoalkeepersTab data={data.goalkeepers} />}
      </div>
    </div>
  );
}
