/** `sdflow-data`: what is stored where, and which field points to what. */
import { arrow, COLOR, colorOf, figure, FigureError, linesOf, partOf, text, tile, widthOf, type Part } from './figure';

type Field = { name: string; type: string; key: string };
type Entity = Part & { fields: Field[] };
type Link = { from: number; row: number; to: number; toRow: number };

const LINK = /^(\w+)(?:\.(\w+))?\s*->\s*(\w+)(?:\.(\w+))?$/;
const FIELD = /^([^\s"]+)(?:\s+(.*?))?(?:\s+(pk|fk))?$/;

export function parseData(source: string) {
  const entities = new Map<string, Entity>();
  const links: Link[] = [];
  let open: Entity | null = null, opened = 0;
  const pointed: [line: number, from: string, field: string, to: string, toField: string][] = [];

  for (const l of linesOf(source)) {
    if (open) {
      if (l.text === '}') { open = null; continue; }
      const [, name, type = '', key = ''] = FIELD.exec(l.text) ?? [];
      if (!name || l.text.includes('{')) throw new FigureError(l.line, `I cannot read the field "${l.text}". Write name type, and pk or fk at the end.`);
      const bare = /^(pk|fk)$/.test(type) && !key; // `id pk`: a key without a type
      open.fields.push({ name, type: bare ? '' : type.replace(/"/g, ''), key: bare ? type : key });
      continue;
    }
    const block = /\{$/.test(l.text);
    const part = partOf({ text: l.text.replace(/\s*\{\s*\}?$/, ''), line: l.line }, entities);
    if (part) {
      const entity = { ...part, fields: [] };
      entities.set(part.id, entity);
      if (block) [open, opened] = [entity, l.line];
      continue;
    }
    const m = LINK.exec(l.text);
    if (!m) throw new FigureError(l.line, `I cannot read "${l.text}". Write id: kind "Name" { fields }, or paste.object_key -> content.`);
    pointed.push([l.line, m[1], m[2] ?? '', m[3], m[4] ?? '']);
  }
  if (open) throw new FigureError(opened, `"${open.id}" has no closing }.`);
  if (entities.size === 0) throw new FigureError(1, 'there is nothing to draw. Write id: kind "Name" { fields }.');

  const ids = [...entities.keys()];
  const find = (line: number, id: string, field: string): [number, number] => {
    const entity = entities.get(id);
    if (!entity) throw new FigureError(line, `"${id}" is not declared.`);
    const row = entity.fields.findIndex(f => f.name === field);
    if (field && row < 0) throw new FigureError(line, `"${id}" has no field "${field}".`);
    return [ids.indexOf(id), row];
  };
  for (const [line, from, field, to, toField] of pointed) {
    const [a, row] = find(line, from, field), [b, toRow] = find(line, to, toField);
    links.push({ from: a, row, to: b, toRow });
  }
  return { entities: [...entities.values()], links };
}

const HEAD = 66, ROW = 30, MARGIN = 24, BETWEEN = 24, LANE = 12;
const heightOf = (e: Entity) => HEAD + (e.fields.length ? e.fields.length * ROW + 6 : 0);
const wide = (e: Entity) => Math.ceil(Math.max(190, 64 + widthOf(e.label, 14) + 14, 64 + widthOf(e.detail, 11.5) + 14,
  ...e.fields.map(f => widthOf(f.name, 12.5, true) + widthOf(typeOf(f), 11, true) + 48)));
const typeOf = (f: Field) => [f.type, f.key.toUpperCase()].filter(Boolean).join('  ');

/** The column of each entity: the one with most links in the middle (0), and each group it holds together on one side
 * of it, as far out as it is links away. Entities that are linked are then always in the same column or in the next. */
export function columnsOf(entities: Entity[], links: Link[]) {
  const near = entities.map((_, i) => [...new Set(links.filter(l => l.from !== l.to).flatMap(l => l.from === i ? [l.to] : l.to === i ? [l.from] : []))]);
  const root = near.reduce((best, n, i) => n.length > near[best].length ? i : best, 0);
  const column = new Map([[root, 0]]);
  const tall = { left: 0, right: 0 };
  const groups: number[][][] = [];
  const seen = new Set([root]);
  for (const first of [...near[root], ...entities.keys()]) {
    if (seen.has(first)) continue;
    // The whole group first, then how far each of its members is from the middle.
    const group = [first];
    seen.add(first);
    for (const i of group) for (const j of near[i]) if (!seen.has(j)) { seen.add(j); group.push(j); }
    const starts = group.filter(i => near[root].includes(i));
    const levels = [starts.length ? starts : [first]];
    const placed = new Set(levels[0]);
    while (placed.size < group.length) {
      const next = [...new Set(levels[levels.length - 1].flatMap(i => near[i]))].filter(i => i !== root && !placed.has(i));
      next.forEach(i => placed.add(i));
      levels.push(next);
    }
    groups.push(levels);
  }
  for (const levels of groups) {
    const left = groups.length > 1 && tall.left <= tall.right;
    tall[left ? 'left' : 'right'] += levels[0].reduce((sum, i) => sum + heightOf(entities[i]) + BETWEEN, 0);
    levels.forEach((level, d) => level.forEach(i => column.set(i, left ? -d - 1 : d + 1)));
  }
  return column;
}

export function drawData(source: string) {
  const { entities, links } = parseData(source);
  const column = columnsOf(entities, links);
  const numbers = [...new Set(column.values())].sort((a, b) => a - b);

  // A link runs in the space right of column `gap`; one between two entities of a column uses the space outside it.
  const gapOf = (l: Link) => {
    const a = column.get(l.from)!, b = column.get(l.to)!;
    return a !== b ? Math.min(a, b) : a < 0 ? a - 1 : a;
  };
  const lanes = new Map<number, Link[]>();
  for (const l of links) lanes.set(gapOf(l), [...(lanes.get(gapOf(l)) ?? []), l]);
  const space = (gap: number) => 44 + LANE * (lanes.get(gap)?.length ?? 0);

  const x = new Map<number, number>(), width = new Map<number, number>(), y = new Map<number, number>();
  const first = numbers[0], last = numbers[numbers.length - 1];
  let right = MARGIN + (lanes.has(first - 1) ? space(first - 1) : 0), bottom = 0;
  for (const c of numbers) {
    x.set(c, right);
    const own = [...column].filter(([, at]) => at === c).map(([i]) => i);
    width.set(c, Math.max(...own.map(i => wide(entities[i]))));
    let top = MARGIN;
    for (const i of own) {
      y.set(i, top);
      top += heightOf(entities[i]) + BETWEEN;
    }
    bottom = Math.max(bottom, top - BETWEEN);
    right += width.get(c)! + (c === last ? (lanes.has(c) ? space(c) : 0) : space(c));
  }

  const cards = entities.map((e, i) => {
    const left = x.get(column.get(i)!)!, w = width.get(column.get(i)!)!, top = y.get(i)!;
    const linked = new Set(links.flatMap(l => [...(l.from === i ? [l.row] : []), ...(l.to === i ? [l.toRow] : [])]));
    const rows = e.fields.map((f, n) => {
      const at = top + HEAD + n * ROW, strong = f.key !== '' || linked.has(n);
      return (n ? `<line x1="${left + 12}" y1="${at}" x2="${left + w - 12}" y2="${at}" stroke="${COLOR.border}" stroke-opacity=".6"/>` : '')
        + text(left + 16, at + 20, f.name, { size: 12.5, weight: strong ? 700 : 400, color: strong ? COLOR.read : COLOR.ink, mono: true })
        + text(left + w - 16, at + 20, typeOf(f), { size: 11, color: COLOR.muted, anchor: 'end', mono: true });
    });
    return `<rect x="${left}" y="${top}" width="${w}" height="${heightOf(e)}" rx="12" fill="${COLOR.surface}" stroke="${colorOf(e.kind)}" stroke-opacity=".5"/>${tile(e.kind, left + 34, top + 13, 40)}`
      + text(left + 64, top + (e.detail ? 30 : 38), e.label, { size: 14, weight: 700 }) + text(left + 64, top + 47, e.detail, { size: 11.5, color: COLOR.muted })
      + (e.fields.length ? `<line x1="${left}" y1="${top + HEAD}" x2="${left + w}" y2="${top + HEAD}" stroke="${COLOR.border}"/>` : '') + rows.join('');
  });

  // Several links to one header arrive side by side, never on top of each other.
  const heads = new Map<string, Link[]>();
  const arrival = (l: Link) => `${l.to}:${gapOf(l)}`;
  for (const l of links) if (l.toRow < 0) heads.set(arrival(l), [...(heads.get(arrival(l)) ?? []), l]);
  const rowAt = (i: number, row: number) => y.get(i)! + HEAD + row * ROW + ROW / 2;
  const paths = links.map(l => {
    const gap = gapOf(l), a = column.get(l.from)!, b = column.get(l.to)!;
    const edge = (c: number) => c <= gap ? { at: x.get(c)! + width.get(c)!, out: 1 } : { at: x.get(c)!, out: -1 };
    const start = edge(a), end = edge(b), others = heads.get(arrival(l)) ?? [];
    const y1 = l.row < 0 ? y.get(l.from)! + HEAD / 2 : rowAt(l.from, l.row);
    const y2 = l.toRow < 0 ? y.get(l.to)! + HEAD * (others.indexOf(l) + 1) / (others.length + 1) : rowAt(l.to, l.toRow);
    const x1 = start.at + start.out * 4, x2 = end.at + end.out * 6;
    const origin = x.has(gap) ? x.get(gap)! + width.get(gap)! : x.get(first)! - space(gap);
    const lane = origin + 22 + LANE * (lanes.get(gap)!.indexOf(l) + 0.5);
    const r = Math.min(8, Math.abs(y2 - y1) / 2), down = Math.sign(y2 - y1);
    if (Math.abs(y2 - y1) < 1) return arrow(`M${x1} ${y1}H${x2}`, 'read');
    return arrow(`M${x1} ${y1}H${lane - Math.sign(lane - x1) * r}Q${lane} ${y1} ${lane} ${y1 + down * r}V${y2 - down * r}Q${lane} ${y2} ${lane + Math.sign(x2 - lane) * r} ${y2}H${x2}`, 'read');
  });

  const said = entities.map(e => `${e.label} (${e.fields.map(f => f.name).join(', ')})`).join('; ');
  return figure(Math.ceil(Math.max(right + MARGIN, 480)), bottom + MARGIN, `Data model. ${said}`, cards.join('') + paths.join(''));
}
