import { describe, it, expect, vi } from 'vitest';
import { h, nextTick } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { DatePicker } from '#components';
import { accessibleName, description, expectNoViolations } from '../a11y';
import { addToPage } from '../dom';
import { mountInForm } from '../form';

async function mountPicker(
  props: Record<string, unknown> = {},
  attrs: Record<string, unknown> = {},
) {
  const wrapper = await mountSuspended(DatePicker, {
    props: { label: 'Start', modelValue: null, ...props },
    attrs,
    attachTo: document.body,
  });
  await nextTick();
  return wrapper;
}

describe('DatePicker', () => {
  it('names its input by the label and describes it by the instruction', async () => {
    const wrapper = await mountPicker({ instruction: 'The first day' });

    const input = wrapper.get('input');
    expect(accessibleName(input)).toBe('Start');
    expect(wrapper.get('label').attributes('for')).toBe(input.attributes('id'));
    expect(description(input)).toBe('The first day');
    await expectNoViolations();
  });

  it('shows a custom error, and is described by it, until its value changes', async () => {
    const wrapper = await mountPicker({
      modelValue: new Date(2026, 10, 9),
      customError: 'The course is full that day',
    });

    const input = wrapper.get('input');
    expect(description(input)).toBe('The course is full that day');
    expect(input.attributes('aria-invalid')).toBe('true');
    await expectNoViolations();

    // A date picked in the calendar, which opens after a moment
    await input.trigger('click');
    const day = await vi.waitFor(() => {
      const found = Array.from(
        document.querySelectorAll('[role="gridcell"]'),
      ).find((cell) => accessibleName(cell) === 'Tuesday 10 November 2026');
      if (!found) throw new Error('No day named Tuesday 10 November 2026');
      return found as HTMLElement;
    });
    day.click();

    // The library hands on the date a tick later
    await vi.waitFor(() =>
      expect(wrapper.emitted('update:modelValue')).toHaveLength(1),
    );
    await nextTick();
    expect(description(input)).toBe('');
    expect(input.attributes('aria-invalid')).toBeUndefined();
  });

  it('puts an attribute on the date picker, aria-describedby on its input, and a class and style on the wrapper', async () => {
    // Through props, which reach the component as attributes, so that
    // setProps can change it
    const wrapper = await mountPicker(
      { instruction: 'The first day', 'aria-describedby': 'hint' },
      { 'data-test': 'start', class: 'wide', style: 'color: red' },
    );
    addToPage('<p id="hint">Weekdays only</p>');

    const input = wrapper.get('input');
    const picker = wrapper.get('[data-test="start"]');
    expect(picker.element).not.toBe(wrapper.element);
    expect(picker.find('input').element).toBe(input.element);
    expect(picker.attributes('class')).not.toContain('wide');
    expect(wrapper.classes()).toContain('wide');
    expect(wrapper.attributes('style')).toContain('color: red');

    // A project's own description comes first, also when it changes after mount
    expect(description(input)).toBe('Weekdays only The first day');
    await wrapper.setProps({ 'aria-describedby': undefined } as never);
    expect(description(input)).toBe('The first day');
  });

  it('names its input by the label alone, as a combobox whose aria-expanded follows the calendar', async () => {
    const wrapper = await mountPicker();

    const input = wrapper.get('input');
    expect(accessibleName(input)).toBe('Start');
    expect(input.attributes('aria-label')).toBeUndefined();
    expect(input.attributes('role')).toBe('combobox');
    expect(input.attributes('aria-haspopup')).toBe('dialog');
    expect(input.attributes('aria-expanded')).toBe('false');
    expect(input.attributes('aria-controls')).toBeUndefined();

    await input.trigger('click');
    await vi.waitFor(() =>
      expect(input.attributes('aria-expanded')).toBe('true'),
    );
    // The calendar renders a moment after it opens
    await vi.waitFor(() => {
      const menu = document.getElementById(input.attributes('aria-controls')!);
      expect(menu?.getAttribute('role')).toBe('dialog');
    });

    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }),
    );
    await vi.waitFor(() =>
      expect(input.attributes('aria-expanded')).toBe('false'),
    );
  });

  it('names each day by its weekday and full date, and the weekday headers in full, from the first day of the week', async () => {
    const wrapper = await mountPicker({ modelValue: new Date(2026, 0, 15) });
    const input = wrapper.get('input');

    await input.trigger('click');
    const menu = await vi.waitFor(() => {
      const found = document.getElementById(input.attributes('aria-controls')!);
      expect(found?.querySelector('[aria-label*="2026"]')).toBeTruthy();
      return found!;
    });

    const names = Array.from(menu.querySelectorAll('[aria-label]')).map(
      (element) => element.getAttribute('aria-label'),
    );
    expect(names).toContain('Thursday 15 January 2026');
    const weekdays = names.filter((name) => /^[A-Z][a-z]+day$/.test(name!));
    expect(weekdays.slice(0, 7)).toEqual([
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ]);
  });

  it('leaves Escape to a parent while the calendar is closed, and cancels typing, also with a text-input attribute', async () => {
    const wrapper = await mountPicker({}, { 'text-input': true });
    const input = wrapper.get('input').element;

    expect(input.getAttribute('inputmode')).toBe('none');

    const seen: KeyboardEvent[] = [];
    const listener = (event: Event) => seen.push(event as KeyboardEvent);
    document.body.addEventListener('keydown', listener);

    input.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      }),
    );
    input.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'a',
        bubbles: true,
        cancelable: true,
      }),
    );
    document.body.removeEventListener('keydown', listener);

    expect(seen.map((event) => [event.key, event.defaultPrevented])).toEqual([
      ['Escape', false],
      ['a', true],
    ]);
  });

  it.each([
    ['en', '15/03/2026'],
    ['nl', '15-03-2026'],
  ] as const)(
    'shows the short date of %s and posts it as yyyy-MM-dd',
    async (language, shown) => {
      await useNuxtApp().$i18n.setLocale(language);
      try {
        const wrapper = await mountPicker({
          modelValue: new Date(2026, 2, 15),
          name: 'start',
        });

        expect(
          wrapper.get<HTMLInputElement>('input[role="combobox"]').element.value,
        ).toBe(shown);
        expect(wrapper.get('input[type="hidden"]').attributes()).toMatchObject({
          name: 'start',
          value: '2026-03-15',
        });
      } finally {
        await useNuxtApp().$i18n.setLocale('en');
      }
    },
  );

  it('posts nothing when disabled', async () => {
    const wrapper = await mountPicker({
      modelValue: new Date(2026, 2, 15),
      name: 'start',
      disabled: true,
    });
    const form = document.createElement('form');
    form.append(wrapper.get('input[type="hidden"]').element.cloneNode());

    expect(new FormData(form).has('start')).toBe(false);
  });

  it('posts the date as its own input format when it gives one', async () => {
    const wrapper = await mountPicker({
      modelValue: new Date(2026, 2, 15),
      name: 'start',
      formats: { input: 'd MMMM yyyy' },
    });

    expect(
      wrapper.get<HTMLInputElement>('input[type="hidden"]').element.value,
    ).toBe('15 March 2026');
  });

  // Its own describedBy(), not FormField's: the instruction stays with the error
  it('is described by its instruction and, after a failed submit, by the error', async () => {
    const wrapper = await mountInForm(() => [
      h(DatePicker, {
        label: 'Start',
        modelValue: null,
        required: true,
        instruction: 'The first day',
      }),
    ]);
    await nextTick();
    const input = wrapper.get('input');

    await wrapper.get('form').trigger('submit');
    await nextTick();

    expect(description(input)).toBe('The first day Start is missing');
  });

  it('puts a control from the end slot after its input, in the focus order', async () => {
    const wrapper = await mountSuspended(DatePicker, {
      props: { label: 'Start', modelValue: null },
      slots: { end: () => h('button', { type: 'button' }, 'Help') },
      attachTo: document.body,
    });
    await nextTick();

    const focusables: HTMLElement[] = Array.from(
      wrapper.element.querySelectorAll('input:not([type=hidden]), button'),
    );
    const input = wrapper.get('input').element;
    const help = focusables.find((el) => el.textContent === 'Help');
    expect(help).toBeDefined();
    expect(
      input.compareDocumentPosition(help!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(accessibleName(input)).toBe('Start');
  });
});
