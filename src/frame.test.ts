// @vitest-environment jsdom
import { inflateRawSync } from 'node:zlib';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { frameHeight, frameUrl, showDiagram, WAIT_MS } from './frame';

describe('the frame address', () => {
  it('carries the source in the fragment, packed as a share link', async () => {
    const url = await frameUrl('https://x.test/', 'a: service "é"');
    expect(url).toMatch(/^https:\/\/x\.test\/embed\.html#v1\.[\w-]+$/);
    const json = inflateRawSync(Buffer.from(url.split('#v1.')[1], 'base64url')).toString();
    expect(JSON.parse(json)).toEqual({ n: 'Obsidian note', s: 'a: service "é"' });
  });
});

describe('the frame height', () => {
  it.each([
    [{ width: 0, height: 0 }, 700, 280],
    [{ width: 650, height: 250 }, 700, 391],
    [{ width: 2000, height: 400 }, 700, 280],
    [{ width: 200, height: 2000 }, 700, 640],
  ])('fits %j in a note %i wide', (size, width, height) => expect(frameHeight(size, width)).toBe(height));
});

describe('a shown diagram', () => {
  // Obsidian adds these to every element; jsdom does not have them.
  beforeAll(() => Object.assign(HTMLElement.prototype, {
    empty(this: HTMLElement) { this.textContent = ''; },
    createEl(this: HTMLElement, tag: string, o: { cls?: string; text?: string } = {}) {
      const child = this.appendChild(this.ownerDocument.createElement(tag));
      child.className = o.cls ?? '';
      child.textContent = o.text ?? '';
      return child;
    },
    createDiv(this: HTMLElement, o: { cls?: string; text?: string }) { return this.createEl('div', o); },
  }));
  beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = '<div></div>'; });
  afterEach(() => vi.useRealTimers());
  const open = () => {
    const el = document.body.firstElementChild as HTMLElement;
    const stop = showDiagram(el, 'https://x.test/embed.html#v1.abc', 'https://x.test');
    return { el, stop, frame: el.querySelector('iframe')! };
  };
  const say = (source: Window | null, origin: string, data: object) => window.dispatchEvent(new MessageEvent('message', { source, origin, data }));
  const size = { type: 'system-canvas:size', width: 650, height: 250 };

  it('takes the height its own frame asks for', () => {
    const { el, frame } = open();
    Object.defineProperty(frame, 'clientWidth', { value: 700 });
    say(frame.contentWindow, 'https://x.test', size);
    expect(frame.style.height).toBe('391px');
    vi.advanceTimersByTime(WAIT_MS);
    expect(el.textContent).toBe('');
  });

  it('ignores other windows and origins, and says when the server does not answer', () => {
    const { el, frame } = open();
    say(window, 'https://x.test', size);
    say(frame.contentWindow, 'https://evil.test', size);
    expect(frame.style.height).toBe('');
    vi.advanceTimersByTime(WAIT_MS);
    expect(el.textContent).toContain('No answer from https://x.test');
    expect(frame.classList).toContain('system-canvas-hidden');
  });

  it('takes the message back when the answer comes late, and stops listening when told', () => {
    const { el, frame, stop } = open();
    vi.advanceTimersByTime(WAIT_MS);
    say(frame.contentWindow, 'https://x.test', size);
    expect(el.textContent).toBe('');
    expect(frame.classList).not.toContain('system-canvas-hidden');
    stop();
    frame.style.height = '';
    say(frame.contentWindow, 'https://x.test', size);
    expect(frame.style.height).toBe('');
  });
});
