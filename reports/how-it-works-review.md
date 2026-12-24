# How it works: page text for review

Written for: the owner, to read and correct before the pull request is merged.

The page lives at /how-it-works/ (English) and /es/como-funciona/ (Spanish). Left column: English. Right column: Spanish (Mexico). Every text below is in `src/app/text/en.json` and `es.json` under the same key. Tell me which sentences to change and I will change them in both languages.

Where a sentence already existed on the site, it is reused word for word and marked **(existing text)**. The percentages in the bars are **not** in the wording files: they are read from the live scores file when the site is built (this review shows today's values).

Page title: How the Top5 Score works · Top5Stats | Cómo funciona el Top5 Score · Top5Stats
Link text ("Why this score" panels and footer): How the Top5 Score works | Cómo funciona el Top5 Score

| English | Español |
|---|---|
| # How the Top5 Score works | # Cómo funciona el Top5 Score |
| What the number next to every club and player means, and what it cannot tell you. | Qué significa el número junto a cada club y jugador, y qué no puede decirte. |

## 1. What the Top5 Score is

| English | Español |
|---|---|
| **What the Top5 Score is** | **Qué es el Top5 Score** |
| The Top5 Score is one number from 0 to 100 for every club and every player in Europe's top five leagues and the Champions League. It puts clubs, and players in the same role, on one ruler, whichever league they play in. | El Top5 Score es un número de 0 a 100 para cada club y cada jugador de las cinco grandes ligas de Europa y la Champions League. Pone a los clubes, y a los jugadores de la misma posición, en una misma escala, sin importar en qué liga jueguen. |
| 50 is last season's typical club or player in that role. 90 is last season's best. Scores above 90 are rare: they mean better than anyone was last season. | 50 es el club o jugador típico de esa posición en la temporada pasada. 90 es el mejor de la temporada pasada. Una calificación mayor a 90 es rara: significa que es mejor que cualquiera en la temporada pasada. |
| Drawing: a 0 to 100 line with marks at 50 and 90. Last season's typical (50); Last season's best (90). | Dibujo: una línea de 0 a 100 con marcas en 50 y 90. El típico de la temporada pasada (50); El mejor de la temporada pasada (90). |

## 2. What every score shares

| English | Español |
|---|---|
| **What every score shares** | **Lo que tienen en común todas las calificaciones** |
| - Per 90 minutes. Players are measured on what they do for every 90 minutes on the pitch (clubs, on what they do per game), so a player is judged on what he does while he is on the pitch. | - Cada 90 minutos. A los jugadores se les mide por lo que hacen cada 90 minutos en la cancha (a los clubes, por lo que hacen por partido), así cada jugador se mide por lo que hace mientras está en la cancha. |
| - Tougher opponents and leagues count for more. An action against a strong opponent, or in a stronger league, is worth more than the same action against a weak one. | - Los rivales y las ligas más duros valen más. Una acción contra un rival fuerte, o en una liga más fuerte, vale más que la misma acción contra uno débil. |
| - Five matches of average play are mixed in. Everyone starts with five average matches, so one hot week cannot put anyone on top. The more a club or player plays, the less this matters. | - Se suman cinco partidos de juego promedio. Todos empiezan con cinco partidos promedio, así que una semana brillante no puede poner a nadie en la cima. Mientras más juega un club o jugador, menos pesa esto. |
| - Enough minutes. A player needs at least half of his team's minutes to be ranked. | - Suficientes minutos. Un jugador necesita al menos la mitad de los minutos de su equipo para entrar en la clasificación. |

## 3. The five categories

| English | Español |
|---|---|
| **The five categories** | **Las cinco categorías** |
| Each category has its own ingredients. The bars show how much each one counts towards the score. | Cada categoría tiene sus propios ingredientes. Las barras muestran cuánto cuenta cada uno en la calificación. |
| **Clubs** (existing text) We rank every club on its results first (points per game), then on goal difference, on how many more good chances it creates than it allows (expected goals, our data provider's estimate of what the chances were worth) and on shots on target, with a little weight on the last five matches. Everything is adjusted for league strength and opponents, with five average matches added so nobody is judged on two or three games. Last season's typical club scores 50 and last season's best 90; Champions League results then add up to 3 points or take away up to 1.5. | **Clubes** (texto existente) Clasificamos a todos los clubes primero por sus resultados (puntos por partido), luego por la diferencia de goles, por cuántas ocasiones buenas más crea que concede (goles esperados, la estimación de nuestro proveedor de datos de lo que valían las ocasiones) y por los tiros a gol, con un poco de peso en los últimos cinco partidos. Todo se ajusta por el nivel de la liga y los rivales, y se suman cinco partidos promedio para que nadie sea juzgado por dos o tres partidos. El club típico de la temporada pasada tiene 50 y el mejor de la temporada pasada, 90; después, los resultados de Champions League suman hasta 3 puntos o restan hasta 1.5. |
| Bars: League points per game 45%; Goal difference per game 20%; Expected goals difference per game 15%; Shots on target difference per game 10%; Points from last five league matches 10% | Barras: Puntos por partido en liga 45%; Diferencia de goles por partido 20%; Diferencia de goles esperados por partido 15%; Diferencia de tiros a gol por partido 10%; Puntos en los últimos cinco partidos de liga 10% |
| In the Champions League view the weights are: Champions League points per game 55%; Champions League goal difference per game 20%; Champions League expected goals difference per game 15%; Champions League shots on target difference per game 10% | En la vista de la Champions League los pesos son: Puntos por partido en la Champions League 55%; Diferencia de goles por partido en la Champions League 20%; Diferencia de goles esperados por partido en la Champions League 15%; Diferencia de tiros a gol por partido en la Champions League 10% |
| The card shows the same per-game figures the score is built on. | La ficha muestra las mismas cifras por partido con las que se calcula la calificación. |
| **Strikers** (existing text) We score strikers on goals (a penalty counts half), then assists, shots on target, shots and key passes, all per 90 minutes. Actions against tougher opponents and in tougher leagues count for more, and every player starts with five matches of average play, so a hot week cannot put him on top. Last season's typical striker scores 50 and last season's best 90. | **Delanteros** (texto existente) Calificamos a los delanteros por sus goles (un penal cuenta la mitad), luego asistencias, tiros a gol, tiros y pases clave, todo cada 90 minutos. Las acciones contra rivales más duros y en ligas más fuertes valen más, y cada jugador empieza con cinco partidos de juego promedio, así que una semana brillante no lo pone en la cima. El delantero típico de la temporada pasada tiene 50 y el mejor de la temporada pasada, 90. |
| Bars: Goals per 90 (penalty = ½) 45%; Assists per 90 20%; Shots on target per 90 15%; Shots per 90 10%; Key passes per 90 10% | Barras: Goles cada 90 min (penal = ½) 45%; Asistencias cada 90 min 20%; Tiros a gol cada 90 min 15%; Tiros cada 90 min 10%; Pases clave cada 90 min 10% |
| The cards show season totals; the score itself is calculated per 90 minutes. (existing text) | Las fichas muestran totales de la temporada; la calificación se calcula cada 90 minutos. (texto existente) |
| **Creators** (existing text) We score every player on the goals he sets up (assists count most, then key passes), his successful dribbles and his passing accuracy, per 90 minutes. Actions against tougher opponents and in tougher leagues count for more, and everyone starts with five matches of average play. Last season's typical midfielder or attacker scores 50 and last season's best 90. | **Creadores** (texto existente) Calificamos a cada jugador por los goles que prepara (las asistencias cuentan más, luego los pases clave), sus regates completados y su precisión de pase, cada 90 minutos. Las acciones contra rivales más duros y en ligas más fuertes valen más, y todos empiezan con cinco partidos de juego promedio. El mediocampista o atacante típico de la temporada pasada tiene 50 y el mejor de la temporada pasada, 90. |
| Bars: Assists per 90 40%; Key passes per 90 35%; Successful dribbles per 90 15%; Pass accuracy % 10% | Barras: Asistencias cada 90 min 40%; Pases clave cada 90 min 35%; Regates completados cada 90 min 15%; Precisión de pase % 10% |
| The cards show season totals; the score itself is calculated per 90 minutes. (existing text) | Las fichas muestran totales de la temporada; la calificación se calcula cada 90 minutos. (texto existente) |
| **Defenders** (existing text) We score defenders mostly on their own work: tackles and interceptions, duels won, blocks, goals and assists, and staying out of trouble (fouls and cards). One fifth of the score is how few goals his team conceded while he was on the pitch, adjusted for the attacks he faced, and everyone starts with five matches of average play. Last season's typical defender scores 50 and last season's best 90. | **Defensas** (texto existente) Calificamos a los defensas sobre todo por su propio trabajo: entradas e intercepciones, duelos ganados, bloqueos, goles y asistencias, y no meterse en problemas (faltas y tarjetas). Una quinta parte de la calificación es qué tan pocos goles recibió su equipo mientras él estaba en el campo, ajustado por los ataques que enfrentó, y todos empiezan con cinco partidos de juego promedio. El defensa típico de la temporada pasada tiene 50 y el mejor de la temporada pasada, 90. |
| Bars: Tackles + interceptions per 90 25%; Duels won % 25%; Team goals conceded per 90 while on the pitch 20%; Blocks per 90 10%; Goals + assists per 90 10%; Fouls + cards per 90 10% | Barras: Entradas + intercepciones cada 90 min 25%; Duelos ganados % 25%; Goles recibidos por su equipo cada 90 min con él en el campo 20%; Bloqueos cada 90 min 10%; Goles + asistencias cada 90 min 10%; Faltas + tarjetas cada 90 min 10% |
| The cards show season totals; the score itself is calculated per 90 minutes. (existing text) | Las fichas muestran totales de la temporada; la calificación se calcula cada 90 minutos. (texto existente) |
| **Goalkeepers** (existing text) We score goalkeepers on the share of shots on target they save, the goals they concede, their clean sheets and their saves, per 90 minutes. Shots from stronger attacks count for more, and every keeper starts with five matches of average play, so a few lucky games cannot put him on top. Last season's typical goalkeeper scores 50 and last season's best 90. | **Porteros** (texto existente) Calificamos a los porteros por el porcentaje de tiros a gol que atajan, los goles que reciben, sus porterías en cero y sus atajadas, cada 90 minutos. Los tiros de ataques más fuertes valen más, y cada portero empieza con cinco partidos de juego promedio, así que unos cuantos partidos con suerte no lo ponen en la cima. El portero típico de la temporada pasada tiene 50 y el mejor de la temporada pasada, 90. |
| Bars: Save % 45%; Goals conceded per 90 30%; Clean-sheet rate 15%; Saves per 90 10% | Barras: % de atajadas 45%; Goles recibidos cada 90 min 30%; % de porterías en cero 15%; Atajadas cada 90 min 10% |
| The cards show season totals; the score itself is calculated per 90 minutes. (existing text) | Las fichas muestran totales de la temporada; la calificación se calcula cada 90 minutos. (texto existente) |

## 4. Competitions

| English | Español |
|---|---|
| **Competitions** | **Torneos** |
| - Each competition page counts only its own matches. The Premier League page uses Premier League matches only, and the Champions League page uses Champions League matches only. | - La página de cada torneo cuenta solo sus propios partidos. La de la Premier League usa solo partidos de la Premier League, y la de la Champions League, solo partidos de la Champions League. |
| - The Europe view, on the home page, combines the five leagues and the Champions League. | - La vista de Europa, en la página de inicio, combina las cinco ligas y la Champions League. |
| - For clubs in the Europe view, Champions League results then add up to 3 points or take away up to 1.5. | - Para los clubes en la vista de Europa, los resultados de Champions League suman hasta 3 puntos o restan hasta 1.5. |
| - In the Champions League lists, "Few matches" means the club has played fewer than eight Champions League matches this season. That score can still move a lot. | - En las listas de la Champions League, “Pocos partidos” significa que el club ha jugado menos de ocho partidos de la Champions League esta temporada. Esa calificación todavía puede moverse mucho. |

## 5. When scores change

| English | Español |
|---|---|
| **When scores change** | **Cuándo cambian las calificaciones** |
| Scores are updated every hour after matches. A score changes when he plays, and it may also change slightly when our data provider finalises one of his past matches. | Las calificaciones se actualizan cada hora después de los partidos. Una calificación cambia cuando el jugador juega, y también puede cambiar un poco cuando nuestro proveedor de datos confirma las cifras finales de uno de sus partidos anteriores. |

## 6. What the score cannot do

| English | Español |
|---|---|
| **What the score cannot do** | **Lo que la calificación no puede hacer** |
| - A goalkeeper's score still depends a lot on the team in front of him: a strong defence lets through fewer and easier shots. No statistic we have separates the two fairly yet. (existing text) | - La calificación de un portero todavía depende mucho del equipo que tiene delante: una defensa fuerte deja pasar menos tiros y más fáciles. Todavía no tenemos una estadística que separe las dos cosas de forma justa. (texto existente) |
| - Expected goals are our data provider's estimate of how many goals a team's chances were worth, not something counted. The club score's expected goals part is only as good as that estimate. (existing text) | - Los goles esperados son la estimación de nuestro proveedor de datos de cuántos goles valían las oportunidades de un equipo, no algo que se cuente. La parte de goles esperados de la calificación de un club es tan buena como esa estimación. (texto existente) |
| - A striker's assists depend on his team-mates finishing the chances he creates. | - Las asistencias de un delantero dependen de que sus compañeros conviertan las oportunidades que él crea. |

## 7. Common questions

| English | Español |
|---|---|
| **Common questions** | **Preguntas frecuentes** |
| **Why is a player with fewer goals ranked above one with more?** | **¿Por qué un jugador con menos goles está arriba de uno con más?** |
| For a striker, goals are the biggest part of the score, but not the only one: assists, shots on target, shots and key passes count too, all per 90 minutes and against the level of the opponents. A player with fewer goals can be ahead if he scores more often per 90 minutes, faced tougher opponents or does more of the rest. "Why this score" on his page shows every ingredient. | En un delantero, los goles son la parte más grande de la calificación, pero no la única: también cuentan las asistencias, los tiros a gol, los tiros y los pases clave, todo cada 90 minutos y según el nivel de los rivales. Un jugador con menos goles puede ir arriba si anota más seguido cada 90 minutos, enfrentó rivales más duros o aporta más en lo demás. “Por qué esta calificación”, en su página, muestra cada ingrediente. |
| **Why does a penalty count as half a goal?** | **¿Por qué un gol de penal cuenta como medio gol?** |
| Penalties are scored about three times in four, whoever takes them, so a penalty goal says less about a striker than a goal from open play. In the score it counts as half a goal. The card still shows all of his goals. | Los penales se anotan unas tres de cada cuatro veces, sin importar quién los cobre, así que un gol de penal dice menos de un delantero que un gol de jugada. En la calificación cuenta como medio gol. La ficha sí muestra todos sus goles. |
| **Why is my player not ranked?** | **¿Por qué mi jugador no aparece en la clasificación?** |
| A player needs at least half of his team's minutes in that competition to be ranked. If he was injured, joined late or mostly sits on the bench, he can fall short, and he can drop out of a list without playing when his team plays without him. His club's page lists the whole squad. | Un jugador necesita al menos la mitad de los minutos de su equipo en ese torneo para entrar en la clasificación. Si estuvo lesionado, llegó a media temporada o casi siempre es suplente, puede quedarse corto, y puede salir de una lista sin jugar cuando su equipo juega sin él. La página de su club muestra la plantilla completa. |
| **Why did his score change on a day he did not play?** | **¿Por qué cambió su calificación un día en que no jugó?** |
| Our data provider finalises the statistics of a match some time after it ends, and sometimes corrects them. When that happens, the score of a player in that match can move slightly, even days later. | Nuestro proveedor de datos confirma las estadísticas de un partido un tiempo después de que termina, y a veces las corrige. Cuando eso pasa, la calificación de un jugador de ese partido puede moverse un poco, incluso días después. |
| **Why are Champions League scores lower?** | **¿Por qué las calificaciones de la Champions League son más bajas?** |
| Only Champions League matches count there, and a club plays few of them. The five matches of average play weigh heavily at first and pull every score towards 50, so scores build up as the competition goes on. | Ahí solo cuentan los partidos de la Champions League, y un club juega pocos. Los cinco partidos de juego promedio pesan mucho al principio y acercan todas las calificaciones a 50, así que van subiendo conforme avanza el torneo. |
| **Why do scores almost never reach 100?** | **¿Por qué las calificaciones casi nunca llegan a 100?** |
| 90 is last season's best, so reaching 100 means being clearly better than anyone was last season. The five matches of average play also pull everyone a little towards 50, so almost nobody gets there. | El 90 es lo mejor de la temporada pasada, así que llegar a 100 significa ser claramente mejor que cualquiera en la temporada pasada. Además, los cinco partidos de juego promedio acercan un poco a todos a 50, así que casi nadie llega. |
| **Where does the data come from?** | **¿De dónde vienen los datos?** |
| We collect each match after it has finished: the result, the statistics of every player and the statistics of both teams. The scores are then recalculated from those numbers every hour. | Registramos cada partido después de que termina: el resultado, las estadísticas de cada jugador y las de los dos equipos. Después, las calificaciones se recalculan con esas cifras cada hora. |

## 8. What changed and when

| English | Español |
|---|---|
| **What changed and when** | **Qué cambió y cuándo** |
| 20 Dec 2026 · Rules v3.1. Cards show what is scored. For strikers, assists now weigh more than shots on target. There is more room at the top of each ingredient. | 20 dic 2026 · Reglas v3.1. Las fichas muestran lo que se califica. En los delanteros, las asistencias ahora pesan más que los tiros a gol. Hay más margen en la parte alta de cada ingrediente. |
| 20 Dec 2026 · Rules v3.0. Five matches of average play for every player. Expected goals and shots on target now count for clubs. Defenders are judged mostly on their own work. | 20 dic 2026 · Reglas v3.0. Cinco partidos de juego promedio para todos los jugadores. Los goles esperados y los tiros a gol ahora cuentan para los clubes. A los defensas se les juzga sobre todo por su propio trabajo. |
| 5 Dec 2026 · Every score is measured against last season: 50 is typical, 90 is the best. | 5 dic 2026 · Cada calificación se mide contra la temporada pasada: 50 es lo típico y 90 lo mejor. |

## Phone labels (Spanish)

On a phone (under 640 px wide) these Spanish labels wrap onto three or four lines, so they get a shorter form. From 640 px up, and in English, nothing changes.

| Full label (tablet and desktop) | Phone form |
|---|---|
| Goles recibidos por su equipo cada 90 min con él en el campo | Recibidos con él cada 90 min (already existed; now also used in the home-page leader card and the player page tiles) |
| Ganados, empatados, perdidos | Récord G-E-P  |
| Porterías en cero del equipo | Equipo en cero  |
| Goles recibidos por su equipo cada 90 min con él en el campo | Recibidos con él cada 90 min (list of weights under "How it is calculated") |
| Diferencia de goles por partido en la Champions League | Dif. de goles, Champions League  |
| Diferencia de goles esperados por partido en la Champions League | Dif. de goles esperados, Champions League  |
| Diferencia de tiros a gol por partido en la Champions League | Dif. de tiros a gol, Champions League  |

Existing short forms that now also appear on phones in new places (leader card on the home page, season tiles on club and player pages, "How it is calculated" lists): Diferencia de goles por partido → Dif. de goles por partido; Diferencia de goles esperados por partido → Dif. de goles esp. por partido; Diferencia de tiros a gol por partido → Dif. de tiros a gol por partido; Puntos en los últimos cinco → Puntos, últimos cinco; Entradas + intercepciones → Entradas + intercep.; Goles cada 90 min (penal = ½) → Goles cada 90 min.
