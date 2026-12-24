import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { focusStop, focusWalk, gotoHydrated, tabKey } from './helpers';

/**
 * MarkdownEditor on /markdown-editor: what only a browser shows. Tab and
 * Shift+Tab leave the text, the toolbar is the APG toolbar, and a key the
 * page binds and cancels types nothing.
 */
const ROUTE = '/markdown-editor';
const field = (page: Page) =>
  page.locator('section[aria-labelledby="markdown-editor-field"]');
const editor = (page: Page) =>
  field(page).getByRole('textbox', { name: 'Markdown Editor' });
const toolbar = (page: Page) =>
  field(page).getByRole('toolbar', { name: 'Formatting of Markdown Editor' });
/** The empty editor, and the markdown it emits */
const section = (page: Page) =>
  page.locator('section[aria-labelledby="markdown-editor-empty"]');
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
  await gotoHydrated(page, ROUTE);
  const before = field(page).getByRole('link', { name: 'the Markdown page' });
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
  await gotoHydrated(page, ROUTE);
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
  await gotoHydrated(page, ROUTE);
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
  await gotoHydrated(page, ROUTE);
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

test('MarkdownEditor: a link around code shows as active with the caret in the code, and is removed whole', async ({
  page,
}) => {
  await gotoHydrated(page, ROUTE);
  await note(page).click();
  await page.keyboard.type('the `alt`');
  await page.keyboard.press(`${await mod(page)}+a`);
  await page.keyboard.press(`${await mod(page)}+k`);
  const dialog = page.getByRole('dialog', { name: 'Link' });
  await expect(dialog.getByRole('textbox', { name: 'Address' })).toBeFocused();
  await page.keyboard.type('example.com');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect
    .poll(() => source(page))
    .toBe('[the `alt`](https://example.com)');
  await expect(
    note(page).getByRole('link', { name: 'the alt' }).getByRole('code'),
  ).toHaveText('alt');

  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowLeft');
  const link = noteToolbar(page).getByRole('button', { name: 'Link' });
  await expect(link).toHaveAttribute('aria-pressed', 'true');
  await expect(link).not.toHaveAttribute('aria-disabled', 'true');
  await link.click();
  await dialog.getByRole('button', { name: 'Remove link' }).click();
  await expect.poll(() => source(page)).toBe('the `alt`');
});

test('MarkdownEditor: Ctrl/Cmd+K with the caret in code opens no dialog and announces nothing', async ({
  page,
}) => {
  await gotoHydrated(page, ROUTE);
  await note(page).click();
  await page.keyboard.type('`alt`');
  await page.keyboard.press('ArrowLeft');
  await expect(
    noteToolbar(page).getByRole('button', { name: 'Link' }),
  ).toHaveAttribute('aria-disabled', 'true');

  await page.keyboard.press(`${await mod(page)}+k`);
  await page.keyboard.type('x');
  await expect.poll(() => source(page)).toBe('`alxt`');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(section(page).getByRole('status')).toHaveText('');
});

test('MarkdownEditor: Shift+Enter breaks a line in a paragraph, and does nothing in a heading or a table cell', async ({
  page,
}) => {
  await gotoHydrated(page, ROUTE);
  const clear = async () => {
    await page.keyboard.press(`${await mod(page)}+a`);
    await page.keyboard.press('Backspace');
  };

  await note(page).click();
  await page.keyboard.type('Steps:');
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('1) one');
  await expect.poll(() => source(page)).toBe('Steps:\\\n1\\) one');

  await clear();
  await page.keyboard.type('## A');
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('B');
  await expect.poll(() => source(page)).toBe('## AB');
  await expect(note(page).getByRole('heading')).toHaveText('AB');

  await clear();
  await note(page).evaluate((element) => {
    const data = new DataTransfer();
    data.setData('text/plain', '| A |\n| --- |\n| B |');
    element.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: data, bubbles: true }),
    );
  });
  const cell = note(page).getByRole('cell', { name: 'B' });
  await cell.click();
  await page.keyboard.press('End');
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('C');
  await expect(cell.locator('br:not(.ProseMirror-trailingBreak)')).toHaveCount(
    0,
  );
  await expect.poll(() => source(page)).toBe('| A |\n| --- |\n| BC |\n');
});

test('MarkdownEditor: a web address typed as code or as a key is no link', async ({
  page,
}) => {
  await gotoHydrated(page, ROUTE);
  await note(page).click();
  await page.keyboard.type('`https://example.com` and [[www.example.com]] end');

  await expect
    .poll(() => source(page))
    .toBe('`https://example.com` and [[www.example.com]] end');
  await expect(note(page).getByRole('link')).toHaveCount(0);
});

test('MarkdownEditor: a word is typed, selected and deleted as in a plain field', async ({
  page,
}) => {
  await gotoHydrated(page, ROUTE);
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
  await gotoHydrated(page, ROUTE);
  const undo = noteToolbar(page).getByRole('button', { name: 'Undo' });
  const ran = page.getByText(/The page's shortcut ran/);
  const bind = page.getByRole('switch', { name: /Bind Option/ });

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
  await gotoHydrated(page, ROUTE);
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
  await gotoHydrated(page, ROUTE);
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
  await gotoHydrated(page, ROUTE);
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
  await gotoHydrated(page, ROUTE);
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
  await gotoHydrated(page, ROUTE);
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
  await gotoHydrated(page, ROUTE);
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

test('MarkdownEditor: the link dialog refuses an address that is no link, and links an e-mail address and a host with a port', async ({
  page,
}) => {
  await gotoHydrated(page, ROUTE);
  await note(page).click();
  await page.keyboard.type('word');
  await page.keyboard.press(`${await mod(page)}+a`);
  const dialog = page.getByRole('dialog', { name: 'Link' });
  const address = dialog.getByRole('textbox', { name: 'Address' });
  const added = section(page)
    .getByRole('status')
    .filter({ hasText: 'Link added' });

  for (const [typed, written] of [
    ['info@example.com', '[word](mailto:info@example.com)'],
    ['localhost:3000', '[word](https://localhost:3000)'],
    ['example.com:8080/x', '[word](https://example.com:8080/x)'],
  ] as const) {
    await page.keyboard.press(`${await mod(page)}+k`);
    await expect(address).toBeFocused();
    await address.fill(typed);
    await page.keyboard.press('Enter');
    await expect(dialog).toBeHidden();
    await expect(note(page)).toBeFocused();
    await expect.poll(() => source(page), typed).toBe(written);
  }
  await expect(added).toHaveCount(1);

  await page.keyboard.press(`${await mod(page)}+k`);
  await address.fill('javascript:alert(1)');
  await dialog.getByRole('button', { name: 'Apply' }).click();

  await expect(dialog).toBeVisible();
  await expect(address).toBeFocused();
  await expect(address).toHaveAttribute('aria-invalid', 'true');
  await expect(address).toHaveAccessibleDescription(/cannot be a link/);
  expect(await source(page)).toBe('[word](https://example.com:8080/x)');

  // The status says it once, and leaves the page again
  await expect(added).toHaveCount(0, { timeout: 5000 });
});

test('MarkdownEditor: a web address typed in the text shows as a link, and the markdown keeps it as typed', async ({
  page,
}) => {
  await gotoHydrated(page, ROUTE);
  await note(page).click();
  await page.keyboard.type(
    'See https://example.com/a_b now, or info@example.com.',
  );

  await expect(
    note(page).getByRole('link', { name: 'https://example.com/a_b' }),
  ).toBeVisible();
  await expect(
    note(page).getByRole('link', { name: 'info@example.com' }),
  ).toBeVisible();
  await expect
    .poll(() => source(page))
    .toBe('See https://example.com/a_b now, or info@example.com.');
});

test('MarkdownEditor: the caret stays clear of the sticky toolbar while it moves up through a long text', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 600 });
  await gotoHydrated(page, ROUTE);
  await editor(page).locator('pre').last().click();

  const measure = () =>
    page.evaluate(() => {
      const range = getSelection()!.getRangeAt(0);
      const caret =
        [...range.getClientRects()].at(-1) ?? range.getBoundingClientRect();
      const bar = document
        .querySelector(
          '[aria-labelledby="markdown-editor-field"] .markdown-editor-toolbar',
        )!
        .getBoundingClientRect();
      return { top: caret.top, height: caret.height, below: bar.bottom };
    });

  let stuck = 0;
  for (let step = 0; step < 50; step++) {
    await page.keyboard.press('ArrowUp');
    const { top, height, below } = await measure();
    if (!height) continue;
    // The toolbar sticks under the header: its top is not the editor's
    if (below < 200) stuck++;
    expect(top, `step ${step}`).toBeGreaterThanOrEqual(below);
  }
  expect(stuck).toBeGreaterThan(0);
});

const states = (page: Page) =>
  page.locator('section[aria-labelledby="markdown-editor-states"]');

test('MarkdownEditor: a click on the label puts the caret in the text', async ({
  page,
}) => {
  await gotoHydrated(page, ROUTE);
  await states(page).getByText('Description', { exact: true }).click();

  await expect(
    states(page).getByRole('textbox', { name: 'Description' }),
  ).toBeFocused();
});

test('MarkdownEditor: with autofocus, the caret is in the text once the editor is on the page', async ({
  page,
}) => {
  await gotoHydrated(page, ROUTE);
  const text = states(page).getByRole('textbox', { name: 'Description' });
  await expect(text).toBeVisible();

  await states(page)
    .getByRole('switch', { name: 'autofocus (remounts)' })
    .click();

  await expect(text).toBeFocused();
});

test('MarkdownEditor: disabled, it has no tab stop; read-only, only its text has one', async ({
  page,
}) => {
  await gotoHydrated(page, ROUTE);
  const last = states(page).getByRole('switch', {
    name: 'autofocus (remounts)',
  });
  const help = states(page).getByRole('button', {
    name: 'About the description',
  });
  const text = states(page).getByRole('textbox', { name: 'Description' });

  await states(page).getByRole('switch', { name: 'disabled' }).click();
  await last.focus();
  await page.keyboard.press(tabKey(page));
  await expect(help).toBeFocused();

  await states(page).getByRole('switch', { name: 'disabled' }).click();
  await states(page).getByRole('switch', { name: 'readonly' }).click();
  await last.focus();
  await page.keyboard.press(tabKey(page));
  await expect(text).toBeFocused();
  await expect(text).toHaveAttribute('aria-readonly', 'true');
  const before = await text.textContent();
  await page.keyboard.type('typed');
  expect(await text.textContent()).toBe(before);
  await page.keyboard.press(tabKey(page));
  await expect(help).toBeFocused();
});

test('MarkdownEditor: an empty text shows its placeholder, until something is typed', async ({
  page,
}) => {
  await gotoHydrated(page, ROUTE);
  const placeholder = () =>
    note(page).evaluate(
      (element) => getComputedStyle(element, '::before').content,
    );

  await expect.poll(placeholder).toBe('"Write a note"');
  await note(page).click();
  await page.keyboard.type('A');
  await expect.poll(placeholder).toBe('none');
});

test('MarkdownEditor: the caret walks into a callout and out of it, and an edit keeps its notation', async ({
  page,
}) => {
  await gotoHydrated(page, ROUTE);
  const text = page.getByRole('textbox', { name: 'Text with a callout' });
  const markdown = page.locator('[data-case="callout-source"]');

  await text.getByText('Before the callout.').click();
  await page.keyboard.press('End');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.type('A');
  await expect(markdown).toHaveText(
    'Before the callout.\n\n:::callout{color="orange"}\nANot every plan has this.\n:::\n\nAfter the callout.',
  );

  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.type('B');
  await expect(markdown).toContainText('Before the callout.B\n');

  await text.getByText('Not every plan').click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Second');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Out');
  await expect(markdown).toContainText(
    'has this.\n\nSecond\n:::\n\nOut\n\nAfter',
  );
});
