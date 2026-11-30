import { describe, it, expect, afterEach, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { flushPromises } from '@vue/test-utils';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { LanguageSelect, ThemeSelect } from '#components';
import {
  accessibleName,
  description,
  expectNoViolations,
  roleOf,
} from '../a11y';

/**
 * ThemeSelect and LanguageSelect: a group of native radios under a legend.
 * The browser moves between radios of one `name` with the arrow keys, so
 * each instance has a name of its own: a menu and a settings page can show
 * the same select at once.
 */

/** The radios of each group on the page, as their names, ids and checked state */
function groups() {
  return Array.from(document.querySelectorAll('fieldset')).map((fieldset) => {
    const radios = Array.from(
      fieldset.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
    );
    return {
      fieldset,
      radios,
      names: new Set(radios.map((radio) => radio.name)),
    };
  });
}

/** Two instances, side by side */
function mountTwice(component: typeof ThemeSelect | typeof LanguageSelect) {
  return mountSuspended(
    defineComponent({ setup: () => () => [h(component), h(component)] }),
    { attachTo: document.body },
  );
}

/** Each group has one name of its own, and every radio a unique id */
function expectSeparateGroups() {
  const [first, second] = groups();
  expect(first!.names.size).toBe(1);
  expect(second!.names.size).toBe(1);
  expect([...first!.names][0]).toBeTruthy();
  expect([...first!.names][0]).not.toBe([...second!.names][0]);

  const ids = [...first!.radios, ...second!.radios].map((radio) => radio.id);
  expect(new Set(ids).size).toBe(ids.length);
}

describe('ThemeSelect', () => {
  afterEach(() => {
    useColorMode().preference = 'system';
  });

  it('is a group named "Theme" of radios named by their labels, with the preference checked', async () => {
    useColorMode().preference = 'dark';
    await mountSuspended(ThemeSelect, { attachTo: document.body });

    const { fieldset, radios } = groups()[0]!;
    expect(roleOf(fieldset)).toBe('group');
    expect(accessibleName(fieldset)).toBe('Theme');
    expect(radios.map((radio) => accessibleName(radio))).toEqual([
      'Light',
      'Dark',
      'System',
    ]);
    expect(radios.map((radio) => radio.checked)).toEqual([false, true, false]);
    await expectNoViolations();
  });

  it('sets the preference to the radio that is chosen', async () => {
    const wrapper = await mountSuspended(ThemeSelect, {
      attachTo: document.body,
    });

    await wrapper.findAll('input')[0]!.setValue(true);

    expect(useColorMode().preference).toBe('light');
  });

  it('emits change with each choice', async () => {
    const wrapper = await mountSuspended(ThemeSelect, {
      attachTo: document.body,
    });

    await wrapper.findAll('input')[0]!.setValue(true);
    await wrapper.findAll('input')[1]!.setValue(true);

    expect(wrapper.emitted('change')).toEqual([['light'], ['dark']]);
  });

  it('keeps its radios to itself next to another ThemeSelect', async () => {
    await mountTwice(ThemeSelect);

    expectSeparateGroups();
    await expectNoViolations();
  });
});

describe('LanguageSelect', () => {
  afterEach(async () => {
    await useNuxtApp().$i18n.setLocale('en');
  });

  it('is a group named "Language" of radios named by the language in that language, with the current one checked', async () => {
    await mountSuspended(LanguageSelect, { attachTo: document.body });

    const { fieldset, radios } = groups()[0]!;
    expect(roleOf(fieldset)).toBe('group');
    expect(accessibleName(fieldset)).toBe('Language');
    expect(radios.map((radio) => accessibleName(radio))).toEqual([
      'Nederlands',
      'English',
    ]);
    // A screen reader reads each name in its own language
    expect(
      radios.map((radio) => radio.labels?.[0]?.getAttribute('lang')),
    ).toEqual(['nl', 'en']);
    expect(radios.map((radio) => radio.checked)).toEqual([false, true]);
    await expectNoViolations();
  });

  it('switches the language to the radio that is chosen', async () => {
    const wrapper = await mountSuspended(LanguageSelect, {
      attachTo: document.body,
    });

    await wrapper.findAll('input')[0]!.setValue(true);
    await vi.waitFor(() => expect(useNuxtApp().$i18n.locale.value).toBe('nl'));
    await nextTick();

    expect(wrapper.emitted('change')).toEqual([['nl']]);
    expect(accessibleName(wrapper.get('fieldset'))).toBe('Taal');
  });

  it('keeps its radios to itself next to another LanguageSelect', async () => {
    await mountTwice(LanguageSelect);

    expectSeparateGroups();
    await expectNoViolations();
  });
});

/**
 * `variant="field"`: a form field on RadioGroup, with a legend, a name for
 * the form post, `required` and `custom-error`. It writes `v-model`; the
 * language only switches once the profile holds it (the auth layer).
 */
describe('the field variant', () => {
  afterEach(async () => {
    useColorMode().preference = 'system';
    await useNuxtApp().$i18n.setLocale('en');
  });

  /** A select in a form, as a profile page shows it, with its model */
  async function mountField(
    component: typeof ThemeSelect | typeof LanguageSelect,
    props: Record<string, unknown> = {},
  ) {
    const model = ref<string | undefined>(
      props.modelValue as string | undefined,
    );
    const wrapper = await mountSuspended(
      defineComponent({
        setup: () => () =>
          h('form', [
            h(component, {
              variant: 'field',
              ...props,
              modelValue: model.value,
              'onUpdate:modelValue': (value?: string) => (model.value = value),
            }),
          ]),
      }),
      { attachTo: document.body },
    );
    const { fieldset, radios } = groups()[0]!;
    return { wrapper, model, fieldset, radios };
  }

  describe('LanguageSelect', () => {
    it('is a group named "Language" of radios named by the language in that language, the model checked', async () => {
      const { fieldset, radios } = await mountField(LanguageSelect, {
        modelValue: 'nl',
      });

      expect(roleOf(fieldset)).toBe('group');
      expect(accessibleName(fieldset)).toBe('Language');
      expect(radios.map((radio) => accessibleName(radio))).toEqual([
        'Nederlands',
        'English',
      ]);
      expect(
        radios.map((radio) => radio.labels?.[0]?.getAttribute('lang')),
      ).toEqual(['nl', 'en']);
      expect(radios.map((radio) => radio.checked)).toEqual([true, false]);
      await expectNoViolations();
    });

    it('shows a flag before each name, hidden from assistive technology', async () => {
      const { radios } = await mountField(LanguageSelect);

      for (const radio of radios) {
        const flag = radio.labels![0]!.querySelector('svg')!;
        expect(flag).not.toBeNull();
        expect(flag.closest('[aria-hidden="true"]')).not.toBeNull();
      }
    });

    it('writes the model and emits change, and leaves the language alone', async () => {
      const { wrapper, model, radios } = await mountField(LanguageSelect, {
        modelValue: 'en',
      });

      radios[0]!.click();
      await flushPromises();

      expect(model.value).toBe('nl');
      expect(wrapper.findComponent(LanguageSelect).emitted('change')).toEqual([
        ['nl'],
      ]);
      expect(useNuxtApp().$i18n.locale.value).toBe('en');
    });

    it('takes `name`, `label` and `required`', async () => {
      const { fieldset, radios } = await mountField(LanguageSelect, {
        name: 'preferred_locale',
        label: 'Preferred language',
        required: true,
      });

      expect(accessibleName(fieldset)).toContain('Preferred language');
      expect(radios.map((radio) => radio.name)).toEqual([
        'preferred_locale',
        'preferred_locale',
      ]);
      expect(radios.every((radio) => radio.required)).toBe(true);
      // The form post carries the choice under that name
      radios[1]!.click();
      await flushPromises();
      expect(
        new FormData(document.querySelector('form')!).get('preferred_locale'),
      ).toBe('en');
    });

    it('is described by a `custom-error` until the choice changes', async () => {
      const { fieldset, radios } = await mountField(LanguageSelect, {
        modelValue: 'en',
        customError: 'This language is not available.',
      });

      expect(description(fieldset)).toBe('This language is not available.');
      await expectNoViolations();

      radios[0]!.click();
      await flushPromises();
      expect(description(fieldset)).toBe('');
    });

    it('keeps its radios to itself next to another one', async () => {
      await mountSuspended(
        defineComponent({
          setup: () => () => [
            h(LanguageSelect, { variant: 'field' }),
            h(LanguageSelect, { variant: 'field' }),
          ],
        }),
        { attachTo: document.body },
      );

      expectSeparateGroups();
      await expectNoViolations();
    });
  });

  describe('ThemeSelect', () => {
    it('is a group named "Theme" of radios named by their labels, the model checked', async () => {
      const { fieldset, radios } = await mountField(ThemeSelect, {
        modelValue: 'dark',
      });

      expect(roleOf(fieldset)).toBe('group');
      expect(accessibleName(fieldset)).toBe('Theme');
      expect(radios.map((radio) => accessibleName(radio))).toEqual([
        'Light',
        'Dark',
        'System',
      ]);
      expect(radios.map((radio) => radio.checked)).toEqual([
        false,
        true,
        false,
      ]);
      await expectNoViolations();
    });

    it('writes the model, applies the color mode and emits change', async () => {
      const { wrapper, model, radios } = await mountField(ThemeSelect, {
        modelValue: 'system',
      });

      radios[1]!.click();
      await flushPromises();

      expect(model.value).toBe('dark');
      expect(useColorMode().preference).toBe('dark');
      expect(wrapper.findComponent(ThemeSelect).emitted('change')).toEqual([
        ['dark'],
      ]);
    });

    it('takes `name`, `label`, `required` and `custom-error`', async () => {
      const { fieldset, radios } = await mountField(ThemeSelect, {
        name: 'settings[theme]',
        label: 'Color theme',
        required: true,
        customError: 'Choose a theme.',
      });

      expect(accessibleName(fieldset)).toContain('Color theme');
      expect(new Set(radios.map((radio) => radio.name))).toEqual(
        new Set(['settings[theme]']),
      );
      expect(radios.every((radio) => radio.required)).toBe(true);
      expect(description(fieldset)).toBe('Choose a theme.');
      await expectNoViolations();
    });
  });
});
