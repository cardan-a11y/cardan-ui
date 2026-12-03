import { afterEach, describe, it, expect } from 'vitest';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { MfaCode } from '#components';
import { useMfa } from '#imports';

// Its name, keyboard and autocomplete are in MfaChallenge.test.ts ("starts in
// a code field made for one-time codes")
describe('MfaCode', () => {
  afterEach(() => useMfa().resetMfa());

  async function mountCode() {
    const wrapper = await mountSuspended(MfaCode, { attachTo: document.body });
    const element = wrapper.get('input[name="code"]')
      .element as HTMLInputElement;
    // Vue drops an event stamped in the millisecond its listener was attached
    await new Promise((resolve) => setTimeout(resolve, 2));
    return { wrapper, element };
  }

  // A synthetic input event: the value the browser puts in before it fires
  function enter(element: HTMLInputElement, value: string, inputType: string) {
    element.value = value;
    element.setSelectionRange(value.length, value.length);
    element.dispatchEvent(
      new InputEvent('input', { bubbles: true, inputType }),
    );
  }

  it('takes six digits and nothing else', async () => {
    const { wrapper } = await mountCode();

    const input = wrapper.get('input[name="code"]');
    const element = input.element as HTMLInputElement;
    for (const [code, value, valid] of [
      ['123456', '123456', true],
      ['12345', '12345', false],
      ['12345a', '12345', false],
      ['      ', '', false],
    ] as const) {
      await input.setValue(code);
      expect(element.value, code).toBe(value);
      expect(element.validity.valid, code).toBe(valid);
    }
  });

  it.each([
    ['a pasted', '123 456', 'insertFromPaste'],
    ['a typed', '123-456', 'insertText'],
  ])('keeps the digits of %s %s', async (_, code, inputType) => {
    const { element } = await mountCode();

    enter(element, code, inputType);

    expect(element.value).toBe('123456');
    expect(useMfa().mfaCredentials.value.code).toBe('123456');
    expect(element.validity.valid).toBe(true);
  });

  it('takes no seventh digit', async () => {
    const { element } = await mountCode();

    enter(element, '123 4567', 'insertFromPaste');

    expect(element.value).toBe('123456');
    expect(useMfa().mfaCredentials.value.code).toBe('123456');
    expect(element.validity.valid).toBe(true);
  });

  it('keeps the digits of a value filled in with a change event alone', async () => {
    const { element } = await mountCode();

    element.value = '123 456';
    element.dispatchEvent(new Event('change', { bubbles: true }));

    expect(element.value).toBe('123456');
    expect(useMfa().mfaCredentials.value.code).toBe('123456');
  });

  it('keeps the caret after the digit typed between two others', async () => {
    const { element } = await mountCode();
    enter(element, '1256', 'insertText');

    element.value = '12 56';
    element.setSelectionRange(3, 3);
    element.dispatchEvent(
      new InputEvent('input', { bubbles: true, inputType: 'insertText' }),
    );

    expect(element.value).toBe('1256');
    expect(element.selectionStart).toBe(2);
  });
});
