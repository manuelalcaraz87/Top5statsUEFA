import { ChevronRight, Gauge, ShieldCheck, Sparkles } from "lucide-react";
import { ClubCrest } from "../ClubCrest";
import { LeagueBadge } from "../LeagueBadge";
import { NoCurrentData } from "../NoCurrentData";
import { CATEGORIES, type CategoryData, type CategoryId, type Top5Entry, type Category, type Top5League, homeClubsCategory } from "./top5Data";
import { LastUpdated, OpponentsInfo, formatStat } from "./shared";
import { StreakBadge } from "./StreakBadge";
import { ClubExtras } from "./ClubExtras";
import { OpponentsMeter, ScoreRing } from "./charts";

function PrimaryLeader({ category, leader, loading, lastFiveLabel }: { category: Category; leader?: Top5Entry; loading: boolean; lastFiveLabel: string }) {
  return (
    <article className="relative overflow-hidden rounded-xl border border-[#344153] bg-[#171a20] p-5 sm:p-6" style={{ boxShadow: `inset 0 3px 0 ${category.colour}` }}>
      <div className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full opacity-[0.08] blur-2xl" style={{ backgroundColor: category.colour }} />
      <div className="relative mb-5 flex items-center justify-between">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em]" style={{ color: category.colour }}>
          <span className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: category.colour }} />Overall club leader
        </p>
        {leader && <LeagueBadge league={leader.league} size={22} />}
      </div>
      {!leader ? <NoCurrentData loading={loading} compact /> : (
        <div className="relative">
          <div className="flex items-center gap-3">
            <ClubCrest club={leader.club} size={52} />
            <div className="min-w-0">
              <h4 className="truncate text-xl font-bold text-white">{leader.name}</h4>
              <p className="mt-0.5 text-xs text-[#aab2bf]">Europe&apos;s highest-rated club right now</p>
              {leader.badge && <div className="mt-2"><StreakBadge badge={leader.badge} colour={category.colour} /></div>}
            </div>
          </div>
          <div className="my-6 grid grid-cols-[auto_1fr] items-center gap-5">
            <ScoreRing score={leader.top5Score} colour={category.colour} size={104} />
            <div>
              <p className="mb-1 text-[11px] text-[#98a2b1]">Schedule difficulty<OpponentsInfo /></p>
              <OpponentsMeter level={leader.opponentsFaced} colour={category.colour} />
              <p className="mt-3 max-w-[18rem] text-xs leading-relaxed text-[#8e98a8]">League performance, recent form and European results combined into one comparable score.</p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-x-5 gap-y-2 border-t border-white/10 pt-4">
            {category.statLabels.map((label, index) => (
              <div key={label} className="flex items-baseline justify-between gap-2 text-sm"><dt className="text-[#aab2bf]">{label}</dt><dd className="font-semibold tabular-nums text-white">{formatStat(leader.stats[index])}</dd></div>
            ))}
          </dl>
          {(leader.form || leader.championsLeague) && <div className="mt-4 border-t border-white/10 pt-4"><ClubExtras entry={leader} lastFiveLabel={lastFiveLabel} /></div>}
        </div>
      )}
    </article>
  );
}

function SpecialistLeader({ category, leader, loading }: { category: Category; leader?: Top5Entry; loading: boolean }) {
  return (
    <article className="group rounded-xl border border-[#2a303a] bg-[#17191e] p-4 transition hover:-translate-y-0.5 hover:border-[#3a424f]" style={{ boxShadow: `inset 0 3px 0 ${category.colour}` }}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.15em]" style={{ color: category.colour }}><span className="h-2 w-2 rounded-[2px]" style={{ backgroundColor: category.colour }} />{category.leaderLabel}</p>
        {leader && <LeagueBadge league={leader.league} size={18} />}
      </div>
      {!leader ? <NoCurrentData loading={loading} compact /> : (
        <>
          <div className="flex items-center gap-2.5"><ClubCrest club={leader.club} size={34} /><div className="min-w-0"><p className="truncate font-semibold text-white">{leader.name}</p><p className="truncate text-xs text-[#98a2b1]">{leader.club}</p></div></div>
          <div className="my-3 flex items-center justify-between gap-3"><ScoreRing score={leader.top5Score} colour={category.colour} size={66} /><div className="min-w-0"><p className="mb-1 text-[10px] text-[#8e98a8]">Opponents faced<OpponentsInfo /></p><OpponentsMeter level={leader.opponentsFaced} colour={category.colour} /></div></div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-white/10 pt-3">
            {category.statLabels.slice(0, 4).map((label, index) => <div key={label} className="flex items-baseline justify-between gap-2 text-xs"><dt className="truncate text-[#9ca5b3]">{label}</dt><dd className="font-semibold tabular-nums text-white">{formatStat(leader.stats[index])}</dd></div>)}
          </dl>
        </>
      )}
    </article>
  );
}

export function Top5Tab({ data, league }: { data: Record<CategoryId, CategoryData>; league?: Top5League }) {
  const times = Object.values(data).map((item) => item.lastUpdated).filter((time): time is Date => time !== null);
  const latest = times.length ? new Date(Math.max(...times.map((time) => time.getTime()))) : null;
  const clubCategory = league ? CATEGORIES.clubs : homeClubsCategory();
  const specialists: CategoryId[] = ["strikers", "creators", "defenders", "goalkeepers"];
  return (
    <div>
      <div className="mb-5 grid gap-4 border-b border-white/10 pb-5 lg:grid-cols-[1fr_auto] lg:items-end">
        <div><p className="font-mono-data mb-1 text-[9px] uppercase tracking-[0.16em] text-[#8993a2]">Top5 intelligence model</p><h3 className="text-display text-2xl text-white">{league ? "Current leaders" : "The best in Europe right now"}</h3><p className="mt-1 max-w-2xl text-sm text-[#aab2bf]">{league ? league.label ?? league.name : "The strongest club and specialist leaders, adjusted for opposition and league difficulty."}</p></div>
        <LastUpdated time={latest} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(320px,0.9fr)_minmax(0,1.7fr)]">
        <PrimaryLeader category={clubCategory} leader={data.clubs.entries[0]} loading={data.clubs.loading} lastFiveLabel={league?.id === "ucl" ? "Last five matches" : "Last five league matches"} />
        <div className="grid gap-4 sm:grid-cols-2">{specialists.map((id) => <SpecialistLeader key={id} category={CATEGORIES[id]} leader={data[id].entries[0]} loading={data[id].loading} />)}</div>
      </div>
      <div className="mt-5 grid gap-px overflow-hidden rounded-lg border border-white/10 bg-white/10 md:grid-cols-3">
        <div className="bg-[#111318] p-4"><div className="mb-2 flex items-center gap-2 text-white"><Gauge className="h-4 w-4 text-[#8bb5ff]" /><span className="text-display text-sm">One comparable score</span></div><p className="text-xs leading-relaxed text-[#909aa9]">50 is average for the role. The best current performance approaches 100.</p></div>
        <div className="bg-[#111318] p-4"><div className="mb-2 flex items-center gap-2 text-white"><ShieldCheck className="h-4 w-4 text-[#64d9bd]" /><span className="text-display text-sm">Difficulty adjusted</span></div><p className="text-xs leading-relaxed text-[#909aa9]">Actions against stronger opponents and in tougher competitions count for more.</p></div>
        <button className="group flex items-center justify-between bg-[#111318] p-4 text-left transition hover:bg-[#171a20]"><div><div className="mb-2 flex items-center gap-2 text-white"><Sparkles className="h-4 w-4 text-[#c19aff]" /><span className="text-display text-sm">How it works</span></div><p className="text-xs leading-relaxed text-[#909aa9]">Explore the ingredients and weighting behind every Top5 Score.</p></div><ChevronRight className="h-4 w-4 text-[#7f8998] transition-transform group-hover:translate-x-1" /></button>
      </div>
    </div>
  );
}
