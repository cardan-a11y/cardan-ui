import type { Locator, Page } from '@playwright/test';
import { expect, test } from './test';
import { gotoHydrated } from './helpers';

/**
 * The rhythm of Prose and MarkdownPreview: spacing is their contract, so
 * these measure boxes (the second exception to "no visual assertions").
 */

type Gap = {
  /** Tag of the element below the gap */
  tag: string;
  /** Space between the two boxes, in px */
  gap: number;
  /** Font size of the element that carries the space, in px */
  fontSize: number;
};

/** The vertical gaps between the text blocks of a flow, top to bottom */
function gaps(root: Locator): Promise<Gap[]> {
  return root.evaluate((element) => {
    const round = (px: number) => Math.round(px * 100) / 100;
    const blocks = [
      ...element.querySelectorAll<HTMLElement>(
        'h1, h2, h3, h4, h5, h6, p, li, .video-player',
      ),
    ].filter((block) => !block.parentElement?.closest('li, .video-player'));

    return blocks.slice(1).map((block, index) => {
      const above = blocks[index]!;
      const carrier =
        /^H\d$/.test(above.tagName) && !/^H\d$/.test(block.tagName)
          ? above
          : block;

      return {
        tag: block.tagName.toLowerCase(),
        gap: round(
          block.getBoundingClientRect().top -
            above.getBoundingClientRect().bottom,
        ),
        fontSize: parseFloat(getComputedStyle(carrier).fontSize),
      };
    });
  });
}

/** The space between a flow's content edges and its first and last child */
function outerSpace(root: Locator) {
  return root.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const deepest = (edge: 'firstElementChild' | 'lastElementChild') => {
      let child = element[edge] as HTMLElement;
      while (child.matches('section') && child[edge]) {
        child = child[edge] as HTMLElement;
      }
      return child.getBoundingClientRect();
    };

    const round = (px: number) => Math.round(px * 100) / 100;

    return {
      top: round(
        deepest('firstElementChild').top -
          box.top -
          parseFloat(style.borderTopWidth) -
          parseFloat(style.paddingTop),
      ),
      bottom: round(
        box.bottom -
          parseFloat(style.borderBottomWidth) -
          parseFloat(style.paddingBottom) -
          deepest('lastElementChild').bottom,
      ),
    };
  });
}

const BLOCKS = {
  paragraph: '<p>A paragraph of running text.</p>',
  heading: '<h3>A heading</h3>',
  list: '<ul><li>One</li><li>Two</li></ul>',
  section: '<section><h3>A section</h3><p>Its text.</p></section>',
};

/** A Prose of the page, given other children and a display of its own */
async function proseWith(page: Page, display: string, html: string) {
  return page.evaluate(
    ({ display, html }) => {
      const prose = document
        .querySelector('[data-case="prose-mixed"]')!
        .cloneNode() as HTMLElement;
      prose.removeAttribute('data-case');
      prose.dataset.fixture = '';
      prose.style.display = display;
      if (display === 'flex') prose.style.flexDirection = 'column';
      prose.innerHTML = html;
      document.querySelector('[data-fixture]')?.remove();
      document.querySelector('main')!.append(prose);
    },
    { display, html },
  );
}

test.beforeEach(async ({ page }) => {
  await gotoHydrated(page, '/prose');
});

test('the first and the last child add no space to the box around them, in block, flex and grid', async ({
  page,
}) => {
  const fixture = page.locator('[data-fixture]');

  for (const display of ['block', 'flex', 'grid']) {
    for (const [first, firstHtml] of Object.entries(BLOCKS)) {
      for (const [last, lastHtml] of Object.entries(BLOCKS)) {
        await proseWith(
          page,
          display,
          `${firstHtml}<p>Between.</p>${lastHtml}`,
        );

        expect(
          await outerSpace(fixture),
          `${first} first, ${last} last, display: ${display}`,
        ).toEqual({ top: 0, bottom: 0 });
      }
    }
  }
});

test('the gaps are in order: list items, paragraphs, a heading to its text, sections', async ({
  page,
}) => {
  const flow = await gaps(page.locator('[data-case="prose-sections"]'));
  const [scopeText, paragraph, firstItem, item, , method] = flow;

  expect(item!.tag).toBe('li');
  expect(item!.gap).toBeLessThan(paragraph!.gap);
  expect(scopeText!.gap).toBeLessThan(paragraph!.gap);
  expect(firstItem!.gap).toBe(paragraph!.gap);
  expect(method!.tag).toBe('h3');
  expect(method!.gap).toBeGreaterThan(paragraph!.gap);
  expect(method!.gap).toBeGreaterThan(scopeText!.gap);
});

test('each gap is the same multiple of its font size at sm, md and lg, in Prose and Markdown', async ({
  page,
}) => {
  const ratios = async (name: string) =>
    (await gaps(page.locator(`[data-case="${name}"]`))).map(
      ({ tag, gap, fontSize }) => `${tag} ${(gap / fontSize).toFixed(2)}`,
    );

  await page.getByRole('radio', { name: 'md' }).check();
  const expected = await ratios('prose-sections');
  expect(expected).toEqual([
    'p 0.75',
    'p 1.25',
    'li 1.25',
    'li 0.35',
    'li 0.35',
    'h3 2.00',
    'p 0.75',
    'h4 2.00',
    'p 0.75',
  ]);

  for (const size of ['sm', 'md', 'lg']) {
    await page.getByRole('radio', { name: size }).check();
    // A heading in a section and one in Markdown get the same space above
    expect(await ratios('prose-sections'), size).toEqual(expected);
    expect(await ratios('prose-markdown'), size).toEqual(expected);
  }
});

test('a button stands further from the text around it than a paragraph does', async ({
  page,
}) => {
  const [above, below] = await page
    .locator('[data-case="prose-button"]')
    .evaluate((element) => {
      const [before, button, after] = [...element.children].map((child) => ({
        box: child.getBoundingClientRect(),
        fontSize: parseFloat(getComputedStyle(child).fontSize),
      }));

      return [
        (button!.box.top - before!.box.bottom) / button!.fontSize,
        (after!.box.top - button!.box.bottom) / after!.fontSize,
      ];
    });

  expect(above).toBeCloseTo(2, 1);
  expect(below).toBeCloseTo(2, 1);

  const fixture = page.locator('[data-fixture]');
  const button = await page
    .locator('[data-case="prose-button"] .button')
    .evaluate((element) => element.outerHTML);

  await proseWith(page, 'block', `<h3>A heading</h3>${button}<h3>Next</h3>`);
  const [heading, , next] = await fixture.evaluate((element) =>
    [...element.children].map((child) => ({
      top: child.getBoundingClientRect().top,
      bottom: child.getBoundingClientRect().bottom,
      fontSize: parseFloat(getComputedStyle(child).fontSize),
    })),
  );
  const action = await fixture.locator('.button').boundingBox();

  expect((action!.y - heading!.bottom) / heading!.fontSize).toBeCloseTo(
    0.75,
    1,
  );
  expect((next!.top - action!.y - action!.height) / next!.fontSize).toBeCloseTo(
    2,
    1,
  );

  for (const display of ['block', 'flex', 'grid']) {
    for (const [name, html] of Object.entries({
      section: BLOCKS.section,
      markdown:
        '<div class="cardan-prose-flow"><div class="cardan-prose-flow"><p>Its text.</p></div></div>',
    })) {
      await proseWith(page, display, `${button}${html}`);
      const below = await fixture.evaluate((element) => {
        const first = element.querySelector<HTMLElement>('h3, p')!;

        return (
          (first.getBoundingClientRect().top -
            element.firstElementChild!.getBoundingClientRect().bottom) /
          parseFloat(getComputedStyle(first).fontSize)
        );
      });

      expect(below, `${name}, display: ${display}`).toBeCloseTo(2, 1);
    }
  }

  for (const display of ['block', 'flex', 'grid']) {
    await proseWith(page, display, `${button}<p>Between.</p>${button}`);
    expect(await outerSpace(fixture), display).toEqual({ top: 0, bottom: 0 });
  }
});

test('a link button keeps the paragraph gap', async ({ page }) => {
  const link = await page
    .locator('[data-case="prose-button"] .button')
    .evaluate((element) =>
      element.outerHTML.replace(
        'button-variant--outline',
        'button-variant--link',
      ),
    );

  await proseWith(page, 'flex', `<p>Text.</p>${link}`);
  const gap = await page.locator('[data-fixture]').evaluate((element) => {
    const [text, button] = [...element.children] as HTMLElement[];

    return (
      (button!.getBoundingClientRect().top -
        text!.getBoundingClientRect().bottom) /
      parseFloat(getComputedStyle(button!).fontSize)
    );
  });

  expect(gap).toBeCloseTo(1.25, 1);
});

test('a MarkdownPreview after a heading is that heading’s text', async ({
  page,
}) => {
  const [text] = await gaps(page.locator('[data-case="prose-mixed"]'));
  const headingSize = await page
    .locator('[data-case="prose-mixed"] h3')
    .evaluate((heading) => parseFloat(getComputedStyle(heading).fontSize));

  expect(text!.gap).toBeCloseTo(headingSize * 0.75, 1);
});

test('a MarkdownPreview without a font size takes the size of the Prose around it', async ({
  page,
}) => {
  const mixed = page.locator('[data-case="prose-mixed"]');
  const fontSize = (element: Element) => getComputedStyle(element).fontSize;

  expect(
    await mixed.locator('.cardan-markdown-preview p').evaluate(fontSize),
  ).toBe(await mixed.locator('> p').evaluate(fontSize));
  expect(await mixed.locator('> p').evaluate(fontSize)).not.toBe(
    await page.locator('body').evaluate(fontSize),
  );
});

test('a `trusted-html` string is in the page the server sends, and follows the rhythm', async ({
  page,
  request,
}) => {
  const served = await (await request.get('/prose')).text();
  expect(served).toContain('<h3>Opening hours</h3>');

  const [text, next] = await gaps(page.locator('[data-case="prose-html"]'));
  expect(text!.tag).toBe('p');
  expect(next!.gap).toBeCloseTo(next!.fontSize * 1.25, 1);
});

test('a heading that opens the first chunk of a nested flow gets the space before a section', async ({
  page,
}) => {
  // A MarkdownPreview with a video, whose text starts with a heading
  await proseWith(
    page,
    'block',
    '<p>Before.</p><div class="cardan-prose-flow"><div class="cardan-prose-flow"><h3>Heading</h3><p>Text.</p></div></div>',
  );
  const [heading] = await gaps(page.locator('[data-fixture]'));

  expect(heading!.tag).toBe('h3');
  expect(heading!.gap).toBeCloseTo(heading!.fontSize * 2, 1);
});

test('a video between two Markdown chunks is a block of the flow', async ({
  page,
}) => {
  await gotoHydrated(page, '/markdown');
  const preview = page.locator('[data-case="video"]');
  const flow = await gaps(preview);
  const video = flow.findIndex(({ tag }) => tag === 'figure');

  expect(video).toBeGreaterThan(-1);
  for (const { gap, fontSize } of flow.slice(video, video + 2)) {
    expect(gap).toBeCloseTo(fontSize * 1.25, 1);
  }
  expect(await outerSpace(preview)).toEqual({ top: 0, bottom: 0 });
});

test('a word of code in a table cell stays on one line, in Prose and Markdown', async ({
  page,
}) => {
  const text = 'A long text that takes the width of the table. '.repeat(4);
  const table = `<table><tbody><tr><td><code>description</code></td><td>${text}</td></tr></tbody></table>`;

  const lines = (root: Locator) =>
    root.locator('td code').evaluate((code) => code.getClientRects().length);
  const fixture = page.locator('[data-fixture]');

  await page.setViewportSize({ width: 320, height: 800 });
  await proseWith(page, 'block', table);
  expect(await lines(fixture)).toBe(1);

  await gotoHydrated(page, '/markdown');
  const preview = page
    .locator('.cardan-markdown-preview', { has: page.locator('td code') })
    .first();
  await preview.evaluate((element, html) => {
    element.querySelector('table')!.outerHTML = html;
  }, table);
  expect(await lines(preview)).toBe(1);
});
