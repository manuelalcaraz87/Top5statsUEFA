# Design reference: the Top5Stats redesign

Approved by the owner on 28 Dec 2026. These files show the look and behaviour to build. They are not code to copy, they are not part of the site, and they must never be deployed or imported by the app.

| File | Shows |
|---|---|
| `home-and-leagues.html` | Home page and the six league pages (use its top menu). Desktop and phone. |
| `player.html` | Player page (Raphinha). |
| `club.html` | Club page (Barcelona). |
| `compare.html` | Compare (Raphinha against Lamine Yamal). |

Open each in a browser at 1280 px and at 390 px wide. All numbers are a snapshot of 27 Dec 2026.

## The owner's decisions

1. One theme on every page: the raised card, the condensed uppercase headings, the buttons and the top menu shown here. Player, club, Compare, "How it works" and the directory pages use it too.
2. No shields or badges for clubs anywhere. Names only. (Three-letter codes stay where a chart needs them.)
3. Top menu: All Europe, the six competitions, Compare. Always visible, no scroll bar. On phones it wraps to two rows. A search box ("Find a player or club") and the language switch sit beside the logo.
4. Matches are grouped by league, each group with its league name and matchday, the league with a live match first. On the home page, pills filter to one league and arrows scroll the row.
5. Phones: the ranking comes first. Above it sits a slim live strip, on phones only: the live match (or the next kick-off), how many more today, and a tap target that jumps to the matches section. Matches sit below the top-five list. Desktop keeps matches on top.
6. Under the podium, a top-five list: rank, name and club, Top5 Score, change since the last match, the season stats that are scored, and Compare. Then "Show top 20" and "Compare these five".
7. Player page: a hero card and a score card. Club page: the squad as a list. Compare: blue solid and orange dashed for the first two names.
8. A name is never cut off with "...". The name column gets the room it needs, and a long name wraps onto a second line before anything is shortened.
9. "Your Top 5" (re-weighting sliders) is not built.

## What the build must keep (all of it is live today)

- Score parts are shown on 0 to 100 through the existing display-scale helper. 50 is typical. Never show 120.
- One name per club, from the data files. Never a provider's spelling.
- Cards, lists and panels show the stats the file gives, in the file's order (rules v3.1). Nothing assumes a fixed count.
- "Show top 20" on player lists and "Show all clubs" on club tabs, present in the page's HTML when closed.
- Club tables: two orders (Top5 Score, points). The first column follows the order, a second column shows the other rank. Ranks, order and names come from the file; live standings supply numbers only.
- Streak badges, "opponents faced", rank-change markers, the "Few matches" mark, "How the Top5 Score works" links, Compare buttons and links.
- The plain HTML in every page file states what the app shows on first load. The sitemap and the ALLOW_INDEXING switch stay as they are. noindex stays on.
- No layout shift while loading (0.05 or less in total). Every state of the match row is the same height.
- English and Spanish (Mexico). Every text in the wording files with the same keys. No wording inside components.
- Reduced motion respected. Touch targets of 44 px or more on phones. Text contrast of 4.5 to 1 or better.
- No crests, league logos, photos or club colours. No new libraries for charts or animation.
- The podium scale is fixed: the ground is 50, the dashed line is 90, never rescaled per league. Blocks stand on a base so a league with lower scores still reads as a podium.
- "Movers" follow the "corrections are not moves" rule and draw from the top 20 of each list, not only the top five.

## Colours and type used in these files

- Page #0d0d0d. Card: gradient #20242b to #15171b, border #2a2e35, radius 20 px (26 px for the two stage cards), inner top highlight and a soft drop shadow.
- Text #f1f5f9; secondary #a9b5c6 and #c3cedb; nothing darker than #94a3b8 for text.
- Gold #f4c95d: the logo, rank 1 and Top5 Score numbers only. Crimson #c41e3a: the current page in the menu only.
- Category colours: strikers #F5B83D, creators #B79CF2, defenders #5FD0B5, goalkeepers #F28B82, clubs #7FA8E8. Used on tabs, podium blocks, bars and charts only.
- Compare lines: #56b4e9 solid, #fb923c dashed (then the two existing styles for a third and fourth name).
- Fonts: Barlow Condensed (headings and numbers) and Inter, hosted with the site. These files load them from Google for preview only.

## Build order

1. Shared style on every page, the top menu and search, no shields, matches grouped by league, the phone order with the live strip, names never cut.
2. Home page: podium, side panel and the top-five list.
3. Player and club pages re-laid out; Compare in the head-to-head layout.
4. League pages, the season race and movers.

One step per chat and pull request. Each gets an independent check before merging.
