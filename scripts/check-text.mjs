// Checks the wording file. Run before the build:   node scripts/check-text.mjs
//   - every key used in the code exists in src/app/text/en.json
//   - every key in en.json is used somewhere in the code
//   - index.html's title and description match the wording file
//   - if src/app/text/es.json exists: it has exactly the same keys and
//     placeholders as en.json (this is how a translation is checked)
// Keys are looked up with t('a.b'), tryText, hasText or tRich. A key built in
// code, such as t(`leagues.${id}.name`), counts as a pattern: it must match at
// least one key, and it marks every key it matches as used.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEAGUE_ADDRESSES, TAB_ADDRESSES } from '../src/app/data/addresses.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const textDir = join(root, 'src/app/text');
const problems = [];
const fail = message => problems.push(message);

// A text is a string, or a plural object (it has an "other" form). Everything else is a group.
function leaves(node, path = '', out = new Map()) {
  for (const [name, value] of Object.entries(node)) {
    const key = path ? `${path}.${name}` : name;
    if (typeof value === 'string') out.set(key, [value]);
    else if ('other' in value) out.set(key, Object.values(value));
    else leaves(value, key, out);
  }
  return out;
}
const placeholders = forms => [...new Set(forms.flatMap(f => [...f.matchAll(/\{(\w+)\}/g)].map(m => m[1])))].sort().join(',');

const en = leaves(JSON.parse(readFileSync(join(textDir, 'en.json'), 'utf8')));
const keys = [...en.keys()];
const groups = new Set(keys.map(k => k.split('.')[0]));

// ── Read the code ───────────────────────────────────────────────────────────
function sourceFiles(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (path.replace(/\\/g, '/').endsWith('src/app/components/ui')) continue;
      sourceFiles(path, out);
    } else if (/\.(ts|tsx|mjs)$/.test(name) && !name.endsWith('.d.ts')) out.push(path);
  }
  return out;
}
const files = [...sourceFiles(join(root, 'src/app')), join(root, 'scripts/make-pages.mjs')];

const used = new Set();
const patterns = []; // { regex, text, file }
const keyLike = /^[A-Za-z][\w-]*(\.[\w-]+)+$/;
for (const file of files) {
  const code = readFileSync(file, 'utf8');
  const name = relative(root, file).replace(/\\/g, '/');
  // t('key', ...) and friends: the first argument.
  for (const m of code.matchAll(/\b(?:t|tryText|hasText|tRich)\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)) {
    const text = m[2];
    if (text.includes('${')) {
      const source = text.split(/\$\{[^}]*\}/).map(part => part.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')).join('[^.]*');
      patterns.push({ regex: new RegExp(`^${source}$`), text, file: name });
    } else if (!en.has(text)) fail(`${name}: the key "${text}" is not in en.json`);
    else used.add(text);
  }
  // Any other string that is exactly a key (for example in a choice between two keys).
  for (const m of code.matchAll(/(['"`])([A-Za-z][\w.-]*)\1/g)) {
    const text = m[2];
    if (en.has(text)) used.add(text);
    else if (keyLike.test(text) && groups.has(text.split('.')[0]) && !keys.some(k => k.startsWith(`${text}.`)) && !patterns.some(p => p.regex.test(text))) {
      // Looks like a key of ours but is not one (a file name such as scores.json is not flagged: it has another first word).
      if (!/\.(json|mjs|tsx?|html|css)$/.test(text)) fail(`${name}: "${text}" looks like a wording key but is not in en.json`);
    }
  }
}
for (const p of patterns) {
  const hits = keys.filter(k => p.regex.test(k));
  if (hits.length === 0) fail(`${p.file}: no key in en.json fits \`${p.text}\``);
  hits.forEach(k => used.add(k));
}
for (const key of keys) if (!used.has(key)) fail(`en.json: the key "${key}" is not used in the code`);

// ── Every league and tab in the address list has its words ──────────────────
for (const { code } of LEAGUE_ADDRESSES) for (const part of ['name', 'chip']) if (!en.has(`leagues.${code}.${part}`)) fail(`en.json: missing leagues.${code}.${part}`);
for (const { id } of TAB_ADDRESSES) {
  if (!en.has(`tabs.${id}`)) fail(`en.json: missing tabs.${id}`);
  if (id !== 'top5') for (const key of [`pages.title.tab.${id}`, `pages.title.leagueTab.${id}`, `categories.${id}.label`]) if (!en.has(key)) fail(`en.json: missing ${key}`);
}

// ── index.html (the page the dev server and every built page start from) ────
const indexHtml = readFileSync(join(root, 'index.html'), 'utf8');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
if (!indexHtml.includes(`<title>${esc(en.get('pages.homeTitle')[0])}</title>`)) fail('index.html: the title is not pages.homeTitle');
if (!indexHtml.includes(`<meta name="description" content="${esc(en.get('pages.description')[0])}"`)) fail('index.html: the description is not pages.description');

// ── Translations: same keys, same placeholders ──────────────────────────────
const translations = existsSync(textDir) ? readdirSync(textDir).filter(f => /^[a-z]{2}\.json$/.test(f) && f !== 'en.json') : [];
for (const file of translations) {
  const other = leaves(JSON.parse(readFileSync(join(textDir, file), 'utf8')));
  for (const key of keys) {
    if (!other.has(key)) fail(`${file}: missing ${key}`);
    else if (placeholders(other.get(key)) !== placeholders(en.get(key))) fail(`${file}: ${key} has different placeholders from en.json`);
  }
  for (const key of other.keys()) if (!en.has(key)) fail(`${file}: ${key} is not in en.json`);
}

if (problems.length) {
  console.log(problems.map(p => `FAIL  ${p}`).join('\n'));
  console.log(`\n${problems.length} problem(s) with the wording file.`);
  process.exit(1);
}
console.log(`Wording file OK: ${keys.length} texts, ${patterns.length} built keys${translations.length ? `, compared with ${translations.join(', ')}` : ''}.`);
