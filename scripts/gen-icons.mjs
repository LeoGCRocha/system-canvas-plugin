/**
 * Copies the component kinds, colors and icons of System Canvas into src/figures/icons.json, so the figures look like
 * the website. Run it when the catalog changes: node scripts/gen-icons.mjs ../system-canvas
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(process.argv[2] ?? '../system-canvas');
const load = path => import(pathToFileURL(`${root}/frontend/src/${path}`).href);
const { AWS_ICONS, BRAND_ICONS } = await load('lib/brandIcons.ts');
const { GENERIC_SYMBOLS } = await load('canvas/symbols.ts');

// The colors of frontend/src/lib/visual.ts, which imports the app and cannot be loaded here.
const visual = readFileSync(`${root}/frontend/src/lib/visual.ts`, 'utf8');
const SECTION = Object.fromEntries([...visual.matchAll(/(\w+): \{ n: '[^']+', c: '(#\w+)' \}/g)].map(m => [m[1], m[2]]));
const OWN = Object.fromEntries([...visual.match(/VISUAL[^{]+\{([^}]+)\}/)[1].matchAll(/(\w+): '(#\w+)'/g)].map(m => [m[1], m[2]]));
const AWS = visual.match(/AWS_COLOR = '(#\w+)'/)[1];

const generic = Object.fromEntries([...GENERIC_SYMBOLS.matchAll(/<symbol id="i-(\w+)" viewBox="([^"]+)">([\s\S]*?)<\/symbol>/g)].map(m => [m[1], [m[2], m[3]]]));
const catalog = new Map();
for (const file of ['stdlib', 'packs/aws', 'packs/vendors']) {
  for (const entry of readFileSync(`${root}/catalogs/${file}.yaml`, 'utf8').split(/^- /m).slice(1)) {
    const field = name => entry.match(new RegExp(`(?:^|[{,]|\\n)\\s*${name}: *"?([^,}"\\n#]+)`))?.[1].trim();
    catalog.set(field('kind'), { extends: field('extends'), vendor: field('vendor'), category: field('category')?.toLowerCase() });
  }
}

const lum = hex => { const n = Number.parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
const up = (kind, found, next = k => catalog.get(k)?.extends) => { let k = kind; while (k && !found(k)) k = next(k); return k; };
const icons = {}, kinds = {};
for (const kind of catalog.keys()) {
  const base = up(kind, k => generic[k]) ?? 'service';
  const category = up(kind, k => catalog.get(k).category);
  const brand = up(kind, k => BRAND_ICONS[k] || AWS_ICONS[k], k => catalog.get(k)?.vendor && catalog.get(k).extends);
  let color = OWN[base] ?? SECTION[catalog.get(category)?.category] ?? SECTION.other;
  let icon = base;
  if (brand && AWS_ICONS[brand]) {
    color = AWS;
    icon = AWS_ICONS[brand].title;
    icons[icon] = [AWS_ICONS[brand].viewBox, AWS_ICONS[brand].inner];
  } else if (brand) {
    const { title, hex, path } = BRAND_ICONS[brand];
    const dark = lum(hex) < 0.25;
    if (!dark) color = hex;
    icon = title;
    icons[icon] = ['-2 -2 28 28', `<path d="${path}" fill="${dark ? '#E6EAF0' : hex}"/>`];
  } else icons[icon] = generic[base];
  kinds[kind] = [icon, color];
}
writeFileSync(new URL('../src/figures/icons.json', import.meta.url), JSON.stringify({ kinds, icons }) + '\n');
console.log(`${Object.keys(kinds).length} kinds, ${Object.keys(icons).length} icons`);
