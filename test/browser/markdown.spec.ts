import type { Page } from '@playwright/test';
import { expect, test } from './test';
import {
  focusStop,
  focusWalk,
  gotoHydrated,
  sideScroll,
  tabKey,
} from './helpers';

/**
 * MarkdownPreview's `framed-images` on /markdown: an image takes its space
 * before it loads, which only a browser's layout shows.
 */
const IMAGE = '/favicon.svg?framed';

const svg = (width: number, height: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%"/></svg>`;

for (const [width, height] of [
  [1280, 800],
  [320, 568],
] as const) {
  test(`framed images: nothing moves when an image loads, at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    let load = () => {};
    const asked = new Promise<void>((resolve) => {
      load = resolve;
    });
    await page.route(
      (url) => url.href.endsWith(IMAGE),
      async (route) => {
        await asked;
        await route.fulfill({
          contentType: 'image/svg+xml',
          body: svg(2400, 3000),
        });
      },
    );

    await gotoHydrated(page, '/markdown');
    const text = page.locator('[data-case="framed-images"]');
    const image = text.getByRole('img');
    // A new element: one that has loaded shows its old image until then
    await image.evaluate((img: HTMLImageElement, src) => {
      const fresh = document.createElement('img');
      fresh.alt = img.alt;
      fresh.src = src;
      img.replaceWith(fresh);
    }, IMAGE);

    const size = () =>
      text.evaluate((element) => element.getBoundingClientRect().height);
    const before = await size();

    load();
    await expect
      .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBe(2400);

    expect(await size()).toBe(before);
    expect((await image.boundingBox())!.height).toBeLessThanOrEqual(height / 2);
    expect(await sideScroll(page)).toBe(0);
  });
}

/**
 * MarkdownEditor on /markdown: what only a browser shows. Tab and Shift+Tab
 * leave the text, the toolbar is the APG toolbar, and a key the page binds
 * and cancels types nothing.
 */
const section = (page: Page) =>
  page.locator('section[aria-labelledby="markdown-editor"]');
const editor = (page: Page) =>
  section(page).getByRole('textbox', { name: 'Markdown Editor' });
const toolbar = (page: Page) =>
  section(page).getByRole('toolbar', { name: 'Formatting of Markdown Editor' });
/** The empty editor, and the markdown it emits */
const note = (page: Page) =>
  section(page).getByRole('textbox', { name: 'Note', exact: true });
const noteToolbar = (page: Page) =>
  section(page).getByRole('toolbar', { name: 'Formatting of Note' });
const source = (page: Page) =>
  page.locator('[data-case="note-source"]').textContent();
const mod = (page: Page) =>
  page.evaluate(() => (/Mac/.test(navigator.platform) ? 'Meta' : 'Control'));

test('MarkdownEditor: Tab and Shift+Tab leave the text, and the toolbar is one stop walked with the arrow keys', async ({
  page,
}) => {
  await gotoHydrated(page, '/markdown');
  const before = section(page).getByRole('switch', {
    name: 'autofocus (remounts)',
  });
  await expect(editor(page)).toBeVisible();
  const text = await editor(page).textContent();
  const buttons = toolbar(page).getByRole('button');

  await before.focus();
  await page.keyboard.press(tabKey(page));
  await expect(buttons.first()).toBeFocused();
  await page.keyboard.press(tabKey(page));
  await expect(editor(page)).toBeFocused();
  await page.keyboard.press(tabKey(page));
  await expect(editor(page)).not.toBeFocused();
  expect(
    await toolbar(page).evaluate((element) =>
      element.contains(document.activeElement),
    ),
  ).toBe(false);

  await page.keyboard.press(tabKey(page, { reverse: true }));
  await expect(editor(page)).toBeFocused();
  await page.keyboard.press(tabKey(page, { reverse: true }));
  await expect(buttons.first()).toBeFocused();

  await page.keyboard.press('ArrowRight');
  await expect(buttons.nth(1)).toBeFocused();
  await page.keyboard.press('End');
  await expect(buttons.last()).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(buttons.first()).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(buttons.last()).toBeFocused();
  await page.keyboard.press('Home');
  await expect(buttons.first()).toBeFocused();

  // The stop is the button the user left, and the text is as it was
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press(tabKey(page));
  await page.keyboard.press(tabKey(page, { reverse: true }));
  await expect(buttons.nth(1)).toBeFocused();
  expect(await editor(page).textContent()).toBe(text);
});

test('MarkdownEditor: Tab leaves a list item, and Ctrl/Cmd+] and [ indent it', async ({
  page,
}) => {
  await gotoHydrated(page, '/markdown');
  await note(page).click();
  await page.keyboard.type('- one');
  await page.keyboard.press('Enter');
  await page.keyboard.type('two');
  await expect.poll(() => source(page)).toBe('- one\n- two');

  await page.keyboard.press(tabKey(page));
  await expect(note(page)).not.toBeFocused();
  expect(await source(page)).toBe('- one\n- two');

  await page.keyboard.press(tabKey(page, { reverse: true }));
  await expect(note(page)).toBeFocused();
  await page.keyboard.press(`${await mod(page)}+]`);
  await expect.poll(() => source(page)).toBe('- one\n  - two');

  await page.keyboard.press(`${await mod(page)}+[`);
  await expect.poll(() => source(page)).toBe('- one\n- two');
});

test('MarkdownEditor: every format is applied and removed from the toolbar with the keyboard alone', async ({
  page,
}) => {
  await gotoHydrated(page, '/markdown');
  await note(page).click();
  await page.keyboard.type('word');
  const formats: [name: string, markdown: string][] = [
    ['Bold', '**word**'],
    ['Italic', '*word*'],
    ['Inline code', '`word`'],
    ['Heading 2', '## word'],
    ['Heading 3', '### word'],
    ['Heading 4', '#### word'],
    ['Bulleted list', '- word'],
    ['Numbered list', '1. word'],
    ['Quote', '> word'],
    ['Code block', '```\nword\n```'],
  ];

  for (const [name, markdown] of formats) {
    await note(page).focus();
    await page.keyboard.press(`${await mod(page)}+a`);
    const button = noteToolbar(page).getByRole('button', { name, exact: true });
    await button.focus();
    await expect(button).toHaveAttribute('aria-pressed', 'false');

    await page.keyboard.press('Enter');
    await expect(button, name).toHaveAttribute('aria-pressed', 'true');
    await expect(button).toBeFocused();
    await expect.poll(() => source(page), name).toBe(markdown);

    await page.keyboard.press('Space');
    await expect(button, name).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(() => source(page), name).toBe('word');
  }
});

test('MarkdownEditor: a link is added, edited and removed from the keyboard', async ({
  page,
}) => {
  await gotoHydrated(page, '/markdown');
  await note(page).click();
  await page.keyboard.type('word');
  await page.keyboard.press(`${await mod(page)}+a`);
  const dialog = page.getByRole('dialog', { name: 'Link' });
  const address = dialog.getByRole('textbox', { name: 'Address' });

  await page.keyboard.press(`${await mod(page)}+k`);
  await expect(address).toBeFocused();
  await page.keyboard.type('example.com/page');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(note(page)).toBeFocused();
  await expect
    .poll(() => source(page))
    .toBe('[word](https://example.com/page)');

  await page.keyboard.press(`${await mod(page)}+k`);
  await expect(address).toHaveValue('https://example.com/page');
  await address.fill('/contact');
  await page.keyboard.press('Enter');
  await expect.poll(() => source(page)).toBe('[word](/contact)');

  await page.keyboard.press(`${await mod(page)}+k`);
  await dialog.getByRole('button', { name: 'Remove link' }).click();
  await expect(note(page)).toBeFocused();
  await expect.poll(() => source(page)).toBe('word');
  await expect(
    section(page).getByRole('status').filter({ hasText: 'Link removed' }),
  ).toHaveCount(1);
});

test('MarkdownEditor: a word is typed, selected and deleted as in a plain field', async ({
  page,
}) => {
  await gotoHydrated(page, '/markdown');
  await note(page).click();
  await page.keyboard.type('hello brave world');
  const word = (await mod(page)) === 'Meta' ? 'Alt' : 'Control';

  // Select "brave" from the keyboard and type over it: the caret stays there
  await page.keyboard.press(`${word}+ArrowLeft`);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press(`${word}+Shift+ArrowLeft`);
  await page.keyboard.type('new');
  await expect.poll(() => source(page)).toBe('hello new world');
  await page.keyboard.type('er');
  await expect.poll(() => source(page)).toBe('hello newer world');

  // Delete the last word: the space before it stays, and so does the caret
  await page.keyboard.press(`${await mod(page)}+a`);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press(`${word}+Backspace`);
  await expect.poll(() => source(page)).toBe('hello newer ');
  await page.keyboard.type('x');
  await expect.poll(() => source(page)).toBe('hello newer x');
});

/** A key with Option held, as macOS sends it: the character it types goes with it */
async function optionKey(page: Page, code: string, key: string, text = key) {
  const client = await page.context().newCDPSession(page);
  const event = {
    modifiers: 1,
    code,
    key,
    windowsVirtualKeyCode: code.charCodeAt(3),
  };
  await client.send('Input.dispatchKeyEvent', {
    type: 'keyDown',
    ...event,
    text,
  });
  await client.send('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
  await client.detach();
}

test('MarkdownEditor: a key the page binds and cancels runs the shortcut and types nothing; unbound, it types its character', async ({
  page,
}) => {
  await gotoHydrated(page, '/markdown');
  const undo = noteToolbar(page).getByRole('button', { name: 'Undo' });
  const ran = section(page).getByText(/The page's shortcut ran/);
  const bind = section(page).getByRole('switch', { name: /Bind Option/ });

  await bind.click();
  await note(page).click();
  await optionKey(page, 'KeyS', 'ß');
  // A dead key: Option+N starts an accent
  await optionKey(page, 'KeyN', 'Dead', '');

  await expect(ran).toHaveText("The page's shortcut ran 2 times.");
  expect(await source(page)).toBe('');
  await expect(undo).toHaveAttribute('aria-disabled', 'true');

  // Without the binding the same key types: the test measures the typing
  await bind.click();
  await note(page).click();
  await optionKey(page, 'KeyS', 'ß');
  await optionKey(page, 'KeyD', '∂');

  await expect.poll(() => source(page)).toBe('ß∂');
  await expect(ran).toHaveText("The page's shortcut ran 2 times.");
});

test('MarkdownEditor: Option with an arrow up or down moves the caret, and joins no blocks', async ({
  page,
}) => {
  await gotoHydrated(page, '/markdown');
  await note(page).click();
  await page.keyboard.type('one');
  await page.keyboard.press('Enter');
  await page.keyboard.type('two');

  await page.keyboard.press('Alt+ArrowUp');
  await page.keyboard.press('Alt+ArrowDown');
  await page.keyboard.press('Alt+ArrowUp');

  expect(await source(page)).toBe('one\n\ntwo');
});

test("MarkdownEditor: a code block's language is typed after the fence or picked in its select, which Tab reaches, and colours the code", async ({
  page,
}) => {
  await gotoHydrated(page, '/markdown');
  await note(page).click();
  await page.keyboard.type('```css');
  await page.keyboard.press('Enter');
  await page.keyboard.type('a { color: red; }');

  const language = note(page).getByRole('combobox', { name: 'Language' });
  await expect(language).toHaveValue('css');
  await expect.poll(() => source(page)).toBe('```css\na { color: red; }\n```');
  const code = note(page).locator('pre code');
  await expect(code.locator('.hljs-selector-tag')).toHaveText('a');

  await note(page).focus();
  await page.keyboard.press(tabKey(page));
  await expect(language).toBeFocused();
  await page.keyboard.press(tabKey(page, { reverse: true }));
  await expect(note(page)).toBeFocused();
  await page.keyboard.press(tabKey(page));
  await expect(language).toBeFocused();

  await language.selectOption('JavaScript');
  await expect.poll(() => source(page)).toBe('```js\na { color: red; }\n```');
  await expect(code.locator('.hljs-selector-tag')).toHaveCount(0);
});

test('MarkdownEditor: a code block turned into a paragraph loses its colours', async ({
  page,
}) => {
  await gotoHydrated(page, '/markdown');
  await note(page).click();
  await page.keyboard.type('```js');
  await page.keyboard.press('Enter');
  await page.keyboard.type('const a = 1;');
  await expect(note(page).locator('pre .hljs-keyword')).toHaveText('const');

  await noteToolbar(page)
    .getByRole('button', { name: 'Code block', exact: true })
    .click();

  await expect.poll(() => source(page)).toBe('const a = 1;');
  await expect(note(page).locator('p').first()).toHaveText('const a = 1;');
  await expect(note(page).locator('[class*="hljs-"]')).toHaveCount(0);
});

test('MarkdownEditor: pasted markdown is read as markdown, and an image from another host asks for nothing', async ({
  page,
}) => {
  await gotoHydrated(page, '/markdown');
  await note(page).click();

  await note(page).evaluate((element) => {
    const data = new DataTransfer();
    data.setData(
      'text/plain',
      '## Pasted\n\n![A pixel](https://example.com/pixel.png) and https://youtube.com/watch?v=PGvgdZuQu6w',
    );
    element.dispatchEvent(
      new ClipboardEvent('paste', {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      }),
    );
  });

  await expect(
    note(page).getByRole('heading', { name: 'Pasted', level: 2 }),
  ).toBeVisible();
  await expect(note(page).getByText('A pixel')).toBeVisible();
  await expect(note(page).locator('img[src*="example.com"]')).toHaveCount(0);
  // `otherOrigins` fails this test on a request to example.com or YouTube
});

test('MarkdownEditor: in a Dialog, Tab walks round to the first stop both ways', async ({
  page,
}) => {
  await gotoHydrated(page, '/markdown');
  await page.getByRole('button', { name: 'Open editor in a dialog' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit a note' });
  const textbox = dialog.getByRole('textbox', { name: 'Note' });
  await expect(textbox).toBeVisible();
  await expect
    .poll(async () => (await focusStop(page, dialog)).inside)
    .toBe(true);
  const first = await focusStop(page, dialog);
  const text = await textbox.textContent();

  for (const reverse of [false, true]) {
    const stops = await focusWalk(page, 40, {
      reverse,
      within: dialog,
      until: first.key,
    });
    expect(stops.at(-1)!.key).toBe(first.key);
    expect(stops.filter((stop) => !stop.inside)).toEqual([]);
    expect(stops.some((stop) => /textbox.*Note/.test(stop.label))).toBe(true);
    // The toolbar is one stop, whichever way round
    expect(
      stops.filter((stop) => /^button.*(Bold|Redo)/.test(stop.label)),
    ).toHaveLength(1);
  }

  expect(await textbox.textContent()).toBe(text);
});

test('MarkdownEditor: the space kept for it while its code loads is that of an empty editor', async ({
  page,
}) => {
  await gotoHydrated(page, '/markdown');
  await page.getByRole('button', { name: 'Open editor in a dialog' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit a note' });
  await expect(dialog.getByRole('textbox', { name: 'Note' })).toBeVisible();

  const frame = await dialog
    .locator('.markdown-editor-frame')
    .evaluate((element) => ({
      kept: parseFloat(getComputedStyle(element).minBlockSize),
      taken: element.getBoundingClientRect().height,
    }));

  expect(frame.taken).toBe(frame.kept);
});
