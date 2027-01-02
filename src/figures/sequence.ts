/** `sdflow-sequence`: who calls whom, in order. */
import { arrow, COLOR, figure, FigureError, linesOf, partOf, text, tile, widthOf, type Flow, type Part } from './figure';

type Message = { from: number; to: number; label: string; flow: Flow };

const MESSAGE = /^(\w+)\s*(->|~>)\s*(\w+)(?:\s+"([^"]*)")?(?:\s+\[(\w+)\])?$/;
const TAGS: readonly string[] = ['read', 'write', 'reply'];

export function parseSequence(source: string) {
  const parts = new Map<string, Part>();
  const messages: Message[] = [];
  const order = (id: string, line: number) => {
    const at = [...parts.keys()].indexOf(id);
    if (at < 0) throw new FigureError(line, `"${id}" is not declared. Add a line such as ${id}: service "Name" above.`);
    return at;
  };

  for (const l of linesOf(source)) {
    const part = partOf(l, parts);
    if (part) {
      parts.set(part.id, part);
      continue;
    }
    const m = MESSAGE.exec(l.text);
    if (!m) throw new FigureError(l.line, `I cannot read "${l.text}". Write id: kind "Label", or a -> b "what travels" [read].`);
    const [, from, sign, to, label = '', tag] = m;
    if (tag && !TAGS.includes(tag)) throw new FigureError(l.line, `[${tag}] is not one of [read], [write] and [reply].`);
    if (tag && sign === '~>') throw new FigureError(l.line, `~> is already a message that waits for no answer, so leave [${tag}] out.`);
    messages.push({ from: order(from, l.line), to: order(to, l.line), label, flow: sign === '~>' ? 'async' : ((tag ?? 'plain') as Flow) });
  }
  if (messages.length === 0) throw new FigureError(1, 'there is no message to draw. Write one such as a -> b "what travels".');
  return { parts: [...parts.values()], messages };
}

const STEP = 48, TOP = 26, FIRST = 160, LABEL = 12;
const boxWidth = (label: string) => widthOf(label, LABEL) + 34;

export function drawSequence(source: string) {
  const { parts, messages } = parseSequence(source);

  // Far enough apart for the names, and for each label over the lifelines its message crosses.
  const names = Math.max(...parts.map(p => Math.max(widthOf(p.label, 13), widthOf(p.detail, 10.5, true)))) + 16;
  const labels = Math.max(...messages.map(m => (boxWidth(m.label) + 16) / Math.max(1, Math.abs(m.to - m.from))));
  const gap = Math.round(Math.max(120, 688 / Math.max(1, parts.length - 1) * (parts.length > 3 ? 1 : 0.6), names, labels));
  const side = Math.round(Math.max(76, names / 2 + 20));
  const selfAtEnd = messages.some(m => m.from === m.to && m.from === parts.length - 1);
  const width = side * 2 + gap * (parts.length - 1) + (selfAtEnd ? Math.max(...messages.filter(m => m.from === m.to).map(m => boxWidth(m.label))) : 0);
  const height = FIRST + messages.length * STEP + 4;
  const x = (i: number) => side + i * gap;

  const lifelines = parts.map((_, i) => `<line x1="${x(i)}" y1="124" x2="${x(i)}" y2="${height - 22}" stroke="${COLOR.edge}" stroke-opacity=".55" stroke-dasharray="3 5"/>`);
  const heads = parts.map((p, i) => tile(p.kind, x(i), TOP) + text(x(i), 98, p.label, { weight: 600, anchor: 'middle' })
    + text(x(i), 114, p.detail, { size: 10.5, color: COLOR.muted, anchor: 'middle', mono: true }));
  const calls = messages.map((m, n) => {
    const y = FIRST + n * STEP, self = m.from === m.to, color = COLOR[m.flow];
    const way = Math.sign(m.to - m.from), start = x(m.from), w = boxWidth(m.label);
    const line = self
      ? arrow(`M${start + 4} ${y - 14}H${start + 24}a8 8 0 0 1 8 8v2a8 8 0 0 1 -8 8H${start + 6}`, m.flow)
      : arrow(`M${start + way * 5} ${y}H${x(m.to) - way * 5}`, m.flow);
    const left = self ? start + 40 : (start + x(m.to)) / 2 - w / 2, middle = self ? y - 5 : y - 17;
    const label = `<rect x="${left}" y="${middle - 10}" width="${w}" height="20" rx="6" fill="${COLOR.canvas}"/><circle cx="${left + 11}" cy="${middle}" r="8" fill="${COLOR.surface}" stroke="${color}"/>`
      + text(left + 11, middle + 3.7, String(n + 1), { size: 10, weight: 700, color, anchor: 'middle' }) + text(left + 25, middle + 4.5, m.label, { size: LABEL, weight: 500 });
    return `${line}${label}<circle cx="${start}" cy="${self ? y - 14 : y}" r="3.5" fill="${color}"/>`;
  });
  const said = messages.map((m, n) => `${n + 1}. ${parts[m.from].label} to ${parts[m.to].label}: ${m.label}`).join('; ');
  return figure(width, height, `Sequence. ${said}`, [...lifelines, ...heads, ...calls].join(''));
}
