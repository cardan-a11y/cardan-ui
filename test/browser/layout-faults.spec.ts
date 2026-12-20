import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { layoutFaults, lookOf } from './layout';

/**
 * `layoutFaults()` on pages of its own: each fault it names, and beside each
 * the design it must leave alone. A 2px difference is no fault.
 */
const BASE = `
  body { margin: 0; padding: 40px; font: 16px/1.5 sans-serif; background: #fff; color: #000; }
  .card { background: #eee; border-radius: 8px; padding: 16px; width: 300px; }
`;

async function faults(page: Page, css: string, html: string, ignore?: string) {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.setContent(
    `<!doctype html><html lang="en"><title>Layout</title><style>${BASE}${css}</style><body>${html}</body></html>`,
  );
  return layoutFaults(page, { ignore });
}

test.describe('layoutFaults()', () => {
  test('a page with room everywhere has none', async ({ page }) => {
    expect(
      await faults(
        page,
        '.row { display: flex; gap: 8px; margin-top: 16px; } button { border-radius: 4px; padding: 4px 12px; }',
        `<h1>Title</h1><p>Text under the title.</p>
         <div class="card"><p>Text in a card.</p></div>
         <div class="row"><button>Cancel</button><button>Save</button></div>`,
      ),
    ).toEqual([]);
  });

  test('overlap: a text pulled over the one above it', async ({ page }) => {
    expect(
      await faults(
        page,
        '.pulled { margin-top: -36px; }',
        '<p>First line of text</p><p class="pulled">Second line of text</p>',
      ),
    ).toEqual([
      'overlap: p "First line of text" and p.pulled "Second line of text"',
    ]);
  });

  test('overlap: none for two tight lines, nor for a layer with its own background', async ({
    page,
  }) => {
    expect(
      await faults(
        page,
        `h1 { line-height: 1; width: 200px; }
         .bar { position: sticky; top: 0; margin-top: -44px; background: #ddd; padding: 4px 8px; }`,
        '<h1>A long <em>title that wraps</em> over lines</h1><p>Text under a bar</p><div class="bar">Sticky bar</div>',
      ),
    ).toEqual([]);
  });

  test('cut off: text past a box that clips it', async ({ page }) => {
    expect(
      await faults(
        page,
        '.clip { width: 100px; padding: 0 8px; overflow: hidden; white-space: nowrap; }',
        '<div class="clip">A text that is longer than its box</div>',
      ),
    ).toEqual([
      'cut off: div.clip "A text that is longer than its box" by div.clip',
    ]);
  });

  test('cut off: none with an ellipsis, a line clamp, a scrolling box or text for a screen reader', async ({
    page,
  }) => {
    expect(
      await faults(
        page,
        `.box { width: 100px; padding: 0 8px; white-space: nowrap; }
         .ellipsis { overflow: hidden; text-overflow: ellipsis; }
         .scroll { overflow: auto; }
         .clamp { width: 100px; padding: 0 8px; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
         .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }`,
        `<div class="box ellipsis">A text that is longer than its box</div>
         <div class="box scroll">A text that is longer than its box</div>
         <div class="clamp">A text that is longer than its box and takes more lines than two</div>
         <span class="sr">Only for a screen reader, and long</span>`,
      ),
    ).toEqual([]);
  });

  test('no space: a card without padding', async ({ page }) => {
    expect(
      await faults(
        page,
        '.bare { padding: 0; }',
        '<div class="card bare"><p>Text against the edge</p><p>And more</p><p>And more</p></div>',
      ),
    ).toEqual([
      'no space: "Text against the edge" touches the left edge of div.card',
    ]);
  });

  test('no space: none 2px from the edge, nor on a line with a border under it', async ({
    page,
  }) => {
    expect(
      await faults(
        page,
        '.tight { padding: 2px; } .row { border-bottom: 1px solid #999; }',
        '<div class="card tight"><p>Text close to the edge</p></div><div class="row">A row of a list</div>',
      ),
    ).toEqual([]);
  });

  test('touching: two cards, and two buttons, without a gap', async ({
    page,
  }) => {
    expect(
      await faults(
        page,
        '.row { display: flex; margin-top: 16px; } button { border-radius: 4px; padding: 4px 12px; border: 1px solid #333; background: #fff; }',
        `<div class="card">One</div><div class="card">Two</div>
         <div class="row"><button>Cancel</button><button>Save</button></div>`,
      ),
    ).toEqual([
      'touching: button "Cancel" and button "Save", side by side',
      'touching: div.card "One" and div.card "Two", one under the other',
    ]);
  });

  test('touching: none for a joined group with square corners, nor 2px apart', async ({
    page,
  }) => {
    expect(
      await faults(
        page,
        `.row { display: flex; margin-top: 16px; } button { padding: 4px 12px; border: 1px solid #333; background: #fff; }
         .first { border-radius: 4px 0 0 4px; } .last { border-radius: 0 4px 4px 0; }
         .card + .card { margin-top: 2px; }`,
        `<div class="card">One</div><div class="card">Two</div>
         <div class="row"><button class="first">Day</button><button class="last">Week</button></div>`,
      ),
    ).toEqual([]);
  });

  test('ignore leaves out what a selector matches', async ({ page }) => {
    expect(
      await faults(
        page,
        '.clip { width: 100px; overflow: hidden; white-space: nowrap; }',
        '<div class="clip">A text that is longer than its box</div>',
        '.clip',
      ),
    ).toEqual([]);
  });
});

test('lookOf(): each text, field, image and icon with its place, control and surface', async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.setContent(
    `<!doctype html><html lang="en"><title>Look</title><style>${BASE} button { width: 120px; height: 40px; font-weight: 600; }</style>
     <body><div class="card"><label>Name <input name="name"></label><button>Save</button></div></body></html>`,
  );
  const look = await lookOf(page);

  expect(look.items.map((item) => item.text)).toEqual([
    'Name',
    '[field] Name',
    'Save',
  ]);
  expect(look.items[2]).toMatchObject({
    tag: 'button',
    fontWeight: '600',
    control: { tag: 'button', width: 120, height: 40 },
    surface: { background: 'rgb(239, 239, 239)' },
  });
  expect(look.items[0]!.surface).toEqual({
    background: 'rgb(238, 238, 238)',
    left: 16,
    top: expect.any(Number),
    first: true,
  });
  expect(look.faults).toEqual([]);
});
