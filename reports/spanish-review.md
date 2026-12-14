# Spanish wording review (Latin American Spanish, Mexico)

All 425 texts from `src/app/text/en.json` are translated in `src/app/text/es.json`. Nothing on the site uses the Spanish file yet.

## Texts I was unsure about

Please look at these first, roughly in order of importance.

1. **Calling the visitor "tú".** The rule "ustedes, never vosotros" covers talking to several people. The site talks to one visitor, so I used "tú" ("Revisa tu conexión", "la página que buscas", "Vuelve pronto"), as most Mexican sites do. Say if you want "usted".
2. **"Score" = "calificación".** "Top5 Score" stays in English. Everywhere else "score" is "calificación" (from the glossary's "Por qué esta calificación").
3. **"Competition" = "torneo"** ("Todos los torneos", "Por torneo"). The other option is "competencia".
4. **"Ranking" / "clasificación".** The glossary says "Sin clasificación", so ranked = "clasificado". In the match panel I kept "ranking" ("Nuevo en el ranking"), which Mexican fans also say.
5. **League names without "la".** "N.º 2 en Premier League", "Partidos de Champions League". Mexican writing usually says "en la Premier League" but "en La Liga", and one sentence cannot do both. Without the article all leagues are acceptable, and it matches the glossary's "en La Liga".
6. **Short league tags:** ENG → "ING", GER → "ALE". ESP, ITA, FRA and EUR are unchanged.
7. **Form letters** G, E, P, as requested (`form.W`, `form.D`, `form.L`).
8. **"League record"** → "Marca en liga" (`stats.clubsHome.wonDrawnLost`).
9. **"Timeline"** → "Minuto a minuto".
10. **"Matchday"** → "Jornada". **"Home / away"** → "Local / Visitante".
11. **"Per 90"** → "cada 90 min" (for example "Goles cada 90 min").
12. **"Key matchups"** → "Duelos clave". **"Spider graph"** → "Gráfica de araña". **"Streak badges"** → "Insignias de racha".
13. **"Strength"** (of a club) → "Fuerza". **"Waking up live data"** → "Activando los datos en vivo".
14. **"Table as of {time}"** → "Tabla actualizada: {time}".
15. **The club "best in each role" heading** is "{club}: los mejores en cada posición", which avoids guessing "de", "del" or "de la" before a club name. "Now {club}'s best {role}" is handled the same way.
16. **Gender:** like the English ("he", "his"), the Spanish treats players as men. All five role words are masculine, so "como {role}" and "el {role} típico" read correctly for every role.

## Sentences that need a code change to read correctly in Spanish

| Key | Problem | What the code would need |
| --- | --- | --- |
| `playerPage.notRankedAsIn` | When "All competitions" is selected, the sentence becomes "Sin clasificación como delantero en Todos los torneos." (capital T in the middle, and unnatural wording). English has the same capital letters. | A separate sentence for the all-competitions view. |
| `playerPage.notRankedIn` | Same problem: "Sin clasificación en Todos los torneos: …", and "ahí" does not fit. | A separate sentence for the all-competitions view. |

## Needed when Spanish is switched on (not part of this task)

- `src/app/text/text.mjs` must load `es.json` and choose the page's language.
- `src/app/text/format.mjs` needs Mexican Spanish (`es-MX`) as the default for Spanish, so dates read "5 dic 2026" and numbers "1,313.5". It currently follows the visitor's own Spanish setting first, so a visitor from Spain would see Spain's formats.
- Ordinals ("1st", "2nd") are written "N.º 1", "N.º 2" in Spanish.
- A few texts have singular and plural forms in Spanish where English has only one (for example "1 cambio" / "3 cambios"). The current code already picks the right one.
- Text that arrives from the data files in English (only used if the site does not recognise a badge or score ingredient) would stay in English.

## Navigation (34)

| Key | English | Spanish (Mexico) |
| --- | --- | --- |
| `pages.homeTitle` | Top5Stats – Top 5 European league stats | Top5Stats – Estadísticas Top 5 de las ligas europeas |
| `pages.description` | Top5Stats is an independent site showing the top 5 teams, scorers, assist providers, defenders and goalkeepers across the top 5 European football leagues and the Champions League. | Top5Stats es un sitio independiente que muestra los 5 mejores clubes, delanteros, creadores, defensas y porteros de las 5 principales ligas de Europa y de la Champions League. |
| `pages.title.league` | {league} · Top5Stats | {league} · Top5Stats |
| `pages.title.player` | {name} · Top5 Score · Top5Stats | {name} · Top5 Score · Top5Stats |
| `pages.title.club` | {name} · Top5Stats | {name} · Top5Stats |
| `pages.title.tab.clubs` | Clubs · Top5Stats | Clubes · Top5Stats |
| `pages.title.tab.strikers` | Strikers · Top5Stats | Delanteros · Top5Stats |
| `pages.title.tab.creators` | Creators · Top5Stats | Creadores · Top5Stats |
| `pages.title.tab.defenders` | Defenders · Top5Stats | Defensas · Top5Stats |
| `pages.title.tab.goalkeepers` | Goalkeepers · Top5Stats | Porteros · Top5Stats |
| `pages.title.leagueTab.clubs` | {league} clubs · Top5Stats | Clubes de {league} · Top5Stats |
| `pages.title.leagueTab.strikers` | {league} strikers · Top5Stats | Delanteros de {league} · Top5Stats |
| `pages.title.leagueTab.creators` | {league} creators · Top5Stats | Creadores de {league} · Top5Stats |
| `pages.title.leagueTab.defenders` | {league} defenders · Top5Stats | Defensas de {league} · Top5Stats |
| `pages.title.leagueTab.goalkeepers` | {league} goalkeepers · Top5Stats | Porteros de {league} · Top5Stats |
| `notFound.title` | Page not found · Top5Stats | Página no encontrada · Top5Stats |
| `notFound.heading` | Page not found | Página no encontrada |
| `notFound.body` | We could not find the page you asked for. | No encontramos la página que buscas. |
| `notFound.homeLink` | Go to the Top5Stats home page | Ir a la página de inicio de Top5Stats |
| `underConstruction.badge` | Coming soon | Próximamente |
| `underConstruction.heading` | Under Construction | En construcción |
| `underConstruction.body` | We're preparing the next matchday experience. Please check back soon. | Estamos preparando la próxima experiencia de día de partido. Vuelve pronto. |
| `leagues.la-liga.name` | La Liga | La Liga |
| `leagues.la-liga.chip` | ESP | ESP |
| `leagues.epl.name` | Premier League | Premier League |
| `leagues.epl.chip` | ENG | ING |
| `leagues.serie-a.name` | Serie A | Serie A |
| `leagues.serie-a.chip` | ITA | ITA |
| `leagues.bundesliga.name` | Bundesliga | Bundesliga |
| `leagues.bundesliga.chip` | GER | ALE |
| `leagues.ligue-1.name` | Ligue 1 | Ligue 1 |
| `leagues.ligue-1.chip` | FRA | FRA |
| `leagues.ucl.name` | Champions League | Champions League |
| `leagues.ucl.chip` | EUR | EUR |

## Tabs (21)

| Key | English | Spanish (Mexico) |
| --- | --- | --- |
| `tabs.top5` | Top 5 | Top 5 |
| `tabs.clubs` | Clubs | Clubes |
| `tabs.strikers` | Strikers | Delanteros |
| `tabs.creators` | Creators | Creadores |
| `tabs.defenders` | Defenders | Defensas |
| `tabs.goalkeepers` | Goalkeepers | Porteros |
| `categories.clubs.label` | Clubs | Clubes |
| `categories.clubs.leaderLabel` | Club | Club |
| `categories.clubs.noun` | club | club |
| `categories.strikers.label` | Strikers | Delanteros |
| `categories.strikers.leaderLabel` | Striker | Delantero |
| `categories.strikers.noun` | striker | delantero |
| `categories.creators.label` | Creators | Creadores |
| `categories.creators.leaderLabel` | Creator | Creador |
| `categories.creators.noun` | creator | creador |
| `categories.defenders.label` | Defenders | Defensas |
| `categories.defenders.leaderLabel` | Defender | Defensa |
| `categories.defenders.noun` | defender | defensa |
| `categories.goalkeepers.label` | Goalkeepers | Porteros |
| `categories.goalkeepers.leaderLabel` | Goalkeeper | Portero |
| `categories.goalkeepers.noun` | goalkeeper | portero |

## Cards (76)

| Key | English | Spanish (Mexico) |
| --- | --- | --- |
| `common.noCurrentData` | No current data | Sin datos actuales |
| `common.loading` | Loading… | Cargando… |
| `common.listSeparator` | ,  | ,  |
| `common.topScore` | Top5 Score | Top5 Score |
| `common.opponentsFaced` | Opponents faced | Rivales enfrentados |
| `stats.clubs.points` | Points | Puntos |
| `stats.clubs.wonDrawnLost` | Won–drawn–lost | Ganados, empatados, perdidos |
| `stats.clubs.goalsScored` | Goals scored | Goles anotados |
| `stats.clubs.goalsConceded` | Goals conceded | Goles recibidos |
| `stats.clubs.cleanSheets` | Clean sheets | Porterías en cero |
| `stats.clubsHome.points` | League points | Puntos en liga |
| `stats.clubsHome.wonDrawnLost` | League record | Marca en liga |
| `stats.clubsHome.goalsScored` | League goals scored | Goles anotados en liga |
| `stats.clubsHome.goalsConceded` | League goals conceded | Goles recibidos en liga |
| `stats.clubsHome.cleanSheets` | League clean sheets | Porterías en cero en liga |
| `stats.strikers.goals` | Goals | Goles |
| `stats.strikers.minutesPerGoal` | Minutes per goal | Minutos por gol |
| `stats.strikers.shotsOnTarget` | Shots on target | Tiros a gol |
| `stats.strikers.assists` | Assists | Asistencias |
| `stats.strikers.minutesPlayed` | Minutes played | Minutos jugados |
| `stats.creators.assists` | Assists | Asistencias |
| `stats.creators.keyPasses` | Key passes | Pases clave |
| `stats.creators.passAccuracyPct` | Pass accuracy % | Precisión de pase % |
| `stats.creators.successfulDribbles` | Successful dribbles | Regates completados |
| `stats.creators.minutesPlayed` | Minutes played | Minutos jugados |
| `stats.defenders.tackles` | Tackles | Entradas |
| `stats.defenders.interceptions` | Interceptions | Intercepciones |
| `stats.defenders.duelsWonPct` | Duels won % | Duelos ganados % |
| `stats.defenders.blocks` | Blocks | Bloqueos |
| `stats.defenders.teamCleanSheets` | Team clean sheets | Porterías en cero del equipo |
| `stats.goalkeepers.saves` | Saves | Atajadas |
| `stats.goalkeepers.savePct` | Save % | % de atajadas |
| `stats.goalkeepers.cleanSheets` | Clean sheets | Porterías en cero |
| `stats.goalkeepers.goalsConcededPerMatch` | Goals conceded per match | Goles recibidos por partido |
| `stats.goalkeepers.matchesPlayed` | Matches played | Partidos jugados |
| `topTab.currentLeaders` | Current leaders | Líderes actuales |
| `topTab.bestInEurope` | The best in Europe right now | Los mejores de Europa hoy |
| `topTab.leadersBlurb` | Leaders by Top5 Score across the five leagues and the Champions League. | Líderes por Top5 Score en las cinco ligas y la Champions League. |
| `categoryView.title` | Top 5 {category} | Top 5: {category} |
| `categoryView.leagueTable` | {league} table | Tabla de {league} |
| `categoryView.playerScoreNote` | A player's score here can differ from the home page, which compares all five leagues. | La calificación de un jugador aquí puede ser distinta a la de la página de inicio, que compara las cinco ligas. |
| `clubExtras.lastFiveLeague` | Last five league matches | Últimos cinco partidos de liga |
| `clubExtras.lastFiveChampions` | Last five matches | Últimos cinco partidos |
| `clubExtras.resultsSummary` | {results}, most recent last | {results}, el más reciente al final |
| `clubExtras.championsLeague` | Champions League | Champions League |
| `clubExtras.record` | {record} · {points} pts | {record} · {points} pts |
| `clubExtras.scoreUp` | · score +{value} | · calificación +{value} |
| `clubExtras.scoreDown` | · score −{value} | · calificación −{value} |
| `clubExtras.adjustmentTitle` | Champions League results add up to 3 points to the score or take away up to 1.5. | Los resultados de Champions League suman hasta 3 puntos a la calificación o restan hasta 1.5. |
| `form.W` | W | G |
| `form.D` | D | E |
| `form.L` | L | P |
| `form.won` | won | ganó |
| `form.drew` | drew | empató |
| `form.lost` | lost | perdió |
| `rankedCards.rankLabel` | Number {rank} | Número {rank} |
| `rankedCards.chooseLabel` | {name}, show why this score | {name}, ver por qué esta calificación |
| `rankedCards.chartsLabel` | Charts for this list | Gráficas de esta lista |
| `table.rank` | # | # |
| `table.name` | Name | Nombre |
| `table.asOf` | Table as of {time} | Tabla actualizada: {time} |
| `table.asOfChecking` | Table as of {time}. Checking for live numbers… | Tabla actualizada: {time}. Buscando cifras en vivo… |
| `rankMarker.new` | New | Nuevo |
| `rankMarker.up` | ▲{places} | ▲{places} |
| `rankMarker.down` | ▼{places} | ▼{places} |
| `rankMarker.wasBefore` | Was {rank} before {home} v {away} on {date} | Antes de {home} vs. {away} ({date}) era {rank} |
| `rankMarker.wasBeforeNoDate` | Was {rank} before {home} v {away} | Antes de {home} vs. {away} era {rank} |
| `rankMarker.wasBeforeLatest` | Was {rank} before the latest match | Antes del último partido era {rank} |
| `rankMarker.notRankedBefore` | Not ranked before {home} v {away} on {date} | Sin clasificación antes de {home} vs. {away} ({date}) |
| `rankMarker.notRankedBeforeNoDate` | Not ranked before {home} v {away} | Sin clasificación antes de {home} vs. {away} |
| `rankMarker.notRankedBeforeLatest` | Not ranked before the latest match | Sin clasificación antes del último partido |
| `scores.lastUpdated` | Last updated {time} | Última actualización: {time} |
| `scores.includesUpTo` | Includes matches up to {date} | Incluye partidos hasta {date} |
| `scores.updatedHourly` | Updated hourly after matches · last check {time} | Se actualiza cada hora después de los partidos · última revisión {time} |
| `scores.weight` | {value}% | {value}% |
| `scores.outOf100` | {score} out of 100 | {score} de 100 |

## Player page (47)

| Key | English | Spanish (Mexico) |
| --- | --- | --- |
| `playerPage.loadError.heading` | This page could not be loaded | No se pudo cargar esta página |
| `playerPage.loadError.body` | The data for this page is not available right now. Check your connection and try again. | Los datos de esta página no están disponibles en este momento. Revisa tu conexión e inténtalo de nuevo. |
| `playerPage.loadError.retry` | Try again | Intentar de nuevo |
| `playerPage.breadcrumb` | Breadcrumb | Ruta de navegación |
| `playerPage.competitions.label` | Competitions | Torneos |
| `playerPage.competitions.all` | All competitions | Todos los torneos |
| `playerPage.lastTopScore` | Last Top5 Score | Último Top5 Score |
| `playerPage.rank.europe` | No. {rank} {role} in Europe | N.º {rank} en Europa como {role} |
| `playerPage.rank.league` | No. {rank} {role} in {league} | N.º {rank} en {league} como {role} |
| `playerPage.rank.championsLeague` | No. {rank} {role} in the Champions League | N.º {rank} en la Champions League como {role} |
| `playerPage.aboveBest` | Above 90: better than last season's best | Más de 90: mejor que el mejor de la temporada pasada |
| `playerPage.notRanked.heading` | Not currently ranked | Sin clasificación por ahora |
| `playerPage.notRanked.body` | He has played fewer than half of his team's minutes this season, so he is not in the rankings right now. The numbers below are from {date}, the last day he was ranked. This page returns to normal as soon as he qualifies again. | Ha jugado menos de la mitad de los minutos de su equipo esta temporada, así que por ahora no aparece en la clasificación. Las cifras de abajo son del {date}, el último día que estuvo clasificado. Esta página volverá a la normalidad en cuanto vuelva a cumplir el requisito. |
| `playerPage.lastMatch.label` | Last match | Último partido |
| `playerPage.lastMatch.line` | {home} {homeGoals}–{awayGoals} {away} · {competition} · {date} | {home} {homeGoals}–{awayGoals} {away} · {competition} · {date} |
| `playerPage.lastMatch.lineNoCompetition` | {home} {homeGoals}–{awayGoals} {away} · {date} | {home} {homeGoals}–{awayGoals} {away} · {date} |
| `playerPage.lastMatch.score` | Score {before} → {now} | Calificación {before} → {now} |
| `playerPage.lastMatch.scoreNow` | Score {now} | Calificación {now} |
| `playerPage.lastMatch.still` | still No. {rank} | sigue como N.º {rank} |
| `playerPage.lastMatch.up` | up from No. {rank} | subió desde el N.º {rank} |
| `playerPage.lastMatch.down` | down from No. {rank} | bajó desde el N.º {rank} |
| `playerPage.lastMatch.newInRankings` | new in the rankings | nuevo en la clasificación |
| `playerPage.lastMatch.didNotPlay` | did not play | no jugó |
| `playerPage.lastMatch.separator` |  ·  |  ·  |
| `playerPage.stats.heading` | Season stats | Estadísticas de la temporada |
| `playerPage.matchesError` | The match list for this player could not be loaded. | No se pudo cargar la lista de partidos de este jugador. |
| `playerPage.why.heading` | Why this score | Por qué esta calificación |
| `playerPage.alsoRanked.heading` | Also ranked as a {role} | También clasificado como {role} |
| `playerPage.alsoRanked.link` | Show this page as a {role} | Ver esta página como {role} |
| `playerPage.roles.label` | Role | Posición |
| `playerPage.notRankedAsIn` | Not ranked as a {role} in {competition}. | Sin clasificación como {role} en {competition}. |
| `playerPage.notRankedIn` | Not ranked in {competition}: he has played fewer than half of his team's minutes there | Sin clasificación en {competition}: ha jugado menos de la mitad de los minutos de su equipo ahí |
| `playerPage.byCompetition.heading` | By competition | Por torneo |
| `playerPage.byCompetition.notRankedThere` | Not ranked | Sin clasificación |
| `playerPage.byCompetition.rank` | No. {rank} | N.º {rank} |
| `playerPage.byCompetition.notRanked` | Not currently ranked | Sin clasificación por ahora |
| `playerPage.matches.heading` | Matches | Partidos |
| `playerPage.matches.scrollLabel` | Matches table, scrolls sideways | Tabla de partidos, se desliza hacia los lados |
| `playerPage.matches.date` | Date | Fecha |
| `playerPage.matches.opponent` | Opponent | Rival |
| `playerPage.matches.result` | Result | Resultado |
| `playerPage.matches.minutes` | Min | Min |
| `playerPage.matches.didNotPlay` | Did not play | No jugó |
| `playerPage.matches.home` | Home | Local |
| `playerPage.matches.away` | Away | Visitante |
| `playerPage.matches.showFewer` | Show only the latest {count} | _one:_ Mostrar solo el más reciente<br>_other:_ Mostrar solo los {count} más recientes |
| `playerPage.matches.showAll` | Show all {count} matches | _one:_ Mostrar {count} partido<br>_other:_ Mostrar los {count} partidos |

## Club page (8)

| Key | English | Spanish (Mexico) |
| --- | --- | --- |
| `clubPage.lastFive` | Last five in the league | Últimos cinco en liga |
| `clubPage.lastFiveChampions` | Last five in the Champions League | Últimos cinco en Champions League |
| `clubPage.includes` | Includes {value} from the Champions League | Incluye {value} de la Champions League |
| `clubPage.matchesError` | The match list for this club could not be loaded. | No se pudo cargar la lista de partidos de este club. |
| `clubPage.best.heading` | {club}'s best in each role | {club}: los mejores en cada posición |
| `clubPage.best.none` | No ranked player yet | Todavía no hay jugador en la clasificación |
| `clubPage.matches.competition` | Competition | Torneo |
| `clubPage.matches.points` | Points | Puntos |

## Squad (15)

| Key | English | Spanish (Mexico) |
| --- | --- | --- |
| `clubPage.squad.heading` | Squad | Plantilla |
| `clubPage.squad.players` | _one:_ {count} player<br>_other:_ {count} players | _one:_ {count} jugador<br>_other:_ {count} jugadores |
| `clubPage.squad.score` | Top5 Score | Top5 Score |
| `clubPage.squad.notRanked` | Not ranked | Sin clasificación |
| `clubPage.squad.lastRanked` | last ranked {date} | última clasificación: {date} |
| `clubPage.squad.rank.europe` | No. {rank} in Europe | N.º {rank} en Europa |
| `clubPage.squad.rank.league` | No. {rank} in {league} | N.º {rank} en {league} |
| `clubPage.squad.rank.championsLeague` | No. {rank} in the Champions League | N.º {rank} en la Champions League |
| `clubPage.squad.minutes` | {minutes} min | {minutes} min |
| `clubPage.squad.share` | {share}% of the club's minutes | {share}% de los minutos del club |
| `clubPage.squad.shareBar` | Share of the club's minutes: {share}%. A player is ranked from 50%. | Porcentaje de los minutos del club: {share}%. Un jugador entra en la clasificación a partir de 50%. |
| `clubPage.squad.creator` | Creator {score} | Creador {score} |
| `clubPage.squad.creatorLabel` | {name}: creator view, Top5 Score {score} | {name}: vista como creador, Top5 Score {score} |
| `clubPage.squad.rule` | A player is ranked once he has played at least half of his team's minutes. | Un jugador entra en la clasificación cuando ha jugado al menos la mitad de los minutos de su equipo. |
| `clubPage.squad.unscored` | _one:_ {count} more has played this season but not enough to be scored.<br>_other:_ {count} more have played this season but not enough to be scored. | _one:_ {count} jugador más ha jugado esta temporada, pero no lo suficiente para tener calificación.<br>_other:_ {count} jugadores más han jugado esta temporada, pero no lo suficiente para tener calificación. |

## Charts (46)

| Key | English | Spanish (Mexico) |
| --- | --- | --- |
| `clubPage.season.scoreNote` | The line steps when the club's Top5 Score changes after a match. | La línea cambia de nivel cuando el Top5 Score del club se modifica después de un partido. |
| `clubPage.season.championsNote` | Champions League matches are shown but not added to the league total. They count toward the score through a separate adjustment. | Los partidos de Champions League se muestran, pero no se suman al total en liga. Cuentan para la calificación mediante un ajuste aparte. |
| `playerPage.season.heading` | This season | Esta temporada |
| `playerPage.season.buttons` | Choose what the chart shows | Elige qué muestra la gráfica |
| `playerPage.season.bestLine` | last season's best | el mejor de la temporada pasada |
| `playerPage.season.typicalLine` | last season's typical {role} | {role} típico de la temporada pasada |
| `playerPage.season.scoreNote` | The line steps when his Top5 Score changes after a match. A gap means he was not ranked. | La línea cambia de nivel cuando su Top5 Score se modifica después de un partido. Un hueco significa que no estaba clasificado. |
| `playerPage.season.scoreSummary` | Top5 Score over the season, {count} changes. Highest {high} on {highDate}, lowest {low} on {lowDate}, latest {now} on {nowDate}. | _one:_ Top5 Score durante la temporada, {count} cambio. Máximo {high} el {highDate}, mínimo {low} el {lowDate}, más reciente {now} el {nowDate}.<br>_other:_ Top5 Score durante la temporada, {count} cambios. Máximo {high} el {highDate}, mínimo {low} el {lowDate}, más reciente {now} el {nowDate}. |
| `playerPage.season.scorePoint` | {date}: {score} | {date}: {score} |
| `playerPage.season.scoreGap` | {date}: not ranked from this day | {date}: sin clasificación a partir de este día |
| `playerPage.season.notRankedLabel` | not ranked | sin clasificación |
| `playerPage.metric.points` | Points | Puntos |
| `playerPage.metric.goalDifference` | Goal difference | Diferencia de goles |
| `playerPage.metric.goalsScored` | Goals scored | Goles anotados |
| `playerPage.metric.goals` | Goals | Goles |
| `playerPage.metric.shotsOnTarget` | Shots on target | Tiros a gol |
| `playerPage.metric.assists` | Assists | Asistencias |
| `playerPage.metric.keyPasses` | Key passes | Pases clave |
| `playerPage.metric.minutes` | Minutes | Minutos |
| `playerPage.metric.dribbles` | Successful dribbles | Regates completados |
| `playerPage.metric.passAccuracy` | Pass accuracy | Precisión de pase |
| `playerPage.metric.tackles` | Tackles | Entradas |
| `playerPage.metric.interceptions` | Interceptions | Intercepciones |
| `playerPage.metric.duelsWonPct` | Duels won % | Duelos ganados % |
| `playerPage.metric.blocks` | Blocks | Bloqueos |
| `playerPage.metric.teamCleanSheets` | Team clean sheets | Porterías en cero del equipo |
| `playerPage.metric.saves` | Saves | Atajadas |
| `playerPage.metric.savePct` | Save % | % de atajadas |
| `playerPage.metric.goalsConceded` | Goals conceded | Goles recibidos |
| `playerPage.metric.cleanSheets` | Clean sheets | Porterías en cero |
| `playerPage.chart.league` | League | Liga |
| `playerPage.chart.championsLeague` | Champions League | Champions League |
| `playerPage.chart.runningTotal` | Running total | Total acumulado |
| `playerPage.chart.leagueTotal` | League total | Total en liga |
| `playerPage.chart.didNotPlay` | Did not play | No jugó |
| `playerPage.chart.lineDidNotPlay` | {date}, {opponent}, {for}–{against}: did not play | {date}, {opponent}, {for}–{against}: no jugó |
| `playerPage.chart.seasonSoFar` | Season so far | Temporada hasta ahora |
| `playerPage.chart.percentOf` | {value}% ({num} of {den}) | {value}% ({num} de {den}) |
| `playerPage.chart.vsHome` | v {opponent} (home) | vs. {opponent} (local) |
| `playerPage.chart.vsAway` | at {opponent} (away) | vs. {opponent} (visitante) |
| `playerPage.chart.result` | Result {for}–{against} | Resultado {for}–{against} |
| `playerPage.chart.hint` | Tap or hover a bar to see the match. | Toca una barra o pasa el cursor sobre ella para ver el partido. |
| `playerPage.chart.skipped` | _one:_ 1 match is left out because it has no figure for this.<br>_other:_ {count} matches are left out because they have no figure for this. | _one:_ Se omite 1 partido porque no tiene este dato.<br>_other:_ Se omiten {count} partidos porque no tienen este dato. |
| `playerPage.chart.summaryCount` | {metric} in each of {count} matches, with a running total. Season total {total}. | _one:_ {metric} en {count} partido, con total acumulado. Total de la temporada: {total}.<br>_other:_ {metric} en cada uno de {count} partidos, con total acumulado. Total de la temporada: {total}. |
| `playerPage.chart.summaryPercent` | {metric} in each of {count} matches, with the season so far. Season so far {total}%. | _one:_ {metric} en {count} partido, con la temporada hasta ahora. Temporada hasta ahora: {total}%.<br>_other:_ {metric} en cada uno de {count} partidos, con la temporada hasta ahora. Temporada hasta ahora: {total}%. |
| `playerPage.chart.line` | {date}, {opponent}, {for}–{against}: {metric} {value} | {date}, {opponent}, {for}–{against}: {metric} {value} |

## Spider graph (7)

| Key | English | Spanish (Mexico) |
| --- | --- | --- |
| `whyPanel.radarAxis` | {name} · {weight} | {name} · {weight} |
| `whyPanel.radarTypical` | typical | típico |
| `whyPanel.radarDescription` | Spider graph of the top five, with {name} chosen. Each axis runs from 0 to 100: {values}. | Gráfica de araña de los cinco mejores. Selección actual: {name}. Cada eje va de 0 a 100: {values}. |
| `whyPanel.radarValue` | {name}, {weight} of the score: {score} | {name}, {weight} de la calificación: {score} |
| `whyPanel.chipsLabel` | Choose which entry the graph highlights | Elige a quién resaltar en la gráfica |
| `whyPanel.radarNote` | Each axis runs from 0 at the centre to 100 at the edge. The ring is 50, last season's typical {role} on that measure. | Cada eje va de 0 en el centro a 100 en el borde. El anillo es 50, el {role} típico de la temporada pasada en ese rubro. |
| `whyPanel.radarNoteWithAdjustment` | Each axis runs from 0 at the centre to 100 at the edge. The ring is 50, last season's typical {role} on that measure. The Champions League adjustment is added after the axes are weighted. | Cada eje va de 0 en el centro a 100 en el borde. El anillo es 50, el {role} típico de la temporada pasada en ese rubro. El ajuste por Champions League se suma después de ponderar los ejes. |

## Match cards (50)

| Key | English | Spanish (Mexico) |
| --- | --- | --- |
| `matchStrip.ariaLabel` | Matches | Partidos |
| `matchStrip.heading` | Matches | Partidos |
| `matchStrip.live` | Live | En vivo |
| `matchStrip.legend` | Bar and number show each club's strength. | La barra y el número muestran la fuerza de cada club. |
| `matchStrip.waking` | Waking up live data, this can take a minute or two. | Activando los datos en vivo, esto puede tardar uno o dos minutos. |
| `matchStrip.noMatchesSoon` | No matches in the next few days | No hay partidos en los próximos días |
| `matchStrip.noMatches` | No matches | No hay partidos |
| `matchStrip.matchday` | Matchday {matchday} | Jornada {matchday} |
| `matchStrip.jumpToCompetition` | Jump to a competition | Ir a un torneo |
| `matchStrip.cardsSideways` | Match cards, scroll sideways | Tarjetas de partidos, desliza hacia los lados |
| `matchStrip.leagueCardsSideways` | {league} match cards, scroll sideways | Tarjetas de partidos de {league}, desliza hacia los lados |
| `matchStrip.groupLabel` | {league} matches | Partidos de {league} |
| `matchStrip.position` | {first} of {total} | {first} de {total} |
| `matchStrip.positionRange` | {first}–{last} of {total} | {first}–{last} de {total} |
| `matchStrip.previousMatches` | Previous matches | Partidos anteriores |
| `matchStrip.nextMatches` | Next matches | Partidos siguientes |
| `matchStrip.previousInGroup` | _one:_ Previous match, {league}<br>_other:_ Previous {count} matches, {league} | _one:_ Partido anterior, {league}<br>_other:_ {count} partidos anteriores, {league} |
| `matchStrip.nextInGroup` | _one:_ Next match, {league}<br>_other:_ Next {count} matches, {league} | _one:_ Partido siguiente, {league}<br>_other:_ {count} partidos siguientes, {league} |
| `matchStrip.refresh` | Refresh | Actualizar |
| `matchStrip.refreshLabel` | Refresh matches | Actualizar partidos |
| `matchStrip.chip.count` | {league} · {count} | {league} · {count} |
| `matchStrip.chip.loading` | {league} · loading | {league} · cargando |
| `matchStrip.chip.error` | {league} · no current data | {league} · sin datos actuales |
| `matchStrip.chip.none` | {league} · no matches | {league} · sin partidos |
| `matchStrip.chipLabel.count` | _one:_ {league}, {count} match. Go to {league}<br>_other:_ {league}, {count} matches. Go to {league} | _one:_ {league}, {count} partido. Ir a {league}<br>_other:_ {league}, {count} partidos. Ir a {league} |
| `matchStrip.chipLabel.loading` | {league}, loading. Go to {league} | {league}, cargando. Ir a {league} |
| `matchStrip.chipLabel.error` | {league}, no current data. Go to {league} | {league}, sin datos actuales. Ir a {league} |
| `matchStrip.chipLabel.none` | {league}, no matches. Go to {league} | {league}, sin partidos. Ir a {league} |
| `matchCard.today` | Today {time} | Hoy {time} |
| `matchCard.tomorrow` | Tomorrow {time} | Mañana {time} |
| `matchCard.dayAndTime` | {day} {time} | {day} {time} |
| `matchCard.provisionalDate` | {date} (provisional) | {date} (provisional) |
| `matchCard.timeToBeConfirmed` | Time to be confirmed | Horario por confirmar |
| `matchCard.awaitingScore` | {time} · awaiting score | {time} · esperando resultado |
| `matchCard.fullTime` | Full time | Final |
| `matchCard.suspended` | Suspended | Suspendido |
| `matchCard.postponed` | Postponed | Pospuesto |
| `matchCard.cancelled` | Cancelled | Cancelado |
| `matchCard.strengthTitle` | Strength {value} of 100 | Fuerza {value} de 100 |
| `live.halfTime` | Half time | Medio tiempo |
| `live.extraTime` | Extra time | Tiempos extra |
| `live.extraTimeAt` | Extra time {minute} | Tiempos extra {minute} |
| `live.extraTimeBreak` | Extra time break | Descanso de tiempos extra |
| `live.penalties` | Penalties | Penales |
| `live.liveAt` | Live {minute} | En vivo {minute} |
| `live.estimatedMinute` | Minute worked out from the kick-off time | Minuto calculado a partir de la hora de inicio |
| `live.minute` | {minute}' | {minute}' |
| `live.minuteWithAdded` | {minute}+{added}' | {minute}+{added}' |
| `live.firstHalfAdded` | 45+' | 45+' |
| `live.secondHalfAdded` | 90+' | 90+' |

## Match panel (43)

| Key | English | Spanish (Mexico) |
| --- | --- | --- |
| `ordinal` | _one:_ {ordinal}st<br>_two:_ {ordinal}nd<br>_few:_ {ordinal}rd<br>_other:_ {ordinal}th | _one:_ N.º {ordinal}<br>_other:_ N.º {ordinal} |
| `matchPanel.strength` | Strength {value} | Fuerza {value} |
| `matchPanel.summary` | {home} v {away} | {home} vs. {away} |
| `matchPanel.description` | Key matchups and ranked players for {home} v {away}. | Duelos clave y jugadores del ranking para {home} vs. {away}. |
| `matchPanel.descriptionWithView` | Key matchups and ranked players for {home} v {away}, from the {competition} lists. | Duelos clave y jugadores del ranking para {home} vs. {away}, según las listas de {competition}. |
| `matchPanel.versus` | v | vs. |
| `matchPanel.keyMatchups` | Key matchups | Duelos clave |
| `matchPanel.championsLeagueOnly` | Champions League matches only | Solo partidos de Champions League |
| `matchPanel.matchups.strikerVsDefender` | Home striker against away defender | Delantero local contra defensa visitante |
| `matchPanel.matchups.defenderVsStriker` | Home defender against away striker | Defensa local contra delantero visitante |
| `matchPanel.matchups.creators` | Creators | Creadores |
| `matchPanel.matchups.goalkeepers` | Goalkeepers | Porteros |
| `matchPanel.didNotPlay` | Did not play in this match | No jugó en este partido |
| `matchPanel.thisMatch` | This match: {stats} | En este partido: {stats} |
| `matchPanel.statPart` | {label} {value} | {label} {value} |
| `matchPanel.statSeparator` |  ·  |  ·  |
| `matchPanel.penaltiesSaved` | Penalties saved {value} | Penales atajados {value} |
| `matchPanel.newInRanking` | New in the ranking | Nuevo en el ranking |
| `matchPanel.rankUnchanged` | Rank unchanged, {rank} | Sin cambio de posición, {rank} |
| `matchPanel.rankMoved` | Rank {before} → {rank} | Posición {before} → {rank} |
| `matchPanel.scoreMoved` | Top5 Score {before} → {after} | Top5 Score {before} → {after} |
| `matchPanel.newLeader` | Now {club}'s best {role}, ahead of {player} | {club}: ahora es su mejor {role}, por delante de {player} |
| `matchPanel.rankIn` | {rank} in {competition} | {rank} en {competition} |
| `matchPanel.rankedHeading` | Ranked in the {competition} top 20 | En el top 20 de {competition} |
| `matchPanel.bestPlayerNote` | Best player means the highest Top5 Score at the club this season, not tonight's lineup. | El mejor jugador es el de mayor Top5 Score del club esta temporada, no según la alineación de hoy. |
| `matchPanel.notes.live` | Scores are from before this match. | Las calificaciones son de antes de este partido. |
| `matchPanel.notes.notIncluded` | Scores don't include this match yet. They update within about two hours of full time. | Las calificaciones todavía no incluyen este partido. Se actualizan unas dos horas después del final. |
| `timeline.heading` | Timeline | Minuto a minuto |
| `timeline.empty` | No goals or red cards yet | Todavía no hay goles ni tarjetas rojas |
| `timeline.line` | {minute} {event} | {minute} {event} |
| `timeline.lineWithPlayer` | {minute} {event} · {player} | {minute} {event} · {player} |
| `timeline.events.goal` | Goal | Gol |
| `timeline.events.penalty_goal` | Penalty goal | Gol de penal |
| `timeline.events.own_goal` | Own goal | Autogol |
| `timeline.events.missed_penalty` | Penalty missed | Penal fallado |
| `timeline.events.red_card` | Red card | Tarjeta roja |
| `matchStats.heading` | Match stats | Estadísticas del partido |
| `matchStats.possession` | Possession | Posesión |
| `matchStats.shots` | Shots | Tiros |
| `matchStats.shotsOnTarget` | Shots on target | Tiros a gol |
| `matchStats.corners` | Corners | Tiros de esquina |
| `matchStats.fouls` | Fouls | Faltas |
| `matchStats.saves` | Saves | Atajadas |

## Badges (15)

| Key | English | Spanish (Mexico) |
| --- | --- | --- |
| `streakBadge.spoken` | {label}. {detail} | {label}. {detail} |
| `badges.won-straight.label` | Won {count} straight | {count} victorias seguidas |
| `badges.won-straight.detailOverall` | Won each of their last {count} league and Champions League matches | Ganó sus últimos {count} partidos de liga y Champions League |
| `badges.won-straight.detailIn` | Won each of their last {count} {competition} matches | Ganó sus últimos {count} partidos de {competition} |
| `badges.unbeaten.label` | Unbeaten in {count} | {count} partidos sin perder |
| `badges.unbeaten.detailOverall` | Unbeaten in their last {count} league and Champions League matches | Sin perder en sus últimos {count} partidos de liga y Champions League |
| `badges.unbeaten.detailIn` | Unbeaten in their last {count} {competition} matches | Sin perder en sus últimos {count} partidos de {competition} |
| `badges.scored-straight.label` | Scored in {count} straight | Anotó en {count} partidos seguidos |
| `badges.scored-straight.detailOverall` | Scored in each of his last {count} league and Champions League appearances | Anotó en cada uno de sus últimos {count} partidos jugados en liga y Champions League |
| `badges.scored-straight.detailIn` | Scored in each of his last {count} {competition} appearances | Anotó en cada uno de sus últimos {count} partidos jugados en {competition} |
| `badges.ended-clean-sheet-run.label` | Ended a {count}-match clean-sheet run | Cortó una racha de {count} porterías en cero |
| `badges.ended-clean-sheet-run.detail` | Scored against {opponent}, who had kept {count} clean sheets in a row | Anotó contra {opponent}, que llevaba {count} porterías en cero seguidas |
| `badges.clean-sheets-straight.label` | {count} clean sheets in a row | {count} porterías en cero seguidas |
| `badges.clean-sheets-straight.detailOverall` | His team kept a clean sheet in each of his last {count} league and Champions League appearances | Su equipo no recibió gol en ninguno de sus últimos {count} partidos jugados en liga y Champions League |
| `badges.clean-sheets-straight.detailIn` | His team kept a clean sheet in each of his last {count} {competition} appearances | Su equipo no recibió gol en ninguno de sus últimos {count} partidos jugados en {competition} |

## Explanations (62)

| Key | English | Spanish (Mexico) |
| --- | --- | --- |
| `opponents.easy` | Easy | Fáciles |
| `opponents.average` | Average | Promedio |
| `opponents.hard` | Hard | Difíciles |
| `opponents.meter` | {level} ({steps} of 3) | {level} ({steps} de 3) |
| `opponents.infoButton` | What does Opponents faced mean? | ¿Qué significa Rivales enfrentados? |
| `opponents.infoTitle` | Opponents faced | Rivales enfrentados |
| `opponents.info` | How tough this schedule has been so far, compared with others in this list. Hard = toughest third, Average = middle third, Easy = gentlest third. Tougher opponents make each action count for more in the score. | Qué tan duro ha sido el calendario hasta ahora, comparado con los demás de esta lista. Difíciles = el tercio más duro, Promedio = el tercio de en medio, Fáciles = el tercio más accesible. Contra rivales más duros, cada acción vale más en la calificación. |
| `wherePanel.title` | Where the top {count} sit | _one:_ Dónde está el mejor<br>_other:_ Dónde están los {count} mejores |
| `wherePanel.typical` | Typical 50 | Típico 50 |
| `wherePanel.description` | Scale from 0 to 100. 50 is last season's typical {noun}. {items}. | Escala de 0 a 100. 50 es el {noun} típico de la temporada pasada. {items}. |
| `wherePanel.item` | Number {rank}, {name}: {score} | Número {rank}, {name}: {score} |
| `wherePanel.itemSeparator` | .  | .  |
| `wherePanel.summary` | Each dot is one of the top {count}: {scores}. The grey mark is 50, last season's typical {noun}. | _one:_ El punto es el mejor de la lista: {scores}. La marca gris es 50, el {noun} típico de la temporada pasada.<br>_other:_ Cada punto es uno de los {count} mejores: {scores}. La marca gris es 50, el {noun} típico de la temporada pasada. |
| `whyPanel.title` | Why {name} scores {score} | Por qué {name} tiene {score} de calificación |
| `whyPanel.rankLabel` | Number {rank} in the list. | Número {rank} de la lista. |
| `whyPanel.weightOfScore` | {weight} of score | {weight} de la calificación |
| `whyPanel.meterLabel` | {label}, {weight} of the score | {label}, {weight} de la calificación |
| `whyPanel.adjustment` | Champions League adjustment | Ajuste por Champions League |
| `whyPanel.adjustmentNone` | No change | Sin cambio |
| `whyPanel.adjustmentUp` | +{value} points | +{value} puntos |
| `whyPanel.adjustmentDown` | −{value} points | −{value} puntos |
| `whyPanel.note` | Each bar runs from 0 to 100. The grey mark is 50, last season's typical {noun} on that measure. | Cada barra va de 0 a 100. La marca gris es 50, el {noun} típico de la temporada pasada en ese rubro. |
| `whyPanel.noteWithAdjustment` | Each bar runs from 0 to 100. The grey mark is 50, last season's typical {noun} on that measure. The Champions League adjustment is added after the bars are weighted. | Cada barra va de 0 a 100. La marca gris es 50, el {noun} típico de la temporada pasada en ese rubro. El ajuste por Champions League se suma después de ponderar las barras. |
| `explanations.heading` | How this score is calculated | Cómo se calcula |
| `explanations.club` | We rank every club on league results, goal difference and recent form, adjusted for league strength and opponents, with five average matches added so nobody is judged on two or three results. Last season's typical club scores 50 and last season's best 90. Champions League results then add up to 3 points or take away up to 1.5. | Clasificamos a todos los clubes por sus resultados en liga, diferencia de goles y forma reciente, con ajustes por el nivel de la liga y los rivales, y sumamos cinco partidos promedio para que nadie sea juzgado por dos o tres resultados. El club típico de la temporada pasada tiene 50 y el mejor de la temporada pasada, 90. Después, los resultados de Champions League suman hasta 3 puntos o restan hasta 1.5. |
| `explanations.clubLeague` | We rank every club on league results, goal difference and recent form, adjusted for opponents, with five average matches added so nobody is judged on two or three results. Last season's typical club scores 50 and last season's best 90. Only matches in this competition count. | Clasificamos a todos los clubes por sus resultados en liga, diferencia de goles y forma reciente, con ajustes por los rivales, y sumamos cinco partidos promedio para que nadie sea juzgado por dos o tres resultados. El club típico de la temporada pasada tiene 50 y el mejor de la temporada pasada, 90. Solo cuentan los partidos de este torneo. |
| `explanations.clubChampionsLeague` | We rank every club on its Champions League results and goal difference, adjusted for opponents. Last season's typical Champions League club scores 50 and last season's best 90. Only Champions League matches count. | Clasificamos a todos los clubes por sus resultados y diferencia de goles en la Champions League, con ajustes por los rivales. El club típico de la Champions League de la temporada pasada tiene 50 y el mejor de la temporada pasada, 90. Solo cuentan los partidos de Champions League. |
| `explanations.player` | We score every player on what he does per 90 minutes, counting actions against tougher opponents and in tougher leagues for more. Last season's typical player in that role scores 50 and last season's best 90, so a score changes only when he plays. A player with few minutes is pulled toward average until he has played more. | Calificamos a cada jugador por lo que hace cada 90 minutos, y las acciones contra rivales más duros y en ligas más fuertes valen más. El jugador típico de esa posición la temporada pasada tiene 50 y el mejor de la temporada pasada, 90, así que una calificación solo cambia cuando juega. A un jugador con pocos minutos se le acerca al promedio hasta que juegue más. |
| `explanations.playerCompetition` | We score every player on what he does per 90 minutes, counting actions against tougher opponents and in tougher leagues for more. Last season's typical player scores 50 and last season's best 90. Only matches in this competition count. A player with few minutes is pulled toward average until he has played more. | Calificamos a cada jugador por lo que hace cada 90 minutos, y las acciones contra rivales más duros y en ligas más fuertes valen más. El jugador típico de la temporada pasada tiene 50 y el mejor de la temporada pasada, 90. Solo cuentan los partidos de este torneo. A un jugador con pocos minutos se le acerca al promedio hasta que juegue más. |
| `explanations.playerMinutes` | Players need at least half of their team's minutes to be ranked. | Los jugadores necesitan al menos la mitad de los minutos de su equipo para entrar en la clasificación. |
| `explanations.combined` | Scores here combine league and Champions League matches. | Aquí las calificaciones combinan los partidos de liga y de Champions League. |
| `explanations.opponentsHeading` | Opponents faced | Rivales enfrentados |
| `explanations.opponents.clubs` | We rate every opponent by the points it wins per game. This label shows whether this club's opponents so far were among the toughest, the middle or the gentlest third. | Calificamos a cada rival por los puntos que gana por partido. Esta etiqueta muestra si los rivales que ha enfrentado este club están en el tercio más duro, el de en medio o el más accesible. |
| `explanations.opponents.strikers` | We rate every opponent's defence by the goals it concedes and the points it wins. This label shows whether the defences this player has faced were among the toughest, the middle or the gentlest third. A goal or assist against a tough defence counts for more. | Calificamos la defensa de cada rival por los goles que recibe y los puntos que gana. Esta etiqueta muestra si las defensas que ha enfrentado este jugador están en el tercio más duro, el de en medio o el más accesible. Un gol o una asistencia contra una defensa dura vale más. |
| `explanations.opponents.creators` | We rate every opponent's defence by the goals it concedes and the points it wins. This label shows whether the defences this player has faced were among the toughest, the middle or the gentlest third. A goal or assist against a tough defence counts for more. | Calificamos la defensa de cada rival por los goles que recibe y los puntos que gana. Esta etiqueta muestra si las defensas que ha enfrentado este jugador están en el tercio más duro, el de en medio o el más accesible. Un gol o una asistencia contra una defensa dura vale más. |
| `explanations.opponents.defenders` | We rate every opponent's attack by the goals it scores and the points it wins. This label shows whether the attacks this player has faced were among the toughest, the middle or the gentlest third. Stopping a strong attack counts for more, and conceding to one counts for less. | Calificamos el ataque de cada rival por los goles que anota y los puntos que gana. Esta etiqueta muestra si los ataques que ha enfrentado este jugador están en el tercio más duro, el de en medio o el más accesible. Frenar un ataque fuerte vale más, y recibir un gol de ese ataque pesa menos. |
| `explanations.opponents.goalkeepers` | We rate every opponent's attack by the goals it scores and the points it wins. This label shows whether the attacks this player has faced were among the toughest, the middle or the gentlest third. Stopping a strong attack counts for more, and conceding to one counts for less. | Calificamos el ataque de cada rival por los goles que anota y los puntos que gana. Esta etiqueta muestra si los ataques que ha enfrentado este jugador están en el tercio más duro, el de en medio o el más accesible. Frenar un ataque fuerte vale más, y recibir un gol de ese ataque pesa menos. |
| `explanations.opponentsNote` | It describes the schedule, not the performance, and it evens out as the season goes on. | Describe el calendario, no el rendimiento, y se va emparejando conforme avanza la temporada. |
| `explanations.streakHeading` | Streak badges | Insignias de racha |
| `explanations.streak` | A badge marks a current run, such as goals in three or more appearances in a row. Badges use real match results and never change the Top5 Score. | Una insignia marca una racha vigente, como goles en tres o más partidos seguidos. Las insignias usan resultados reales y nunca cambian el Top5 Score. |
| `ingredients.leaguePointsPerGame` | League points per game | Puntos por partido en liga |
| `ingredients.goalDifferencePerGame` | Goal difference per game | Diferencia de goles por partido |
| `ingredients.goalDifferencePerGameChampionsLeague` | Champions League goal difference per game | Diferencia de goles por partido en Champions League |
| `ingredients.lastFivePoints` | Points from last five league matches | Puntos en los últimos cinco partidos de liga |
| `ingredients.pointsPerGame` | Champions League points per game | Puntos por partido en Champions League |
| `ingredients.strikerGoals90` | Goals per 90 (penalty = ½) | Goles cada 90 min (penal = ½) |
| `ingredients.shotsOn90` | Shots on target per 90 | Tiros a gol cada 90 min |
| `ingredients.assists90` | Assists per 90 | Asistencias cada 90 min |
| `ingredients.keyPasses90` | Key passes per 90 | Pases clave cada 90 min |
| `ingredients.dribbles90` | Successful dribbles per 90 | Regates completados cada 90 min |
| `ingredients.passAccuracyPct` | Pass accuracy % | Precisión de pase % |
| `ingredients.teamConcededPerMatch` | Team goals conceded per match | Goles recibidos por el equipo por partido |
| `ingredients.tacklesInterceptions90` | Tackles + interceptions per 90 | Entradas + intercepciones cada 90 min |
| `ingredients.duelsWonPct` | Duels won % | Duelos ganados % |
| `ingredients.blocks90` | Blocks per 90 | Bloqueos cada 90 min |
| `ingredients.goalsAssists90` | Goals + assists per 90 | Goles + asistencias cada 90 min |
| `ingredients.foulsCards90` | Fouls + cards per 90 | Faltas + tarjetas cada 90 min |
| `ingredients.savePct` | Save % | % de atajadas |
| `ingredients.keeperConceded90` | Goals conceded per 90 | Goles recibidos cada 90 min |
| `ingredients.cleanSheetRate` | Clean-sheet rate | % de porterías en cero |
| `ingredients.saves90` | Saves per 90 | Atajadas cada 90 min |
| `ingredientsShort.strikerGoals90` | Goals per 90 | Goles cada 90 min |

## Footer (1)

| Key | English | Spanish (Mexico) |
| --- | --- | --- |
| `footer.notice` | Top5Stats is an independent statistics site. It is not affiliated with, endorsed by or sponsored by any league, club, player or UEFA. All names are used for identification only. Data: football-data.org, API-Football. We count visits with Cloudflare Web Analytics, which uses no cookies. | Top5Stats es un sitio de estadísticas independiente. No está afiliado, avalado ni patrocinado por ninguna liga, club, jugador ni por la UEFA. Todos los nombres se usan únicamente como identificación. Datos: football-data.org, API-Football. Contamos las visitas con Cloudflare Web Analytics, que no usa cookies. |
