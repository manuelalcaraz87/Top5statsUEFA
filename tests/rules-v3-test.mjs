// Checks that the site shows both kinds of scores file, the one it gets today (rules v2.5)
// and the new one (rules v3.0), in English and Spanish:   node tests/rules-v3-test.mjs
//
// It draws the real components to HTML (no browser) from two small fixtures in tests/fixtures/
// (one entry per category and list, cut from real files) and checks, for a club, a striker, a
// defender and a goalkeeper: how many ingredients are shown, in what order, with what weights and
// what labels, the "few matches" mark, the wording chosen for each version, and that nothing
// reads or needs penaltiesSaved.
import { createServer } from 'vite';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatDate } from '../src/app/text/format.mjs';
import { noteIsDue, noteDay, noteDayFor, RULES_UPDATED_ON, RULES_V30_UPDATED_ON } from '../src/app/data/rulesNote.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
let failures = 0;
const check = (label, ok, detail = '') => { console.log(`${ok ? 'pass' : 'FAIL'}  ${label}${ok || !detail ? '' : `\n      ${detail}`}`); if (!ok) failures++; };
const fixture = name => JSON.parse(readFileSync(join(root, 'tests/fixtures', name), 'utf8'));
const FILES = { '2.5': fixture('scores-v25.json'), '3.0': fixture('scores-v30.json') };

const server = await createServer({
  root, configFile: false, logLevel: 'silent', appType: 'custom',
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
  // One copy of the router for the test and for the components, so a Link finds the StaticRouter.
  ssr: { noExternal: ['react-router'] },
  plugins: [(await import('@vitejs/plugin-react')).default()],
});
const load = path => server.ssrLoadModule(path);

try {
  const { createElement: h } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { StaticRouter } = await load('react-router');
  const scores = await load('/src/app/services/scoresService.ts');
  const panels = await load('/src/app/components/top5/panels.tsx');
  const shared = await load('/src/app/components/top5/shared.tsx');
  const top5 = await load('/src/app/components/top5/top5Data.ts');
  const rankedCardsModule = await load('/src/app/components/top5/RankedCards.tsx');
  const homeList = await load('/src/app/components/home/HomeList.tsx');
  const rankedCards = rankedCardsModule;
  const charts = await load('/src/app/components/top5/charts.tsx');
  const matchPanel = await load('/src/app/components/MatchPanel.tsx');
  const { t } = await load('/src/app/text/text.mjs');
  const { formatOneDecimal } = await load('/src/app/text/format.mjs');

  // React 18 warns that layout effects do nothing on a server; that is not a problem here.
  const quiet = fn => { const e = console.error; console.error = () => {}; try { return fn(); } finally { console.error = e; } };
  const inLanguage = (language, fn) => { globalThis.location = { pathname: language === 'es' ? '/es/' : '/' }; return fn(); };
  const render = el => quiet(() => renderToStaticMarkup(h(StaticRouter, { location: '/' }, el)));
  const flat = html => html.replace(/<[^>]+>/g, '|').replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/\|+/g, '|');

  // ── Which rules a file was made under: read from the data, in one place ────
  check('v2.5 fixture is read as rules 2.5, v3.0 fixture as 3.0, no file as 2.5',
    scores.rulesVersionOf(FILES['2.5']) === '2.5' && scores.rulesVersionOf(FILES['3.0']) === '3.0' && scores.rulesVersionOf(null) === '2.5');
  check('the rulesVersion field decides; the xgDiffPerGame test is only the fallback when the field is missing',
    FILES['3.0'].rulesVersion === '3.0' && FILES['2.5'].rulesVersion === undefined
    && scores.rulesVersionOf({ ...FILES['3.0'], rulesVersion: undefined, categories: FILES['3.0'].categories }) === '3.0'
    && scores.rulesVersionOf({ ...FILES['3.0'], rulesVersion: '2.5' }) === '2.5'
    && scores.rulesVersionOf({ ...FILES['2.5'], rulesVersion: '3.0' }) === '3.0');
  check('player and club page files are decided from their own field alone',
    scores.rulesVersionOfPageFile({ rulesVersion: '3.0', views: {} }) === '3.0' && scores.rulesVersionOfPageFile({ views: {} }) === '2.5'
    && scores.rulesVersionOfPageFile({ rulesVersion: '2.5' }) === '2.5' && scores.rulesVersionOfPageFile(null) === '2.5');
  const pageSource = ['PlayerPage', 'ClubPage'].map(n => readFileSync(join(root, `src/app/components/player/${n}.tsx`), 'utf8')).join('\n');
  check('player and club pages do not use the scores file for wording', !/useScores|useRulesVersion|loadScores|HowCalculatedFromFile|<RulesNote \/>/.test(pageSource));

  // ── The words for the new ingredients (the owner's glossary), both languages ─
  const GLOSSARY_ES = {
    shots90: 'Tiros cada 90 min',
    onPitchConceded90: 'Goles recibidos por su equipo cada 90 min con él en el campo',
    xgDiffPerGame: 'Diferencia de goles esperados por partido',
    'xgDiffPerGame@champions-league': 'Diferencia de goles esperados por partido en la Champions League',
    sotDiffPerGame: 'Diferencia de tiros a gol por partido',
    'sotDiffPerGame@champions-league': 'Diferencia de tiros a gol por partido en la Champions League',
  };
  for (const [id, expected] of Object.entries(GLOSSARY_ES)) {
    const [key, list] = id.split('@');
    const item = { key, label: 'ENGLISH FROM THE FILE' };
    const es = inLanguage('es', () => [scores.ingredientName(item, list ?? 'overall'), scores.ingredientName(item, list ?? 'overall', true)]);
    const en = inLanguage('en', () => [scores.ingredientName(item, list ?? 'overall'), scores.ingredientName(item, list ?? 'overall', true)]);
    check(`Spanish label for ${id}`, es[0] === expected, es[0]);
    check(`Spanish short form for ${id} exists and is not the file's English`, es[1] !== item.label && es[1].length > 0 && es[1].length <= expected.length, es[1]);
    check(`English label and short form for ${id} come from the wording file`, en[0] !== item.label && en[1] !== item.label && en[1].length <= en[0].length, en.join(' / '));
  }
  check('the old defender ingredient is still worded for now', inLanguage('en', () => scores.ingredientName({ key: 'teamConcededPerMatch', label: 'x' }, 'overall')) === 'Team goals conceded per match');

  // ── Ingredient lists: count, order, weights, labels, in both languages ─────
  const CASES = [
    { name: 'club (all competitions)', cat: 'club', id: 'clubs', list: 'overall', n: { '2.5': 3, '3.0': 5 }, spider: true },
    { name: 'club (Champions League)', cat: 'club', id: 'clubs', list: 'champions-league', n: { '2.5': 2, '3.0': 4 }, spider: { '2.5': false, '3.0': true } },
    { name: 'striker', cat: 'striker', id: 'strikers', list: 'overall', n: { '2.5': 4, '3.0': 5 }, spider: true },
    { name: 'defender', cat: 'defender', id: 'defenders', list: 'overall', n: { '2.5': 6, '3.0': 6 }, spider: true },
    { name: 'goalkeeper', cat: 'goalkeeper', id: 'goalkeepers', list: 'overall', n: { '2.5': 4, '3.0': 4 }, spider: true },
  ];
  const entryOf = (version, c) => {
    const e = FILES[version].categories[c.cat][c.list][0];
    return {
      key: `${c.list}-${c.id}-${e.rank}-${e.name}`, name: e.name, club: e.club, league: '', top5Score: e.score,
      opponentsFaced: null, stats: [], ingredients: e.ingredients, badge: null, form: null, championsLeague: null,
      fewMatches: e.fewMatches === true,
    };
  };
  for (const version of ['2.5', '3.0']) {
    for (const c of CASES) {
      for (const language of ['en', 'es']) {
        const entry = entryOf(version, c);
        const file = FILES[version].categories[c.cat][c.list][0].ingredients;
        const html = inLanguage(language, () => render(h(panels.WhyPanel, { entries: [entry], chosenIndex: 0, onChoose: () => {}, category: top5.CATEGORIES[c.id] })));
        const text = flat(html);
        const label = `${c.name}, rules ${version}, ${language}`;
        check(`${label}: ${c.n[version]} ingredients drawn`, file.length === c.n[version] && (html.match(/data-spoke-key/g) ?? []).length + (html.match(/role="meter"/g) ?? []).length === c.n[version]);
        const wantSpider = typeof c.spider === 'object' ? c.spider[version] : c.spider;
        check(`${label}: ${wantSpider ? 'spider graph list' : 'bars'}`, wantSpider ? html.includes('data-spoke-key') : html.includes('role="meter"'));
        // The rows, in the file's order, each with its weight and score from the file.
        let from = 0, ok = true, detail = '';
        file.forEach((item, i) => {
          const name = inLanguage(language, () => scores.ingredientName(item, c.list, true));
          const weight = inLanguage(language, () => scores.formatWeight(item.weight));
          const weightText = inLanguage(language, () => t('whyPanel.weightOfScore', { weight }));
          const shown = formatOneDecimal(language, item.score);
          const row = wantSpider ? `|${i + 1}|${name}| · ${weightText}|${shown}|` : `|${name}|${weightText}|${shown}|`;
          const at = text.indexOf(row, from);
          if (at < 0) { ok = false; detail += `missing ${row} `; } else from = at;
        });
        check(`${label}: order, weights, labels and scores follow the file`, ok, detail);
        check(`${label}: weights add up to 100`, Math.abs(file.reduce((sum, i) => sum + i.weight, 0) - 100) < 0.01);
        if (language === 'es') {
          const english = file.filter(item => inLanguage('es', () => scores.ingredientName(item, c.list)) === item.label);
          check(`${label}: no ingredient left in English`, english.length === 0, english.map(i => i.key).join(', '));
        }
      }
    }
  }
  check('the new keys come in the file in the order the handover gives', (() => {
    const keys = c => FILES['3.0'].categories[c.cat][c.list][0].ingredients.map(i => i.key).join();
    return keys(CASES[0]) === 'leaguePointsPerGame,goalDifferencePerGame,xgDiffPerGame,sotDiffPerGame,lastFivePoints'
      && keys(CASES[1]) === 'pointsPerGame,goalDifferencePerGame,xgDiffPerGame,sotDiffPerGame'
      && keys(CASES[2]) === 'strikerGoals90,shotsOn90,shots90,assists90,keyPasses90'
      && keys(CASES[3]).startsWith('tacklesInterceptions90,duelsWonPct,onPitchConceded90');
  })());

  // ── The "few matches" mark ─────────────────────────────────────────────────
  for (const language of ['en', 'es']) {
    const mark = language === 'es' ? 'Pocos partidos' : 'Few matches';
    const tip = {
      en: { player: 'His club has played fewer than 8 Champions League matches this season.', club: 'This club has played fewer than 8 Champions League matches this season.' },
      es: { player: 'Su club ha jugado menos de 8 partidos de la Champions League esta temporada.', club: 'Este club ha jugado menos de 8 partidos de la Champions League esta temporada.' },
    }[language];
    const ring = (version, c, subject) => inLanguage(language, () => render(h(charts.ScoreRing, { score: 50, colour: '#fff', fewMatches: FILES[version].categories[c.cat][c.list][0].fewMatches ? subject : undefined })));
    const chip = (version, c, subject) => inLanguage(language, () => render(h(charts.ScoreChip, { score: 50, colour: '#fff', fewMatches: FILES[version].categories[c.cat][c.list][0].fewMatches ? subject : undefined })));
    const v3 = ring('3.0', CASES[1], 'club');
    check(`few matches (${language}): Champions League club in a v3.0 file shows the mark as a button with the tooltip for screen readers`,
      v3.includes(`<button`) && flat(v3).includes(`|${mark}|`) && v3.includes(tip.club) && v3.includes('aria-describedby'));
    check(`few matches (${language}): the same mark beside a table score chip`, flat(chip('3.0', CASES[1], 'club')).includes(`|${mark}|`));
    check(`few matches (${language}): a player's tooltip speaks of "his" club`, flat(ring('3.0', { cat: 'striker', list: 'champions-league' }, 'player')).includes(tip.player));
    check(`few matches (${language}): a missing field (v2.5, or any list but the Champions League) means no mark`,
      !ring('2.5', CASES[1], 'club').includes('button') && !ring('3.0', CASES[0], 'club').includes('button') && !chip('2.5', CASES[1], 'club').includes('button'));
  }
  check('few matches never changes a score or a rank', FILES['3.0'].categories.club['champions-league'][0].fewMatches === true && entryOf('3.0', CASES[1]).top5Score === FILES['3.0'].categories.club['champions-league'][0].score);

  // The match panel leader: mark on Champions League leaders only; a goalkeeper with no penaltiesSaved anywhere is fine.
  for (const version of ['2.5', '3.0']) {
    const e = FILES[version].categories.goalkeeper['champions-league'][0];
    const leader = {
      category: 'goalkeeper', name: e.name, addressName: null, club: e.club, clubAddressName: null, score: e.score, rank: e.rank,
      fewMatches: e.fewMatches === true, stats: [e.stats.saves, e.stats.savePct, e.stats.cleanSheets],
      change: { played: true, matchStats: e.change?.matchStats ?? { saves: 3, cleanSheets: 0 }, rankBefore: 4, scoreBefore: 40, previousLeader: null },
    };
    const noPenalties = { ...leader, change: { ...leader.change, matchStats: { saves: 3, cleanSheets: 0 } } };
    let html = '';
    let threw = null;
    try { html = inLanguage('en', () => render(h(matchPanel.PlayerSide, { category: 'goalkeeper', player: noPenalties, align: 'left', viewLeague: 'ucl' }))); } catch (err) { threw = err; }
    check(`match panel (rules ${version}): a goalkeeper whose match numbers have no penaltiesSaved draws without error`, !threw && flat(html).includes('Saves|') || flat(html).includes('Saves'), String(threw));
    check(`match panel (rules ${version}): Champions League leader ${version === '3.0' ? 'has' : 'has no'} the few matches mark`, html.includes('data-few-matches') === (version === '3.0'));
    const lines = inLanguage('en', () => matchPanel.changeLines('goalkeeper', leader, 'goalkeeper', ['Saves', 'Save %', 'Clean sheets', 'Goals conceded per match', 'Matches played']));
    check(`match panel (rules ${version}): no "penalties saved" line, with the field present or absent`, !lines.join(' ').toLowerCase().includes('penalt'));
  }
  const sources = [];
  (function walk(dir) {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(tsx?|mjs|json)$/.test(name)) sources.push(path);
    }
  })(join(root, 'src'));
  check('nothing in src reads or words penaltiesSaved', sources.every(f => !readFileSync(f, 'utf8').includes('penaltiesSaved')));

  // ── Explanations: v3.0 wording only for a v3.0 file ────────────────────────
  const explain = (language, id, inCompetition, leagueId, rules) => inLanguage(language, () => flat(render(h(shared.HowCalculatedText, {
    id, inCompetition, list: scores.listForLeague(leagueId), ingredients: null, rules,
  }))));
  const DNP = { en: 'a day he did not play', es: 'un día en que no jugó' };
  const ONLY = { en: 'a score changes only when he plays', es: 'una calificación solo cambia cuando juega' };
  for (const language of ['en', 'es']) {
    const home25 = explain(language, 'strikers', false, undefined, '2.5');
    const home30 = explain(language, 'strikers', false, undefined, '3.0');
    check(`explanations (${language}): v2.5 players text is today's and does not say a score can move on a day he did not play`, home25.toLowerCase().includes(ONLY[language]) && !home25.includes(DNP[language]));
    check(`explanations (${language}): v3.0 players text says a score can move on a day he did not play, and not "only when he plays"`, home30.includes(DNP[language]) && !home30.toLowerCase().includes(ONLY[language]));
    check(`explanations (${language}): v3.0 club text names expected goals and shots on target`, /goles esperados|expected goals/.test(explain(language, 'clubs', false, undefined, '3.0')) && /tiros a gol|shots on target/.test(explain(language, 'clubs', true, 'epl', '3.0')));
    check(`explanations (${language}): v3.0 Champions League texts speak of "few matches", league texts do not`,
      /ocos partidos|few matches/.test(explain(language, 'strikers', true, 'ucl', '3.0')) && /ocos partidos|few matches/.test(explain(language, 'clubs', true, 'ucl', '3.0'))
      && !/ocos partidos|few matches/.test(explain(language, 'strikers', true, 'epl', '3.0')) && !/ocos partidos|few matches/.test(explain(language, 'clubs', true, 'epl', '3.0')));
    check(`explanations (${language}): v2.5 texts never speak of "few matches"`, !/ocos partidos|few matches/.test(['clubs', 'goalkeepers'].map(id => explain(language, id, true, 'ucl', '2.5')).join(' ')));
  }
  const spanish = ['clubs', 'strikers', 'creators', 'defenders', 'goalkeepers'].flatMap(id => [false, true].map(inC => explain('es', id, inC, inC ? 'ucl' : undefined, '3.0'))).join(' ');
  check('Spanish v3.0 texts say "calificación", "torneo", "clasificación", never "ranking"', !/ranking/i.test(spanish) && /calificaci/.test(spanish));
  const es = JSON.parse(readFileSync(join(root, 'src/app/text/es.json'), 'utf8'));
  const waiting = JSON.stringify([es.explanationsV3, es.howItWorks, es.fewMatches, es.rulesNote]);
  check('Spanish wording for this task has no "ranking", "puntuación" or "competición"', !/ranking|puntuaci[oó]n|competici[oó]n/i.test(waiting));
  check('the five category texts and the two limits are kept in both wording files', ['clubs', 'strikers', 'creators', 'defenders', 'goalkeepers'].every(k => es.howItWorks[k]) && es.howItWorks.limits.goalkeepers && es.howItWorks.limits.expectedGoals);

  // ── The one-line note ──────────────────────────────────────────────────────
  check('the v3.0 note keeps its own day, 20 Dec 2026', RULES_V30_UPDATED_ON === '2026-12-20' && noteDayFor('3.0') === '2026-12-20' && noteDayFor('2.5') === '');
  check('an empty date shows nothing', !noteIsDue(''));
  const { RulesNoteView } = await load('/src/app/components/RulesNote.tsx');
  const noteHtml = (language, rules, date, now) => inLanguage(language, () => render(h(RulesNoteView, { rules, day: date, now })));
  const during = new Date('2026-12-25T10:00:00Z');
  const expected = { en: 'Scores were recalculated with updated rules on Dec 20, 2026.', es: 'Las calificaciones se recalcularon con reglas actualizadas el 20 dic 2026.' };
  for (const language of ['en', 'es']) {
    const html = noteHtml(language, '3.0', '2026-12-20', during);
    check(`the ${language} note says: ${expected[language]}`, flat(html).includes(expected[language]), flat(html));
    check(`the ${language} note has a close button`, /data-rules-note/.test(html) && /<button/.test(html));
  check(`the ${language} note is hidden for v2.5, after 14 days and before the day`, !noteHtml(language, '2.5', '2026-12-20', during) && !noteHtml(language, '3.0', '2026-12-20', new Date('2027-01-03T00:00:00Z')) && !noteHtml(language, '3.0', '2026-12-20', new Date('2026-12-19T23:00:00Z')));
  }
  check('English and Spanish notes differ and Spanish does not say "ranking"', flat(noteHtml('en', '3.0', '2026-12-20', during)) !== flat(noteHtml('es', '3.0', '2026-12-20', during)) && !/ranking/i.test(noteHtml('es', '3.0', '2026-12-20', during)));
  const day = new Date('2027-01-05T00:00:00Z');
  check('the note shows from the day itself for 14 days, then stops', noteIsDue('2027-01-05', new Date(day.getTime() + 3600e3)) && noteIsDue('2027-01-05', new Date(day.getTime() + 13.99 * 864e5)) && !noteIsDue('2027-01-05', new Date(day.getTime() + 14 * 864e5)) && !noteIsDue('2027-01-05', new Date(day.getTime() - 1)));
  check('a date that is not a real day shows nothing', noteDay('2027-02-30') === null && noteDay('soon') === null && !noteIsDue('05/01/2027', day));
  // ═══ Rules v3.1 ═══════════════════════════════════════════════════════════
  const V31 = fixture('scores-v31.json');
  const fileEntry = (cat, list, i = 0) => V31.categories[cat][list][i];
  const ID_OF = { club: 'clubs', striker: 'strikers', creator: 'creators', defender: 'defenders', goalkeeper: 'goalkeepers' };
  // Names are drawn as plain text here (no addresses), so no router is needed.
  const entry31 = (cat, list = 'overall', i = 0) => ({ ...top5.entryFromFile(ID_OF[cat], fileEntry(cat, list, i), list, null, '3.1'), addressName: null, clubAddressName: null });
  const { CARD_KEYS } = await load('/src/app/data/statsV31.mjs');
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const dtdd = html => [...html.matchAll(/<dt[^>]*>(.*?)<\/dt><dd[^>]*>(.*?)<\/dd>/g)].map(m => [flat(m[1]).replace(/^\||\|$/g, ''), flat(m[2]).replace(/^\||\|$/g, '')]);
  const drawCards = (language, id, entries) => inLanguage(language, () => render(h(rankedCards.RankedCards, { category: top5.CATEGORIES[id], entries })));
  const leaderData = () => Object.fromEntries(Object.values(ID_OF).map(id => [id, { entries: [entry31(Object.keys(ID_OF).find(c => ID_OF[c] === id))], loading: false, lastUpdated: null }]));

  // ── Which rules: 3.1 is known, anything newer reads as the newest known ─────
  check('rulesVersion "3.1" is read as 3.1, in the scores file and in page files',
    scores.rulesVersionOf(V31) === '3.1' && scores.rulesVersionOfPageFile({ rulesVersion: '3.1' }) === '3.1');
  check('rulesVersion newer than 3.1 (3.2, 3.10, 4.0) falls back to the newest known, not the oldest',
    ['3.2', '3.10', '4.0', '12.1'].every(v => scores.rulesVersionOfPageFile({ rulesVersion: v }) === '3.1' && scores.rulesVersionOf({ ...V31, rulesVersion: v }) === '3.1'));
  check('3.0, 2.5, a missing or unreadable rulesVersion keep their meaning',
    scores.rulesVersionOfPageFile({ rulesVersion: '3.0' }) === '3.0' && scores.rulesVersionOfPageFile({ rulesVersion: '2.5' }) === '2.5'
    && scores.rulesVersionOfPageFile({}) === '2.5' && scores.rulesVersionOfPageFile({ rulesVersion: 'soon' }) === '2.5');
  check('rules v3.0 entries are built as before: five stats, no v3.1 fields', (() => {
    const e = top5.entryFromFile('strikers', FILES['3.0'].categories.striker.overall[0], 'overall', null, '3.0');
    return e.stats.length === 5 && e.statKeys === undefined && e.statBlock === undefined && e.ingredientMax === undefined;
  })());

  // ── Cards: the file's stats, in the file's order, in both languages ─────────
  // Labels are the short forms the cards use; values are whole-season numbers (a rate or percentage only where the file publishes it once).
  const CARDS = {
    striker: { en: ['Goals', 'Assists', 'Shots on target', 'Shots', 'Key passes', 'Minutes played'], es: ['Goles', 'Asistencias', 'Tiros a gol', 'Tiros', 'Pases clave', 'Minutos jugados'], values: ['29', '5', '37', '54', '43', '1568'] },
    creator: { en: ['Assists', 'Key passes', 'Successful dribbles', 'Pass accuracy', 'Minutes played'], es: ['Asistencias', 'Pases clave', 'Regates completados', 'Precisión de pase', 'Minutos jugados'], values: ['11', '74', '32', '89.5%', '1392'] },
    defender: { en: ['Tackles + intercept.', 'Duels won %', 'Conceded per 90 on pitch', 'Blocks', 'Fouls + cards', 'Minutes played'], es: ['Entradas + intercep.', 'Duelos ganados %', 'Recibidos con él cada 90 min', 'Bloqueos', 'Faltas + tarjetas', 'Minutos jugados'], values: ['53', '75.9', '1.29', '12', '11', '1120'] },
    goalkeeper: { en: ['Saves', 'Save %', 'Goals conceded', 'Clean sheets', 'Matches played', 'Minutes played'], es: ['Atajadas', '% de atajadas', 'Goles recibidos', 'Porterías en cero', 'Partidos jugados', 'Minutos jugados'], values: ['52', '82.5', '11', '8', '14', '1260'] },
    club: { en: ['Points per game', 'Goal diff. per game', 'Exp. goals diff. per game', 'Shots on target diff. per game', 'Last five points', 'Matches played'], es: ['Puntos por partido', 'Dif. de goles por partido', 'Dif. de goles esp. por partido', 'Dif. de tiros a gol por partido', 'Puntos, últimos cinco', 'Partidos jugados'], values: ['2.83', '2.94', '2.25', '4.61', '15', '18'] },
  };
  for (const [cat, spec] of Object.entries(CARDS)) {
    for (const language of ['en', 'es']) {
      const e = entry31(cat);
      const rows = dtdd(drawCards(language, ID_OF[cat], [e]));
      check(`v3.1 ${cat} card (${language}): ${spec.values.length} stats in the file's order, with their labels`,
        rows.length === spec.values.length && rows.every((r, i) => r[0] === spec[language][i]), JSON.stringify(rows.map(r => r[0])));
      check(`v3.1 ${cat} card (${language}): the values are the whole-season numbers, as the file gives them`,
        rows.every((r, i) => r[1] === spec.values[i]), JSON.stringify(rows.map(r => r[1])));
    }
    check(`v3.1 ${cat} card: its keys are the file's block, in the file's order, limited to the card keys`,
      entry31(cat).statKeys.join() === Object.keys(fileEntry(cat, 'overall').stats).filter(k => CARD_KEYS[cat].includes(k)).join());
  }
  check('a v3.1 card does not assume a fixed number of stats: a block with three card keys draws three stats', (() => {
    const slim = { ...fileEntry('striker', 'overall'), stats: { goals: 3, goalsPer90PenaltyHalf: 0.5, assists: 1, minutesPlayed: 900, minutesPerGoal: 300 } };
    const e = { ...top5.entryFromFile('strikers', slim, 'overall', null, '3.1'), addressName: null };
    const rows = dtdd(drawCards('en', 'strikers', [e]));
    return rows.length === 3 && rows.map(r => r[1]).join() === '3,1,900';
  })());
  check('the extra keys (minutesPerGoal, tackles, interceptions, teamCleanSheets, goalsConcededPerMatch) are on no v3.1 card', ['striker', 'defender', 'goalkeeper'].every(cat => {
    const keys = entry31(cat).statKeys;
    return !['minutesPerGoal', 'tackles', 'interceptions', 'teamCleanSheets', 'goalsConcededPerMatch'].some(k => keys.includes(k));
  }));
  for (const language of ['en', 'es']) {
    // A competition's page lists its top five of each category with every card stat beside each name.
    for (const [cat, spec] of Object.entries(CARDS)) {
      const rows = dtdd(inLanguage(language, () => render(h(homeList.HomeList, { category: top5.CATEGORIES[ID_OF[cat]], data: leaderData()[ID_OF[cat]] }))));
      check(`v3.1 ${cat} list (${language}) shows every card stat with the file's values`,
        same(rows.map(r => r[1]), spec.values), JSON.stringify(rows));
    }
  }

  // ── "Why this score": the real value beside each ingredient ─────────────────
  const WHY = {
    striker: ['1.52', '0.29', '2.12', '3.10', '2.47'],
    creator: ['0.71', '4.78', '2.07', '89.5'],
    defender: ['4.26', '75.9', '1.29', '0.96', '0.16', '0.88'],
    goalkeeper: ['82.5', '0.79', '57.1%', '3.71'],
    club: ['2.83', '2.94', '2.25', '4.61', '15'],
  };
  for (const [cat, values] of Object.entries(WHY)) {
    for (const language of ['en', 'es']) {
      const e = entry31(cat);
      const file = fileEntry(cat, 'overall').ingredients;
      const text = flat(inLanguage(language, () => render(h(panels.WhyPanel, { entries: [e], chosenIndex: 0, onChoose: () => {}, category: top5.CATEGORIES[ID_OF[cat]] }))));
      let from = 0, ok = true, detail = '';
      file.forEach((item, i) => {
        // The goals row keeps its full name (penalty = ½) because its value is the rate as scored.
        const name = inLanguage(language, () => scores.ingredientName(item, 'overall', item.key !== 'strikerGoals90'));
        const weight = inLanguage(language, () => scores.formatWeight(item.weight));
        const weightText = inLanguage(language, () => t('whyPanel.weightOfScore', { weight }));
        // A percentage gets its "%" sign unless the label already has one ("% de porterías en cero").
        const value = name.includes('%') ? values[i].replace('%', '') : values[i];
        const row = `|${i + 1}|${name}|${value} · ${weightText}|${formatOneDecimal(language, scores.displayIngredientScore(item.score, fileEntry(cat, 'overall').ingredientMax))}|`;
        const at = text.indexOf(row, from);
        if (at < 0) { ok = false; detail += `missing ${row} `; } else from = at;
      });
      check(`v3.1 "Why" ${cat} (${language}): each ingredient shows its real value, then its weight and score`, ok, detail);
      const line = language === 'es' ? 'Las calificaciones se calculan cada 90 minutos.' : 'Scores are calculated per 90 minutes.';
      check(`v3.1 "Why" ${cat} (${language}): ${cat === 'club' ? 'no per-90 line for clubs (their numbers are per game)' : `the line "${line}" under the list`}`, text.includes(line) === (cat !== 'club'));
    }
  }
  check('v3.1 "Why": the goals row shows the rate as scored (1.52), not the total of goals (29)', (() => {
    const text = flat(inLanguage('en', () => render(h(panels.WhyPanel, { entries: [entry31('striker')], chosenIndex: 0, onChoose: () => {}, category: top5.CATEGORIES.strikers }))));
    return text.includes('|1.52 · ') && !text.includes('|29 · ');
  })());
  check('v3.1 "Why": the defender goals + assists row has its per-90 value although it is not on the card', (() => {
    const e = entry31('defender');
    return !e.statKeys.includes('goalsAssistsPer90') && flat(inLanguage('en', () => render(h(panels.WhyPanel, { entries: [e], chosenIndex: 0, onChoose: () => {}, category: top5.CATEGORIES.defenders })))).includes('|0.16 · ');
  })());
  check('v3.0 "Why" stays as it was: no value, no per-90 line', (() => {
    const text = flat(inLanguage('en', () => render(h(panels.WhyPanel, { entries: [entryOf('3.0', CASES[2])], chosenIndex: 0, onChoose: () => {}, category: top5.CATEGORIES.strikers }))));
    return !text.includes('per 90 minutes.') && !/\|[\d.]+ · \d+% of score/.test(text);
  })());

  // ── The scale: every ingredient is shown and drawn on 0 to 100 (displayIngredientScore) ──
  const raphinha = fileEntry('striker', 'overall');
  check('the fixture has the scales of the handover: strikers and creators 120, defenders 99, clubs 100; a striker goals ingredient is 120.0',
    raphinha.ingredients[0].score === 120 && raphinha.ingredientMax === 120 && fileEntry('creator', 'overall').ingredientMax === 120
    && fileEntry('defender', 'overall').ingredientMax === 99 && fileEntry('club', 'overall').ingredientMax === 100);
  check('the entry carries ingredientMax from the file', entry31('striker').ingredientMax === 120 && entry31('defender').ingredientMax === 99);
  const show = (score, max) => scores.displayIngredientScore(score, max);
  const one = n => Math.round(n * 10) / 10;
  check('displayIngredientScore, ingredientMax 120: 0, 50 unchanged; 85 -> 75.0; 100.5 -> 86.1; 120 -> 100',
    show(0, 120) === 0 && show(50, 120) === 50 && one(show(85, 120)) === 75 && one(show(100.5, 120)) === 86.1 && show(120, 120) === 100);
  check('displayIngredientScore, ingredientMax 99: 99 -> 100, 50 unchanged', show(99, 99) === 100 && show(50, 99) === 50 && show(30, 99) === 30);
  check('displayIngredientScore, ingredientMax 100: nothing changes', [0, 37.5, 50, 85, 100].every(x => show(x, 100) === x));
  check('displayIngredientScore, no ingredientMax: shown as today', [0, 50, 85, 112.3].every(x => show(x, undefined) === x && show(x, null) === x));
  check('displayIngredientScore keeps the order of any two scores', (() => {
    for (const max of [99, 100, 120]) for (let a = 0; a <= 120; a += 0.7) if (!(show(a, max) <= show(a + 0.7, max))) return false;
    return true;
  })());
  const spider = await load('/src/app/components/top5/SpiderGraph.tsx');
  check('spider graph: rings at 25, 50, 75 and the edge at 100, no thin ring', spider.spiderRings(100).join() === '25,50,75,100');
  check('spider graph: 0 at the centre, 50 halfway, 100 at the edge', spider.spokeRadius(0, 100, 140) === 0 && spider.spokeRadius(50, 100, 140) === 70 && spider.spokeRadius(100, 100, 140) === 140);
  for (const language of ['en', 'es']) {
    const html = inLanguage(language, () => render(h(panels.IngredientBars, {
      ingredients: [{ key: 'a', label: 'A', weight: 50, score: 120 }, { key: 'b', label: 'B', weight: 50, score: 100.5 }], list: 'overall', colour: '#fff', max: 120,
    })));
    const widths = [...html.matchAll(/width:([\d.]+)%/g)].map(m => Number(m[1]));
    const text = flat(html);
    check(`bars (${language}, ingredientMax 120): 120 and 100.5 read 100.0 and 86.1, drawn to 100% and 86.1%, meter out of 100`,
      text.includes('|100.0|') || text.includes('|100,0|') ? widths.length === 2 && widths[0] === 100 && Math.abs(widths[1] - 86.0714) < 0.01 && /aria-valuemax="100"/.test(html) && !/aria-valuemax="120"/.test(html) && /(86[.,]1)/.test(text) : false, text);
    check(`bars (${language}): the grey mark stays at 50% of the bar`, /left:50%/.test(html));
    const old = inLanguage(language, () => render(h(panels.IngredientBars, { ingredients: [{ key: 'a', label: 'A', weight: 50, score: 80 }], list: 'overall', colour: '#fff' })));
    check(`bars (${language}, no scale in the file): as before, to 100 with the mark in the middle`, /width:80%/.test(old) && /left:50%/.test(old) && /aria-valuemax="100"/.test(old));
    const dead = ['radarLegendOver', 'radarDescriptionMax', 'radarNoteMax', 'noteMax'].filter(k => inLanguage(language, () => t(`whyPanel.${k}`)) !== `whyPanel.${k}` && !inLanguage(language, () => t(`whyPanel.${k}`)).startsWith('['));
    check(`wording (${language}): no text about a second ring or a scale beyond 100`, dead.length === 0, dead.join());
  }
  // Two strikers on the same file: 120 and 100.5 on goals show 100.0 and 86.1; the first is drawn to the edge.
  {
    const mk = (key, name, goals) => ({ ...entry31('striker'), key, name, ingredients: entry31('striker').ingredients.map((i, n) => (n === 0 ? { ...i, score: goals } : i)) });
    const pair = [mk('x1', 'First Striker', 120), mk('x2', 'Second Striker', 100.5)];
    for (const language of ['en', 'es']) {
      const html = inLanguage(language, () => render(h(panels.WhyPanel, { entries: pair, chosenIndex: 0, onChoose: () => {}, category: top5.CATEGORIES.strikers })));
      const text = flat(html);
      check(`striker pair (${language}): the goals row of the first reads 100.0, no ingredient reads 120`,
        (text.includes('|100.0|') && !text.includes('|120.0|')), text);
      check(`striker pair (${language}): the first is drawn to the edge of the graph, the second at 86.1% of the way`, (() => {
        const [r1, r2] = pair.map(x => spider.spokeRadius(scores.displayIngredientScore(x.ingredients[0].score, x.ingredientMax), 100, 140));
        return r1 === 140 && Math.abs(r2 - 0.8607 * 140) < 0.2;
      })());
    }
  }

  // ── Club tables on a v3.1 file ──────────────────────────────────────────────
  const clubTable = await load('/src/app/data/clubTable.mjs');
  const spainClubs = top5.clubsFromFile(V31, { id: 'la-liga' }, 'spain').map(c => ({ ...c, addressName: null, clubAddressName: null }));
  check('club rows from a v3.1 file keep the five table fields beside the card stats',
    spainClubs.every(c => c.table.length === 5 && typeof c.table[0] === 'number' && /^\d+–\d+–\d+$/.test(String(c.table[1])) && c.statKeys.includes('pointsPerGame') && c.played !== null));
  const byFileRank = clubTable.orderRows(clubTable.top5Rows(spainClubs), 'score').map(r => r.entry.name);
  const expectScore = [...V31.categories.club.spain].sort((a, b) => a.rank - b.rank).map(e => e.name);
  check("club table, order by Top5 Score, on a v3.1 file: the file's own order", byFileRank.join() === expectScore.join(), byFileRank.join());
  const byPoints = clubTable.orderRows(clubTable.top5Rows(spainClubs), 'points').map(r => r.entry.name);
  const expectPoints = [...V31.categories.club.spain].sort((a, b) => b.stats.points - a.stats.points || (b.stats.goalsScored - b.stats.goalsConceded) - (a.stats.goalsScored - a.stats.goalsConceded) || b.stats.goalsScored - a.stats.goalsScored).map(e => e.name);
  check('club table, order by Points, on a v3.1 file (the fallback table): points, then goal difference, then goals scored', byPoints.join() === expectPoints.join() && byPoints.join() !== byFileRank.join(), byPoints.join());
  check('club rows read points from the table fields, not from the card stats', spainClubs.every(c => c.table[0] === Number(V31.categories.club.spain.find(e => e.name === c.name).stats.points)));
  for (const language of ['en', 'es']) {
    const table = flat(inLanguage(language, () => render(h(shared.CategoryTable, { category: top5.CATEGORIES.clubs, data: { entries: spainClubs, loading: false, lastUpdated: null } }))));
    const heads = language === 'es' ? ['Puntos', 'Ganados, empatados, perdidos', 'Goles anotados', 'Goles recibidos', 'Porterías en cero'] : ['Points', 'Won–drawn–lost', 'Goals scored', 'Goals conceded', 'Clean sheets'];
    check(`club table (${language}, v3.1 file): the headings are the table fields, the first club shows 51 points, 17–0–1, 71, 18, 6, and the order control is there`,
      heads.every(x => table.includes(`|${x}|`)) && table.includes('|51|17–0–1|71|18|6|') && table.includes(language === 'es' ? 'Ordenar por' : 'Order by'), table.slice(0, 400));
  }
  check('the Champions League record line reads won–drawn–lost and points of a v3.1 file', (() => {
    const e = fileEntry('club', 'champions-league');
    const rec = top5.championsLeagueRecord(e);
    return rec && rec.record === e.stats.wonDrawnLost && rec.points === e.stats.points;
  })());

  // ── Explanations ────────────────────────────────────────────────────────────
  const enText = JSON.parse(readFileSync(join(root, 'src/app/text/en.json'), 'utf8'));
  check('the striker "How it works" text of v3.1 has the new order (assists, shots on target, shots, key passes) in both languages; other categories and versions unchanged',
    shared.howItWorksKey('strikers', '3.1') === 'howItWorksV31.strikers' && shared.howItWorksKey('strikers', '3.0') === 'howItWorks.strikers' && shared.howItWorksKey('defenders', '3.1') === 'howItWorks.defenders'
    && enText.howItWorksV31.strikers.includes('then assists, shots on target, shots and key passes') && es.howItWorksV31.strikers.includes('luego asistencias, tiros a gol, tiros y pases clave')
    && /Last season's typical striker scores 50/.test(enText.howItWorksV31.strikers) && !/ranking/i.test(es.howItWorksV31.strikers + es.explanationsV31.cardTotals));
  check('explanations under v3.1: the v3.0 sentences plus the per-90 line for players; rules newer than 3.1 read as 3.1',
    shared.explanationKeys('strikers', false, undefined, '3.1').slice(-1)[0] === 'explanationsV31.cardTotals' && shared.explanationKeys('clubs', false, undefined, '3.1').join() === shared.explanationKeys('clubs', false, undefined, '3.0').join()
    && shared.explanationKeys('strikers', true, 'ucl', scores.rulesVersionOfPageFile({ rulesVersion: '3.4' })).join() === shared.explanationKeys('strikers', true, 'ucl', '3.1').join());
  for (const language of ['en', 'es']) {
    check(`explanations (${language}): the v3.1 players text says the score is per 90 minutes`, explain(language, 'defenders', false, undefined, '3.1').includes(language === 'es' ? 'cada 90 minutos' : 'per 90 minutes'));
    check(`explanations (${language}): v3.1 keeps the "few matches" sentence for the Champions League only`,
      /ocos partidos|few matches/.test(explain(language, 'strikers', true, 'ucl', '3.1')) && !/ocos partidos|few matches/.test(explain(language, 'strikers', true, 'epl', '3.1')));
  }

  // ── The note under v3.1 ─────────────────────────────────────────────────────
  check('the v3.1 note day is 20 Dec 2026, shown for 14 days (not on the 14th day after, not before); v3.0 keeps its day; an empty day shows nothing',
    RULES_UPDATED_ON === '2026-12-20' && noteDayFor('3.1') === '2026-12-20' && noteDayFor('3.0') === RULES_V30_UPDATED_ON
    && noteIsDue(RULES_UPDATED_ON, new Date('2026-12-20T00:00:00Z')) && noteIsDue(RULES_UPDATED_ON, new Date('2027-01-02T23:59:59Z'))
    && !noteIsDue(RULES_UPDATED_ON, new Date('2027-01-03T00:00:00Z')) && !noteIsDue(RULES_UPDATED_ON, new Date('2026-12-19T23:59:59Z'))
    && !noteHtml('en', '3.1', '', new Date('2026-12-21T10:00:00Z')));
  for (const language of ['en', 'es']) {
    const html = flat(noteHtml(language, '3.1', '2027-01-05', new Date('2027-01-06T10:00:00Z')));
    const when = inLanguage(language, () => formatDate(language, '2027-01-05T12:00:00Z', true));
    check(`the ${language} note under v3.1 reads the same sentence, with the owner's day`, html.includes(expected[language].replace(/(Dec 20, 2026|20 dic 2026)/, when)), html);
  }
  check('the v3.1 note is hidden after 14 days, and a later day shows it again', !noteHtml('en', '3.1', '2027-01-05', new Date('2027-01-20T00:00:00Z')) && !!noteHtml('en', '3.1', '2027-02-01', new Date('2027-02-02T00:00:00Z')));

  // ── The match panel matchups under v3.1 ─────────────────────────────────────
  for (const language of ['en', 'es']) {
    const e = fileEntry('striker', 'overall');
    const card = entry31('striker');
    const leader = { category: 'striker', name: e.name, addressName: null, club: e.club, clubAddressName: null, score: e.score, rank: e.rank, fewMatches: false, change: null, statKeys: card.statKeys, stats: card.stats };
    const rows = dtdd(inLanguage(language, () => render(h(matchPanel.PlayerSide, { category: 'striker', player: leader, align: 'left', viewLeague: null }))));
    check(`match panel matchup (${language}) under v3.1 shows every card stat the file gives`, rows.length === 6 && rows.map(r => r[0]).join() === CARDS.striker[language].join() && rows.map(r => r[1]).join() === CARDS.striker.values.join(), JSON.stringify(rows));
  }
} finally {
  await server.close();
}
console.log(failures ? `\n${failures} check(s) failed.` : '\nAll checks passed.');
process.exit(failures ? 1 : 0);
