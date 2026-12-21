import { describe, it, expect, vi } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { MarkdownEditor } from '#components';
import { accessibleName, description, expectFocused, roleOf } from '../a11y';
import { addToPage } from '../dom';
import { mountInForm } from '../form';

/**
 * The field around the rich text: the textbox is the editor's content
 * element, which the component names, describes and marks invalid, and a
 * hidden textarea that carries `required` to the form. What the editor reads
 * and writes is in MarkdownEditor.markdown.test.ts, the keyboard in
 * test/browser/markdown.spec.ts.
 */

/** The editor's code loads on demand, in a ClientOnly */
async function rendered() {
  await vi.waitFor(() =>
    expect(document.querySelector('[role="textbox"]')).not.toBeNull(),
  );
  await nextTick();
}

/** The editor's content element, the textbox a screen reader meets */
function textbox(index = 0) {
  const found =
    document.querySelectorAll<HTMLElement>('[role="textbox"]')[index];
  if (!found) throw new Error('No textbox');
  return found;
}

/**
 * Types as the browser does into a contenteditable: the text changes in the
 * DOM, and the editor reads it from there and updates the model
 */
async function type(
  wrapper: { emitted: (name: string) => unknown[][] | undefined },
  text: string,
) {
  textbox().querySelector('p')!.textContent = text;
  await vi.waitFor(() =>
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([text]),
  );
  await nextTick();
}

describe('MarkdownEditor', () => {
  it('names its textbox by the label and describes it by the instruction', async () => {
    await mountSuspended(MarkdownEditor, {
      props: { label: 'Answer', instruction: 'Markdown works', modelValue: '' },
      attachTo: document.body,
    });
    await rendered();

    expect(roleOf(textbox())).toBe('textbox');
    expect(accessibleName(textbox())).toBe('Answer');
    expect(description(textbox())).toBe('Markdown works');
    expect(textbox().hasAttribute('aria-required')).toBe(false);
    expect(textbox().hasAttribute('aria-invalid')).toBe(false);
  });

  it('is required with aria-required, through a textarea that is no field of its own', async () => {
    const wrapper = await mountSuspended(MarkdownEditor, {
      props: { label: 'Answer', required: true, modelValue: '' },
      attachTo: document.body,
    });
    await rendered();

    expect(textbox().getAttribute('aria-required')).toBe('true');

    const carrier = wrapper.get('textarea');
    expect((carrier.element as HTMLTextAreaElement).required).toBe(true);
    expect(carrier.attributes('aria-hidden')).toBe('true');
    expect(carrier.attributes('tabindex')).toBe('-1');
  });

  it('shows its error after a failed submit of its form, on the textbox only, and moves focus into the editor', async () => {
    const wrapper = await mountInForm(() => [
      h(MarkdownEditor, {
        label: 'Answer',
        required: true,
        instruction: 'Markdown works',
        modelValue: '',
      }),
    ]);
    await rendered();
    expect(description(textbox())).toBe('Markdown works');

    await wrapper.get('form').trigger('submit');
    await rendered();

    expect(textbox().getAttribute('aria-invalid')).toBe('true');
    expect(description(textbox())).toBe('Markdown works Answer is missing');
    expect(Array.from(document.querySelectorAll('[aria-invalid]'))).toEqual([
      textbox(),
    ]);
    // The form focuses the hidden textarea, which passes focus on
    expectFocused(textbox());
  });

  it('shows a custom error, also from the start, and is described by it until the text changes', async () => {
    const wrapper = await mountSuspended(MarkdownEditor, {
      props: {
        label: 'Answer',
        modelValue: 'Buy now',
        customError: 'Looks like spam',
        'onUpdate:modelValue': (value?: string) => {
          void wrapper.setProps({ modelValue: value });
        },
      },
      attachTo: document.body,
    });
    await rendered();

    expect(accessibleName(textbox())).toBe('Answer');
    expect(description(textbox())).toBe('Looks like spam');
    expect(textbox().getAttribute('aria-invalid')).toBe('true');

    await type(wrapper, 'A question about the course');

    expect(description(textbox())).toBe('');
    expect(textbox().hasAttribute('aria-invalid')).toBe(false);

    await wrapper.setProps({ customError: 'Still spam' });
    expect(description(textbox())).toBe('Still spam');
    expect(textbox().getAttribute('aria-invalid')).toBe('true');
  });

  it('keeps the text as typed when the editor is left, a trailing space too', async () => {
    const wrapper = await mountSuspended(MarkdownEditor, {
      props: {
        label: 'Answer',
        modelValue: '',
        'onUpdate:modelValue': (value?: string) => {
          void wrapper.setProps({ modelValue: value });
        },
      },
      attachTo: document.body,
    });
    await rendered();

    // "hello world" with the last word backspaced away, then another window
    await type(wrapper, 'hello ');
    textbox().dispatchEvent(new FocusEvent('blur'));
    await rendered();

    expect(wrapper.emitted('blur')).toHaveLength(1);
    expect(wrapper.props('modelValue')).toBe('hello ');
    expect(textbox().textContent).toBe('hello ');
  });

  it('counts a text of only spaces as missing when required', async () => {
    const wrapper = await mountInForm(() => [
      h(MarkdownEditor, { label: 'Answer', required: true, modelValue: '   ' }),
    ]);
    await rendered();

    await wrapper.get('form').trigger('submit');
    await rendered();

    expect(textbox().getAttribute('aria-invalid')).toBe('true');
    expect(description(textbox())).toBe('Answer is missing');
  });

  it('shows a long URL in full, not shortened', async () => {
    const url = 'https://www.example.com/some/long/path/page.html';
    await mountSuspended(MarkdownEditor, {
      props: { label: 'Answer', modelValue: `See ${url} for more` },
      attachTo: document.body,
    });
    await rendered();

    expect(textbox().textContent).toBe(`See ${url} for more`);
  });

  it('keeps its label and texts to itself next to another editor', async () => {
    await mountSuspended(
      defineComponent({
        setup: () => () => [
          h(MarkdownEditor, {
            label: 'Question',
            instruction: 'One at a time',
            modelValue: '',
          }),
          h(MarkdownEditor, {
            label: 'Answer',
            instruction: 'Markdown works',
            modelValue: '',
          }),
        ],
      }),
      { attachTo: document.body },
    );
    await rendered();

    await vi.waitFor(() =>
      expect(document.querySelectorAll('[role="textbox"]')).toHaveLength(2),
    );
    const textboxes = Array.from(document.querySelectorAll('[role="textbox"]'));
    expect(textboxes.map((element) => accessibleName(element))).toEqual([
      'Question',
      'Answer',
    ]);
    expect(textboxes.map((element) => description(element))).toEqual([
      'One at a time',
      'Markdown works',
    ]);
  });

  it('shows raw HTML as text, and an image from another host as its alt text', async () => {
    await mountSuspended(MarkdownEditor, {
      props: {
        label: 'Answer',
        modelValue: [
          'A <b onclick="alert(1)">bold</b> word <img src="x" onerror="alert(1)">',
          '',
          '![Pixel](https://evil.example/track.png)',
          '',
          `![Own](${window.location.origin}/media/own.png)`,
        ].join('\n'),
      },
      attachTo: document.body,
    });
    await rendered();

    expect(textbox().querySelector('b, [onclick], [onerror]')).toBeNull();
    expect(textbox().textContent).toContain('<b onclick="alert(1)">bold</b>');
    expect(
      [...textbox().querySelectorAll('img[src]')].map((img) =>
        img.getAttribute('alt'),
      ),
    ).toEqual(['Own']);
    expect(textbox().textContent).toContain('Pixel');
  });

  it('shows a key, a quote with its source and an image as the text they are', async () => {
    await mountSuspended(MarkdownEditor, {
      props: {
        label: 'Answer',
        modelValue: [
          'Press [[Ctrl]]+[[A]].',
          '',
          `![A bar chart](${window.location.origin}/media/chart.png "Visitors per month")`,
          '',
          '> A quote',
          '>',
          '> -- A source',
        ].join('\n'),
      },
      attachTo: document.body,
    });
    await rendered();

    expect(
      [...textbox().querySelectorAll('kbd')].map((kbd) => kbd.textContent),
    ).toEqual(['Ctrl', 'A']);
    expect(textbox().querySelector('img[src]')?.getAttribute('alt')).toBe(
      'A bar chart',
    );
    expect(
      [...textbox().querySelectorAll('blockquote p')].map(
        (paragraph) => paragraph.textContent,
      ),
    ).toEqual(['A quote', '-- A source']);
  });

  it("names a code block's language in a select, which sets it in the fence and keeps one it does not list", async () => {
    const wrapper = await mountSuspended(MarkdownEditor, {
      props: {
        label: 'Answer',
        modelValue: '```css\na {}\n```\n\n```python\nprint(1)\n```',
      },
      attachTo: document.body,
    });
    await rendered();

    const selects = [...textbox().querySelectorAll('select')];
    expect(selects.map((select) => accessibleName(select))).toEqual([
      'Language',
      'Language',
    ]);
    expect(selects.map((select) => select.value)).toEqual(['css', 'python']);
    expect(new Set(selects.map((select) => select.id)).size).toBe(2);

    selects[0]!.value = 'js';
    selects[0]!.dispatchEvent(new Event('change'));
    await vi.waitFor(() =>
      expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([
        '```js\na {}\n```\n\n```python\nprint(1)\n```',
      ]),
    );

    selects[0]!.value = '';
    selects[0]!.dispatchEvent(new Event('change'));
    await vi.waitFor(() =>
      expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([
        '```\na {}\n```\n\n```python\nprint(1)\n```',
      ]),
    );
  });

  it("disables a code block's language select with the field, and enables it again", async () => {
    const wrapper = await mountSuspended(MarkdownEditor, {
      props: {
        label: 'Answer',
        disabled: true,
        modelValue: '```css\na {}\n```',
      },
      attachTo: document.body,
    });
    await rendered();
    const select = () => textbox().querySelector('select')!;
    expect(select().disabled).toBe(true);

    await wrapper.setProps({ disabled: false });
    await vi.waitFor(() => expect(select().disabled).toBe(false));

    await wrapper.setProps({ disabled: true });
    await vi.waitFor(() => expect(select().disabled).toBe(true));
  });

  it('emits nothing for a text nobody edited, on focus and blur either', async () => {
    const wrapper = await mountSuspended(MarkdownEditor, {
      props: {
        label: 'Answer',
        modelValue: '* one\n* two \n\n```\ncode\n```\n',
      },
      attachTo: document.body,
    });
    await rendered();

    textbox().dispatchEvent(new FocusEvent('focus'));
    textbox().dispatchEvent(new FocusEvent('blur'));
    await nextTick();

    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
  });

  it('has a toolbar named after the field, with one button in the Tab order', async () => {
    await mountSuspended(MarkdownEditor, {
      props: { label: 'Answer', modelValue: 'Text' },
      attachTo: document.body,
    });
    await rendered();

    const toolbar = document.querySelector('[role="toolbar"]')!;
    const buttons = [...toolbar.querySelectorAll('button')];

    expect(accessibleName(toolbar)).toBe('Formatting of Answer');
    expect(toolbar.getAttribute('aria-controls')).toBe(textbox().id);
    expect(buttons.filter((button) => button.tabIndex === 0)).toHaveLength(1);
    expect(accessibleName(buttons[0]!)).toBe('Bold');
    expect(buttons[0]!.getAttribute('aria-pressed')).toBe('false');
    expect(description(buttons[0]!)).toBe('');
    expect(buttons[0]!.getAttribute('aria-keyshortcuts')).toMatch(
      /^(Meta|Control)\+B$/,
    );
    // Nothing to undo yet: unavailable, and still in the toolbar's walk
    const undo = buttons.find((button) => accessibleName(button) === 'Undo')!;
    expect(undo.getAttribute('aria-disabled')).toBe('true');
    expect(undo.disabled).toBe(false);
  });
});

describe('MarkdownEditor: as a field', () => {
  it('has no label box without a label, and takes its name from aria-label on the component', async () => {
    const wrapper = await mountSuspended(MarkdownEditor, {
      props: { modelValue: '' },
      attrs: { 'aria-label': 'Answer', 'data-test': 'answer', class: 'wide' },
      attachTo: document.body,
    });
    await rendered();

    expect(wrapper.find('label').exists()).toBe(false);
    expect(accessibleName(textbox())).toBe('Answer');
    expect(textbox().dataset.test).toBe('answer');
    expect(textbox().classList.contains('wide')).toBe(false);
    expect(wrapper.classes()).toContain('wide');
  });

  it('takes its name from aria-labelledby on the component', async () => {
    addToPage('<h2 id="question">Your answer</h2>');
    await mountSuspended(MarkdownEditor, {
      props: { modelValue: '' },
      attrs: { 'aria-labelledby': 'question' },
      attachTo: document.body,
    });
    await rendered();

    expect(accessibleName(textbox())).toBe('Your answer');
  });

  it('shows its error above its instruction, as the other fields do', async () => {
    const wrapper = await mountSuspended(MarkdownEditor, {
      props: {
        label: 'Answer',
        instruction: 'Markdown works',
        required: true,
        showInvalid: true,
        modelValue: '',
      },
      attachTo: document.body,
    });
    await rendered();

    const error = wrapper.get(`[id^="error-"]`).element;
    const instruction = wrapper.get(`[id^="instruction-"]`).element;
    expect(
      error.compareDocumentPosition(instruction) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(description(textbox())).toBe('Markdown works Answer is missing');
    expect(textbox().getAttribute('aria-invalid')).toBe('true');
  });

  it("keeps a parent's aria-describedby before its own description", async () => {
    addToPage('<p id="hint">Weekdays only</p>');
    await mountSuspended(MarkdownEditor, {
      props: {
        label: 'Answer',
        instruction: 'Markdown works',
        ariaDescribedby: 'hint',
        modelValue: '',
      },
      attachTo: document.body,
    });
    await rendered();

    expect(description(textbox())).toBe('Weekdays only Markdown works');
  });

  it('puts its value in the form data with name', async () => {
    const wrapper = await mountInForm(() => [
      h(MarkdownEditor, {
        label: 'Answer',
        name: 'answer',
        modelValue: '* one\n* two',
      }),
    ]);
    await rendered();

    const data = new FormData(wrapper.get('form').element as HTMLFormElement);
    expect(data.get('answer')).toBe('* one\n* two');
  });

  it('has no tab stop while disabled: not the text, not the toolbar', async () => {
    await mountSuspended(MarkdownEditor, {
      props: { label: 'Answer', disabled: true, modelValue: 'Text' },
      attachTo: document.body,
    });
    await rendered();

    expect(textbox().getAttribute('contenteditable')).toBe('false');
    expect(textbox().hasAttribute('tabindex')).toBe(false);
    expect(textbox().getAttribute('aria-disabled')).toBe('true');
    const buttons = [...document.querySelectorAll('[role="toolbar"] button')];
    expect(buttons.length).toBeGreaterThan(0);
    expect(
      buttons.filter((button) => (button as HTMLElement).tabIndex !== -1),
    ).toEqual([]);
  });

  it('is read-only: a tab stop that is read, not changed, with no toolbar stop', async () => {
    const wrapper = await mountSuspended(MarkdownEditor, {
      props: {
        label: 'Answer',
        readonly: true,
        required: true,
        showInvalid: true,
        modelValue: '',
      },
      attachTo: document.body,
    });
    await rendered();

    expect(textbox().getAttribute('contenteditable')).toBe('false');
    expect(textbox().getAttribute('tabindex')).toBe('0');
    expect(textbox().getAttribute('aria-readonly')).toBe('true');
    // The browser does not check a read-only field: no error
    expect(textbox().hasAttribute('aria-invalid')).toBe(false);
    expect(
      [...document.querySelectorAll('[role="toolbar"] button')].filter(
        (button) => (button as HTMLElement).tabIndex !== -1,
      ),
    ).toEqual([]);
    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
  });

  it('shows a typed web address as a link, and keeps it as typed', async () => {
    const wrapper = await mountSuspended(MarkdownEditor, {
      props: {
        label: 'Answer',
        modelValue: '',
        'onUpdate:modelValue': (value?: string) => {
          void wrapper.setProps({ modelValue: value });
        },
      },
      attachTo: document.body,
    });
    await rendered();

    await type(wrapper, 'See https://example.com now');

    await vi.waitFor(() =>
      expect(textbox().querySelector('a')?.getAttribute('href')).toBe(
        'https://example.com',
      ),
    );
    expect(textbox().querySelector('a')?.textContent).toBe(
      'https://example.com',
    );
    expect(wrapper.props('modelValue')).toBe('See https://example.com now');
  });
});

describe('MarkdownEditor: disabled', () => {
  it('and required, holds no submit back and is not invalid after a failed one', async () => {
    const submitted = vi.fn();
    const wrapper = await mountInForm(
      () => [
        h(MarkdownEditor, {
          label: 'Answer',
          required: true,
          disabled: true,
          modelValue: '',
        }),
      ],
      { onSubmit: submitted },
    );
    await rendered();

    await wrapper.get('form').trigger('submit');
    await rendered();
    expect(submitted).toHaveBeenCalledTimes(1);

    // Another field fails, so the Form shows errors
    const other = document.createElement('input');
    other.required = true;
    other.setAttribute('aria-label', 'Other');
    wrapper.get('form').element.append(other);
    await wrapper.get('form').trigger('submit');
    await rendered();

    expect(textbox().getAttribute('aria-invalid')).toBeNull();
    expect(description(textbox())).toBe('');
  });
});
