import { useState } from "react";
import { Activity, ChevronDown } from "lucide-react";
import { SiteLogo } from "./components/SiteLogo";
import { MatchesSection } from "./components/MatchesSection";
import { TopStatsSection } from "./components/TopStatsSection";
import { LeagueBadge } from "./components/LeagueBadge";
import { LeaguePage } from "./components/LeaguePage";

const leagues = [
  { id: "la-liga", name: "La Liga", label: "La Liga", code: "ESP", color: "#ff7a1a", accentColor: "#ff7a1a" },
  { id: "epl", name: "Premier League", label: "Premier League", code: "ENG", color: "#7da9ff", accentColor: "#7da9ff" },
  { id: "serie-a", name: "Serie A", label: "Serie A", code: "ITA", color: "#459cff", accentColor: "#459cff" },
  { id: "bundesliga", name: "Bundesliga", label: "Bundesliga", code: "GER", color: "#ff5d65", accentColor: "#ff5d65" },
  { id: "ligue-1", name: "Ligue 1", label: "Ligue 1", code: "FRA", color: "#d5e63d", accentColor: "#d5e63d" },
  { id: "ucl", name: "Champions League", label: "Champions League", code: "EUR", color: "#79cfff", accentColor: "#79cfff" },
];

const FOOTER_TEXT =
  "Top5Stats is an independent statistics site. It is not affiliated with, endorsed by or sponsored by any league, club, player or UEFA. All names are used for identification only. Data: football-data.org, API-Football.";

function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#090a0c] px-4 py-5 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-[1800px] flex-col gap-2 text-[11px] leading-relaxed text-[#8590a2] md:flex-row md:items-center md:justify-between">
        <p>{FOOTER_TEXT}</p>
        <p className="shrink-0 font-mono-data uppercase tracking-[0.12em]">Scores refresh hourly</p>
      </div>
    </footer>
  );
}

export default function App() {
  const [selectedLeague, setSelectedLeague] = useState(leagues[0]);
  const [activeView, setActiveView] = useState<"home" | "league">("home");

  const goHome = () => {
    setActiveView("home");
    setSelectedLeague(leagues[0]);
  };

  const openLeague = (league: (typeof leagues)[number]) => {
    setSelectedLeague(league);
    setActiveView("league");
  };

  if (import.meta.env.VITE_SHOW_UNDER_CONSTRUCTION === "true") {
    return (
      <div className="grid min-h-screen place-items-center bg-background px-6 text-center text-foreground">
        <div>
          <SiteLogo size={42} />
          <h1 className="text-display mt-5 text-5xl">Under construction</h1>
          <p className="mt-3 text-[#a7afbd]">We&apos;re preparing the next matchday experience.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0b0d0f]/95 backdrop-blur-xl">
        <div className="mx-auto flex h-[62px] max-w-[1800px] items-stretch px-4 sm:px-6 lg:px-8">
          <button
            onClick={goHome}
            className="group relative flex shrink-0 items-center gap-2.5 pr-5"
            aria-label="Top5Stats home"
          >
            <SiteLogo size={28} />
            <span className="text-display text-base text-white">
              TOP<span className="text-[#ffcf48]">5</span>STATS
            </span>
            <span className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-[#e61e4d] transition-transform group-hover:scale-x-75" />
          </button>

          <nav className="ml-5 hidden flex-1 items-stretch overflow-x-auto border-l border-white/10 md:flex" aria-label="Competitions">
            {leagues.map((league) => {
              const active = activeView === "league" && selectedLeague.id === league.id;
              return (
                <button
                  key={league.id}
                  onClick={() => openLeague(league)}
                  className={`group relative flex min-w-fit items-center gap-2 border-r border-white/10 px-4 text-sm transition ${
                    active ? "bg-white/[0.055] text-white" : "text-[#b9c0cb] hover:bg-white/[0.035] hover:text-white"
                  }`}
                >
                  <LeagueBadge league={league.name} size={20} />
                  <span>{league.label}</span>
                  <span
                    className={`absolute inset-x-0 bottom-0 h-0.5 origin-left transition-transform ${
                      active ? "scale-x-100" : "scale-x-0 group-hover:scale-x-50"
                    }`}
                    style={{ backgroundColor: league.color }}
                  />
                </button>
              );
            })}
          </nav>

          <div className="ml-auto hidden items-center gap-2 pl-5 lg:flex">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            <span className="font-mono-data text-[9px] uppercase tracking-[0.15em] text-[#7f8998]">Data online</span>
          </div>

          <label className="relative ml-auto flex items-center md:hidden">
            <span className="sr-only">Choose page</span>
            <select
              value={activeView === "home" ? "home" : selectedLeague.id}
              onChange={(event) => {
                if (event.target.value === "home") goHome();
                else {
                  const league = leagues.find((item) => item.id === event.target.value);
                  if (league) openLeague(league);
                }
              }}
              className="h-9 appearance-none rounded-md border border-white/15 bg-[#17191d] py-0 pl-3 pr-9 text-sm font-medium text-white outline-none focus:border-white/35"
            >
              <option value="home">Top 5 overview</option>
              {leagues.map((league) => <option key={league.id} value={league.id}>{league.label}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-[#8f98a6]" />
          </label>
        </div>
      </header>

      <main>
        <MatchesSection onlyLeagueId={activeView === "league" ? selectedLeague.id : undefined} />

        {activeView === "home" ? (
          <section className="mx-auto max-w-[1800px] px-4 py-6 sm:px-6 lg:px-8">
            <div className="mb-4 flex items-end justify-between gap-4">
              <div>
                <div className="mb-1 flex items-center gap-2">
                  <Activity className="h-3.5 w-3.5 text-[#e61e4d]" />
                  <p className="font-mono-data text-[9px] uppercase tracking-[0.16em] text-[#8f98a6]">Europe index · 2026/27</p>
                </div>
                <h1 className="text-display text-2xl text-white sm:text-3xl">The continental picture</h1>
              </div>
              <p className="hidden max-w-md text-right text-xs leading-relaxed text-[#8f98a6] sm:block">
                One comparable score across clubs and four specialist roles. Updated after every match.
              </p>
            </div>
            <TopStatsSection />
          </section>
        ) : (
          <LeaguePage league={selectedLeague} />
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
