// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { createRenderer, show, type Post } from './render';

const svg = '<svg xmlns="http://www.w3.org/2000/svg"/>';
const ok = (body: object): Post => vi.fn(async () => ({ status: 200, text: JSON.stringify(body) }));
const block = async (post: Post, source = 'a: service') => {
  const el = document.createElement('div');
  show(el, await createRenderer(post)('https://x.test/', source));
  return el;
};

describe('an sdflow block', () => {
  it('posts the source to the server and shows the drawing as an image', async () => {
    const post = ok({ svg, diagnostics: [], isExecutable: true });
    const el = await block(post);
    expect(post).toHaveBeenCalledWith('https://x.test/api/render', JSON.stringify({ source: 'a: service' }));
    expect(el.querySelector('img')!.getAttribute('src')).toBe(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
    expect(el.querySelector('li')).toBeNull();
  });

  it('lists errors and warnings with their line, as text', async () => {
    const el = await block(ok({ svg: null, isExecutable: false, diagnostics: [
      { severity: 'error', message: '<b>bad</b>', span: { line: 2 } },
      { severity: 'info', message: 'just so you know', span: { line: 1 } },
    ] }));
    expect([...el.querySelectorAll('li')].map(li => li.textContent)).toEqual(['Line 2: <b>bad</b>']);
    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('b')).toBeNull();
  });

  it('says so when there is nothing to draw', async () => {
    expect((await block(ok({ svg: null, diagnostics: [], isExecutable: true }))).textContent).toBe('Nothing to draw yet.');
  });

  it.each([
    [404, '', 'no /render'],
    [429, '', 'Too many requests'],
    [500, 'oops', 'answered 500'],
    [200, '<html>', 'answered with something else'],
    [400, '{"errors":{"source":["The source is over 100 KB."]}}', 'over 100 KB'],
  ])('shows a message for a %i answer', async (status, text, message) => {
    const el = await block(async () => ({ status, text }));
    expect(el.textContent).toContain(message);
  });

  it('shows a message when the server cannot be reached', async () => {
    const el = await block(async () => { throw new Error('net::ERR'); });
    expect(el.textContent).toContain('Cannot reach https://x.test');
  });

  it('asks once per source, and again after a failure', async () => {
    const post = vi.fn<Post>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ status: 200, text: JSON.stringify({ svg, diagnostics: [] }) });
    const render = createRenderer(post);
    await render('https://x.test', 'a');
    await render('https://x.test', 'a');
    await render('https://x.test', 'a');
    expect(post).toHaveBeenCalledTimes(2);
  });
});
