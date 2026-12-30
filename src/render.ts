/** What a block does, without Obsidian: ask the server for the drawing and put the answer in an element. */

export type Post = (url: string, body: string) => Promise<{ status: number; text: string }>;

export type Diagnostic = { severity: 'info' | 'warning' | 'error'; message: string; span: { line: number } };

export type Result = { svg: string | null; diagnostics: Diagnostic[] } | { failure: string };

const MAX_CACHED = 50;

/** Obsidian draws a block again on every visit to its note, so answers are kept; failures are not. */
export function createRenderer(post: Post) {
  const cache = new Map<string, Promise<Result>>();
  return (server: string, source: string): Promise<Result> => {
    const base = server.replace(/\/+$/, '');
    const key = `${base}\n${source}`;
    let result = cache.get(key);
    if (!result) {
      result = fetchDrawing(post, base, source);
      cache.set(key, result);
      if (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value!);
      void result.then(r => { if ('failure' in r) cache.delete(key); });
    }
    return result;
  };
}

async function fetchDrawing(post: Post, base: string, source: string): Promise<Result> {
  let answer;
  try {
    answer = await post(`${base}/api/render`, JSON.stringify({ source }));
  } catch {
    return { failure: `Cannot reach ${base}. Check your connection and the server address in the plugin settings.` };
  }

  const { status, text } = answer;
  if (status === 404) return { failure: `${base} has no /render yet. Update the server, or check its address.` };
  if (status === 429) return { failure: 'Too many requests. Wait a minute and reopen the note.' };
  try {
    const body = JSON.parse(text);
    if (status === 200 && Array.isArray(body.diagnostics)) return { svg: body.svg ?? null, diagnostics: body.diagnostics };
    if (status === 400 && body.errors) return { failure: Object.values(body.errors).flat().join(' ') };
  } catch {
    // Not JSON: a proxy's error page, or another site.
  }
  return { failure: status === 200 ? `${base} answered with something else. Check the server address.` : `The server answered ${status}.` };
}

function add<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, cls: string, text?: string) {
  const el = parent.appendChild(parent.ownerDocument.createElement(tag));
  el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
}

/** The drawing is an image, so nothing inside the SVG can run; messages are text. */
export function show(el: HTMLElement, result: Result) {
  el.textContent = '';
  if ('failure' in result) {
    add(el, 'div', 'system-canvas-message', result.failure);
    return;
  }

  const problems = result.diagnostics.filter(d => d.severity !== 'info');
  if (result.svg) {
    const img = add(el, 'img', 'system-canvas-diagram');
    img.alt = 'System diagram';
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(result.svg)}`;
  } else if (problems.length === 0) {
    add(el, 'div', 'system-canvas-message', 'Nothing to draw yet.');
  }

  if (problems.length > 0) {
    const list = add(el, 'ul', 'system-canvas-problems');
    for (const d of problems) add(list, 'li', `system-canvas-${d.severity}`, `Line ${d.span.line}: ${d.message}`);
  }
}
