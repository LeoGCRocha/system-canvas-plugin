/** What a block does, without Obsidian: frame the website's canvas (`/embed.html`) with the source in the link. */

export const WAIT_MS = 10_000;

export type Size = { width: number; height: number };

/** The same packing as the website's share links: JSON, deflated, base64url, after `#`, which a browser never sends. */
export async function frameUrl(server: string, source: string) {
  const zip = new CompressionStream('deflate-raw');
  const writer = zip.writable.getWriter();
  void writer.write(new TextEncoder().encode(JSON.stringify({ n: 'Obsidian note', s: source })));
  void writer.close();
  const bytes = new Uint8Array(await new Response(zip.readable).arrayBuffer());
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const data = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${server.replace(/\/+$/, '')}/embed.html#v1.${data}`;
}

/** The drawing scaled to the note's width (never above 1.5×), plus room for the controls, within limits. */
export function frameHeight({ width, height }: Size, frameWidth: number) {
  const scale = width > 0 ? Math.min(1.5, frameWidth / (width + 48)) : 0;
  return Math.round(Math.min(640, Math.max(280, height * scale + 140)));
}

/** Puts the frame in `el`. Returns what stops listening to it. */
export function showDiagram(el: HTMLElement, url: string, server: string) {
  const win = el.ownerDocument.defaultView!;
  el.empty();
  const frame = el.createEl('iframe', { cls: 'system-canvas-frame' });
  frame.title = 'System diagram';
  frame.src = url;

  let message: HTMLElement | undefined;
  const timer = win.setTimeout(() => {
    frame.classList.add('system-canvas-hidden'); // an empty box above the message says nothing
    message = el.createDiv({
      cls: 'system-canvas-message',
      text: `No answer from ${server}. Check your connection and the server address in the plugin settings.`,
    });
  }, WAIT_MS);

  const origin = new URL(url).origin;
  const onMessage = (e: MessageEvent) => {
    const data = e.data as ({ type?: string } & Size) | null;
    if (e.source !== frame.contentWindow || e.origin !== origin || data?.type !== 'system-canvas:size') return;
    win.clearTimeout(timer);
    message?.remove();
    frame.classList.remove('system-canvas-hidden');
    if (data.width > 0) frame.style.height = `${frameHeight(data, frame.clientWidth)}px`;
  };
  win.addEventListener('message', onMessage);
  return () => { win.clearTimeout(timer); win.removeEventListener('message', onMessage); };
}
