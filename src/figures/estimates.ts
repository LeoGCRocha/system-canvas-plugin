/** `sdflow-estimates`: from the peak traffic to what has to be stored, each number with its arithmetic. */
import { arrow, COLOR, figure, FigureError, fit, linesOf, partOf, text, tile, widthOf } from './figure';

type Number_ = { value: string; how: string };
type Total = Number_ & { kind: string };
type Estimates = { peak?: string; reads: number; writes: number; note: string; read: Number_[]; write: Number_[]; totals: Total[] };

const PEAK = /^peak\s+"([^"]+)"(?:\s*\{\s*reads\s*:\s*(\d+(?:\.\d+)?)\s*,\s*writes\s*:\s*(\d+(?:\.\d+)?)\s*\})?$/;
const STEP = /^(read|write)\s+"([^"]+)"(?:\s+"([^"]*)")?$/;
const TOTAL = /^total\s+([\w.]+)\s+"([^"]+)"(?:\s+"([^"]*)")?$/;
const NOTE = /^note\s+"([^"]+)"$/;
const MOST = 4;

export function parseEstimates(source: string): Estimates {
  const e: Estimates = { reads: 0, writes: 0, note: '', read: [], write: [], totals: [] };
  for (const l of linesOf(source)) {
    let m: RegExpExecArray | null;
    if ((m = PEAK.exec(l.text))) Object.assign(e, { peak: m[1], reads: Number(m[2] ?? 0), writes: Number(m[3] ?? 0) });
    else if ((m = STEP.exec(l.text))) {
      const steps = e[m[1] as 'read' | 'write'];
      if (steps.length === MOST) throw new FigureError(l.line, `a row holds ${MOST} steps. Join two of them.`);
      steps.push({ value: m[2], how: m[3] ?? '' });
    } else if ((m = TOTAL.exec(l.text))) {
      partOf({ text: `total: ${m[1]}`, line: l.line }, new Map()); // the kind exists
      e.totals.push({ kind: m[1], value: m[2], how: m[3] ?? '' });
    } else if ((m = NOTE.exec(l.text))) e.note = m[1];
    else throw new FigureError(l.line, `I cannot read "${l.text}". Lines start with peak, read, write, total or note.`);
  }
  if (!e.peak) throw new FigureError(1, 'the peak is missing. Write one such as peak "1,200 rps" { reads: 1080, writes: 120 }.');
  return e;
}

const WIDTH = 840, LEFT = 32, INNER = WIDTH - 2 * LEFT, LEAST = 118;
const rate = (n: number, what: string) => `${n.toLocaleString('en-US')} ${what}/s`;

export function drawEstimates(source: string) {
  const e = parseEstimates(source);
  const out = [text(LEFT, 38, 'PEAK TRAFFIC', { size: 11, weight: 600, color: COLOR.muted }), text(LEFT, 74, e.peak!, { size: 30, weight: 700 })];
  const room = INNER - widthOf(e.peak!, 30) - 20;
  const noteBelow = widthOf(e.note, 12) > room;
  if (e.note && !noteBelow) out.push(text(LEFT + INNER, 74, e.note, { size: 12, color: COLOR.muted, anchor: 'end' }));
  let y = 92;

  const all = e.reads + e.writes;
  const middle = { read: LEFT, write: LEFT };
  if (all > 0) {
    // To scale, but never too thin for its number.
    const both = e.reads > 0 && e.writes > 0;
    const reads = both ? Math.min(INNER - LEAST, Math.max(LEAST, Math.round(INNER * e.reads / all))) : e.reads > 0 ? INNER : 0;
    const bar = (flow: 'read' | 'write', x: number, w: number, label: string) => {
      middle[flow] = x + w / 2;
      out.push(`<rect x="${x}" y="${y}" width="${w}" height="34" rx="8" fill="${COLOR[flow]}" fill-opacity=".2" stroke="${COLOR[flow]}" stroke-opacity=".65"/>`,
        text(x + 12, y + 22, label, { size: 12.5, weight: 600, color: COLOR[flow], mono: true }));
    };
    if (e.reads > 0) bar('read', LEFT, both ? reads - 3 : reads, rate(e.reads, 'reads'));
    if (e.writes > 0) bar('write', both ? LEFT + reads + 3 : LEFT, both ? INNER - reads - 3 : INNER, rate(e.writes, 'writes'));
    y += 34;
  }

  const rows = (['read', 'write'] as const).filter(f => e[f].length > 0);
  for (const flow of rows) {
    const steps = e[flow];
    if (rows.length === 1 && e[`${flow}s`] > 0) {
      const from = middle[flow], to = LEFT + 90;
      out.push(arrow(Math.abs(from - to) < 20 ? `M${from} ${y}V${y + 46}` : `M${from} ${y}v16a8 8 0 0 ${from > to ? 1 : 0} ${from > to ? -8 : 8} 8H${to + (from > to ? 8 : -8)}a8 8 0 0 ${from > to ? 0 : 1} ${from > to ? -8 : 8} 8v14`, flow));
      y += 50;
    } else {
      y += 30;
      out.push(text(LEFT, y, flow === 'read' ? 'READS' : 'WRITES', { size: 11, weight: 600, color: COLOR[flow] }));
      y += 12;
    }
    const gap = steps.length > 3 ? 28 : 64;
    const w = Math.min(260, (INNER - (steps.length - 1) * gap) / steps.length);
    const size = Math.min(...steps.map(s => fit(s.how, 11.5, w - 24, true).size)); // one size for the row
    steps.forEach((s, i) => {
      const x = LEFT + i * (w + gap);
      out.push(`<rect x="${x}" y="${y}" width="${w}" height="62" rx="10" fill="${COLOR.surface}" stroke="${COLOR.border}"/>`,
        text(x + 14, y + 27, fit(s.value, 18, w - 24).s, { size: fit(s.value, 18, w - 24).size, weight: 700 }), text(x + 14, y + 48, fit(s.how, size, w - 24, true).s, { size, color: COLOR.muted, mono: true }));
      if (i > 0) out.push(arrow(`M${x - gap + 4} ${y + 31}H${x - 4}`, flow));
    });
    y += 62;
  }

  if (e.totals.length > 0) {
    y += 20;
    out.push(`<line x1="${LEFT}" y1="${y}" x2="${LEFT + INNER}" y2="${y}" stroke="${COLOR.border}"/>`);
    e.totals.forEach((t, i) => {
      const x = LEFT + (i % 2) * INNER / 2, top = y + 17 + Math.floor(i / 2) * 62;
      const how = fit(t.how, 12, INNER / 2 - 76);
      out.push(tile(t.kind, x + 24, top, 48), text(x + 62, top + 22, t.value, { size: 20, weight: 700 }), text(x + 62, top + 42, how.s, { size: how.size, color: COLOR.muted }));
    });
    y += 17 + Math.ceil(e.totals.length / 2) * 62 - 14;
  }
  if (e.note && noteBelow) {
    y += 26;
    const note = fit(e.note, 12, INNER);
    out.push(text(LEFT, y, note.s, { size: note.size, color: COLOR.muted }));
  }
  const said = [...e.read, ...e.write, ...e.totals].map(s => `${s.value} (${s.how})`).join('; ');
  return figure(WIDTH, y + 24, `Estimates. Peak ${e.peak}. ${said}`, out.join(''));
}
