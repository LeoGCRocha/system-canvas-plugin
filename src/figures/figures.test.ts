// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from 'vitest';
import { FIGURES, showFigure } from '.';
import { columnsOf, parseData } from './data-model';

const estimates = FIGURES['sdflow-estimates'], data = FIGURES['sdflow-data'], sequence = FIGURES['sdflow-sequence'];

beforeAll(() => Object.assign(HTMLElement.prototype, {
  createDiv(this: HTMLElement, o: { cls: string; text: string }) {
    const child = this.appendChild(this.ownerDocument.createElement('div'));
    child.className = o.cls;
    child.textContent = o.text;
    return child;
  },
}));

/** The block as a note shows it. */
function shown(draw: (s: string) => string, source: string) {
  const el = document.createElement('div');
  showFigure(el, draw, source);
  return el;
}
const texts = (el: HTMLElement) => [...el.querySelectorAll('text')].map(t => t.textContent);

const TABLES = `
users: postgres "users" {
  id uuid pk
  invited_by uuid fk
}
orders: postgres "orders" "Postgres table" {
  id uuid pk
  user_id uuid fk
}
items: postgres "items" {
  order_id uuid fk
}
log: kafka "events"
orders.user_id -> users.id
users.invited_by -> users.id
items.order_id -> orders.id
orders -> log`;

describe('estimates', () => {
  it('show the peak, its split, each step and each total', () => {
    const el = shown(estimates, 'peak "1,200 rps" { reads: 1080, writes: 120 }\nwrite "40 pastes/s" "120 / 3" # the average\nwrite "80 MB/s" "40 x 2 MB"\ntotal aws.s3 "2.5 PB" "1 year"');
    expect(texts(el)).toEqual(['PEAK TRAFFIC', '1,200 rps', '1,080 reads/s', '120 writes/s', '40 pastes/s', '120 / 3', '80 MB/s', '40 x 2 MB', '2.5 PB', '1 year']);
  });

  it('name the rows when both reads and writes have steps', () => {
    const el = shown(estimates, 'peak "9 rps" { reads: 6, writes: 3 }\nread "1/s"\nwrite "2/s"');
    expect(texts(el)).toEqual(expect.arrayContaining(['READS', 'WRITES']));
  });
});

it('keeps a long explanation inside its card', () => {
  const long = 'x'.repeat(200);
  const how = texts(shown(estimates, `peak "1 rps"\nwrite "1/s" "${long}"`)).at(-1);
  expect(how).toMatch(/^x{20,60}…$/);
});

describe('a sequence', () => {
  it('numbers the messages in order, a call to itself included', () => {
    const el = shown(sequence, 'a: service "API"\nb: postgres "DB"\na -> a "wakes"\na -> b "reads" [read]\nb ~> a "event"');
    expect(texts(el)).toEqual(['API', '', 'DB', '', '1', 'wakes', '2', 'reads', '3', 'event']);
    expect(el.querySelectorAll('path[marker-end]')).toHaveLength(3);
  });
});

describe('a data model', () => {
  it('shows the fields and one arrow per link', () => {
    const el = shown(data, TABLES);
    expect(texts(el)).toEqual(expect.arrayContaining(['orders', 'Postgres table', 'user_id', 'uuid  FK']));
    expect(el.querySelectorAll('path[marker-end]')).toHaveLength(4);
  });

  it('keeps linked entities in the same column or in the next, so no arrow crosses a table', () => {
    const { entities, links } = parseData(TABLES);
    const column = columnsOf(entities, links);
    expect(column.size).toBe(entities.length);
    for (const l of links) expect(Math.abs(column.get(l.from)! - column.get(l.to)!)).toBeLessThanOrEqual(1);
  });

  it('draws entities that nothing links', () => {
    expect(texts(shown(data, 'a: postgres "a"\nb: redis "b"\nc: kafka "c"'))).toEqual(expect.arrayContaining(['a', 'b', 'c']));
  });
});

describe('a block with a mistake', () => {
  it.each([
    [estimates, 'write "1/s"', 'Line 1: the peak is missing'],
    [estimates, 'peak "1 rps"\n\naverage "2"', 'Line 3: I cannot read "average "2"'],
    [estimates, 'peak "1 rps\nwrite "2/s"', 'Line 1: a quote is missing'],
    [estimates, 'peak "1 rps"\ntotal floppy "1 MB"', 'Line 2: there is no component kind "floppy"'],
    [sequence, 'a: service "A"\na -> b "x"', 'Line 2: "b" is not declared'],
    [sequence, 'a: service "A"\na -> a "x" [maybe]', 'Line 2: [maybe] is not one of'],
    [sequence, 'a: service "A"\na: worker "B"', 'Line 2: "a" is already used'],
    [sequence, 'a: service "A"', 'there is no message to draw'],
    [data, 'a: postgres "a" {\n  id uuid pk', 'Line 1: "a" has no closing }'],
    [data, 'a: postgres "a" {\n  id uuid pk\n}\na.ids -> a', 'Line 4: "a" has no field "ids"'],
    [data, '', 'there is nothing to draw'],
  ])('says what to fix (%#)', (draw, source, message) => {
    const el = shown(draw, source);
    expect(el.querySelector('svg')).toBeNull();
    expect(el.querySelector('.system-canvas-message')!.textContent).toContain(message);
  });
});

it('shows text from the note as text, never as markup', () => {
  const el = shown(sequence, 'a: service "<script>x</script> url(#a) & \'b\'"\na -> a "<img src=x>"');
  expect(el.querySelector('script, img')).toBeNull();
  expect(texts(el)).toEqual(expect.arrayContaining(["<script>x</script> url(#a) & 'b'", '<img src=x>']));
});

it('gives each figure its own ids, since hiding one would take the arrows of the others', () => {
  const ids = () => [...shown(data, 'a: aws.s3 "a"').querySelectorAll('[id]')].map(e => e.id);
  const [one, two] = [ids(), ids()];
  expect(one.length).toBeGreaterThan(0);
  expect(one.filter(id => two.includes(id))).toEqual([]);
});
