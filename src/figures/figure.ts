/** What the three figures share: reading a block line by line, and the look of System Canvas. */
import data from './icons.json';

const kinds = data.kinds as unknown as Record<string, [icon: string, color: string]>;
const icons = data.icons as unknown as Record<string, [viewBox: string, inner: string]>;

/** A mistake in a block, with the line to fix. */
export class FigureError extends Error {
  constructor(readonly line: number, message: string) {
    super(`Line ${line}: ${message}`);
  }
}

export type Line = { text: string; line: number };

/** The lines that say something, without comments. A # inside quotes is text. */
export function linesOf(source: string): Line[] {
  return source.split('\n')
    .map((raw, i) => ({ text: (/^(?:[^"#]|"[^"]*")*/.exec(raw)?.[0] ?? '').trim(), raw: raw.trim(), line: i + 1 }))
    .filter(l => {
      if (l.text === '' && l.raw !== '' && !l.raw.startsWith('#')) throw new FigureError(l.line, `I cannot read "${l.raw}".`);
      return l.text !== '';
    })
    .map(l => {
      if ((l.raw.match(/"/g) ?? []).length % 2) throw new FigureError(l.line, 'a quote is missing.');
      return { text: l.text, line: l.line };
    });
}

export type Part = { id: string; kind: string; label: string; detail: string };

const PART = /^(\w+)\s*:\s*([\w.]+)(?:\s+"([^"]*)")?(?:\s+"([^"]*)")?$/;

/** `id: kind "Label" "detail"`, as a component of a diagram. Null when the line is something else. */
export function partOf({ text, line }: Line, known: ReadonlyMap<string, unknown>): Part | null {
  const m = PART.exec(text);
  if (!m) return null;
  const [, id, kind, label, detail] = m;
  if (!kinds[kind]) throw new FigureError(line, `there is no component kind "${kind}". Use a generic one, such as service or database, or update the plugin.`);
  if (known.has(id)) throw new FigureError(line, `"${id}" is already used.`);
  return { id, kind, label: label ?? id, detail: detail ?? '' };
}

export const COLOR = {
  canvas: '#0A0E13', surface: '#121821', border: '#1E2733', ink: '#E6EAF0', muted: '#8390A2', edge: '#475569', dot: '#1A222D',
  read: '#38BDF8', write: '#F472B6', async: '#34D399', plain: '#94A3B8', reply: '#8390A2',
};
export type Flow = 'read' | 'write' | 'async' | 'plain' | 'reply';
const FLOWS: Flow[] = ['read', 'write', 'async', 'plain', 'reply'];

const MONO = 'JetBrains Mono, ui-monospace, Menlo, Consolas, monospace';
const SANS = 'Inter, Segoe UI, system-ui, sans-serif';

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/#/g, '&#35;');

/** Estimated, as there is no page to measure on. Generous, because the fonts of each computer differ. */
export const widthOf = (s: string, size: number, mono = false) => [...s].length * size * (mono ? 0.62 : 0.58);

/** Text that has to stay within `room`: smaller first, then cut. */
export function fit(s: string, size: number, room: number, mono = false) {
  const own = Math.max(9, Math.min(size, size * room / Math.max(1, widthOf(s, size, mono))));
  const most = Math.floor(room / widthOf('x', own, mono));
  return { s: [...s].length > most ? `${[...s].slice(0, most - 1).join('')}…` : s, size: own };
}

type TextStyle = { size?: number; color?: string; weight?: number; anchor?: 'start' | 'middle' | 'end'; mono?: boolean };
export function text(x: number, y: number, s: string, { size = 13, color = COLOR.ink, weight = 400, anchor = 'start', mono = false }: TextStyle = {}) {
  return `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}"${mono ? ` font-family="${MONO}"` : ''}>${escape(s)}</text>`;
}

/** The website's component tile, `size` wide, centered on `cx`. */
export function tile(kind: string, cx: number, y: number, size = 52) {
  const [icon, color] = kinds[kind];
  const [viewBox, inner] = icons[icon];
  const box = `x="${cx - size / 2}" y="${y}" width="${size}" height="${size}" rx="${size / 4}"`;
  const mark = size * 0.6;
  return `<rect ${box} fill="${COLOR.surface}"/><rect ${box} fill="${color}" fill-opacity=".14" stroke="${color}" stroke-opacity=".5"/>`
    + `<svg x="${cx - mark / 2}" y="${y + (size - mark) / 2}" width="${mark}" height="${mark}" viewBox="${viewBox}" color="${color}">${inner}</svg>`;
}

export const colorOf = (kind: string) => kinds[kind][1];

export function arrow(d: string, flow: Flow) {
  const dashed = flow === 'async' || flow === 'reply' ? ' stroke-dasharray="5 4"' : '';
  return `<path d="${d}" fill="none" stroke="${COLOR[flow]}" stroke-width="1.6"${dashed} marker-end="url(#${flow})"/>`;
}

let figures = 0;

/** The finished picture. Its ids are its own: a note has several figures, and hiding one must not break the others. */
export function figure(width: number, height: number, label: string, body: string) {
  const own = `sc${++figures}-`;
  const marker = (flow: Flow) => `<marker id="${flow}" markerWidth="9" markerHeight="8" refX="8" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L9 4L0 8z" fill="${COLOR[flow]}"/></marker>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escape(label)}" style="max-width:${width}px" font-family="${SANS}">`
    + `<defs><pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="11" cy="11" r="1" fill="${COLOR.dot}"/></pattern>${FLOWS.map(marker).join('')}</defs>`
    + `<rect width="${width}" height="${height}" rx="12" fill="${COLOR.canvas}"/><rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="12" fill="url(#dots)" stroke="${COLOR.border}"/>`
    + `${body}</svg>`;
  return svg.replace(/(<[^>]*?\s)id="/g, `$1id="${own}`).replace(/url\(#/g, `url(#${own}`).replace(/href="#/g, `href="#${own}`);
}
