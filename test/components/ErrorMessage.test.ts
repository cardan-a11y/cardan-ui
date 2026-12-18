import { describe, it, expect } from 'vitest';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { ErrorMessage } from '#components';
import { extractApiError } from '#imports';
import { expectNoViolations } from '../a11y';
import { fetchError } from '../fetch';
import academyCheckout from '../fixtures/api-errors/academy-checkout-validation.json';

describe('ErrorMessage', () => {
  it('lists every field message, not the summary, in the API language', async () => {
    const wrapper = await mountSuspended(ErrorMessage, {
      props: {
        data: {
          message: 'The name field is required. (and 1 more error)',
          errors: {
            name: ['The name field is required.'],
            email: ['The email field must be a valid email address.'],
          },
          language: 'en',
        },
      },
      attachTo: document.body,
    });

    const items = wrapper.findAll('li');
    expect(items.map((item) => item.text())).toEqual([
      'The name field is required.',
      'The email field must be a valid email address.',
    ]);
    expect(wrapper.get('ul').attributes('lang')).toBe('en');
    expect(wrapper.text()).not.toContain('and 1 more error');
    await expectNoViolations();
  });

  it("lists the Academy's checkout errors under nested keys, in Dutch", async () => {
    const { status, body, headers } = academyCheckout;
    const wrapper = await mountSuspended(ErrorMessage, {
      props: { data: extractApiError(fetchError(status, body, headers)) },
    });

    expect(wrapper.findAll('li').map((item) => item.text())).toEqual(
      body.errors.map((error) => error.detail),
    );
    expect(wrapper.get('ul').attributes('lang')).toBe('nl');
  });

  it("shows a refusal's message, never its code or meta", async () => {
    const wrapper = await mountSuspended(ErrorMessage, {
      props: {
        data: {
          message: 'Dit tijdstip is niet meer vrij.',
          language: 'nl',
          code: 'slot_unavailable',
          meta: { slot: 's_1' },
        },
      },
    });
    expect(wrapper.get('[role="alert"]').text()).toBe(
      'Dit tijdstip is niet meer vrij.',
    );

    await wrapper.setProps({ data: { code: 'locked' } });
    expect(wrapper.get('[role="alert"]').text()).toBe(
      'Something went wrong. Please try again later.',
    );
  });

  it('tells offline from a server error without a message', async () => {
    const wrapper = await mountSuspended(ErrorMessage, {
      props: { data: {} },
    });
    expect(wrapper.get('[role="alert"]').text()).toBe(
      'Something went wrong. Please try again later.',
    );

    await wrapper.setProps({ data: { offline: true } });
    expect(wrapper.get('[role="alert"]').text()).toBe(
      'You are offline. Check your connection and try again.',
    );
  });

  it('puts the page text before the API messages', async () => {
    const wrapper = await mountSuspended(ErrorMessage, {
      props: {
        text: 'Check your order.',
        data: { message: 'The quote expired.', language: 'en' },
      },
    });

    const paragraphs = wrapper.findAll('.error-message p');
    expect(paragraphs.map((p) => p.text())).toEqual([
      'Check your order.',
      'The quote expired.',
    ]);
    // Only the API's message carries its language
    expect(paragraphs[0]!.attributes('lang')).toBeUndefined();
    expect(paragraphs[1]!.attributes('lang')).toBe('en');
  });

  it('shows a page text alone, and its own text without one', async () => {
    const wrapper = await mountSuspended(ErrorMessage, {
      props: { text: 'Too many requests.' },
    });
    expect(wrapper.get('.error-message').text()).toBe('Too many requests.');

    // An empty text next to an offline error, as a form passes them
    await wrapper.setProps({ text: undefined, data: { offline: true } });
    expect(wrapper.get('.error-message').text()).toBe(
      'You are offline. Check your connection and try again.',
    );
  });

  it('says the browser was offline after a page text too', async () => {
    const wrapper = await mountSuspended(ErrorMessage, {
      props: { text: 'The download failed.', data: { offline: true } },
    });
    expect(wrapper.findAll('.error-message p').map((p) => p.text())).toEqual([
      'The download failed.',
      'You are offline. Check your connection and try again.',
    ]);

    // A server error without a message leaves the page text alone
    await wrapper.setProps({ data: {} });
    expect(wrapper.get('.error-message').text()).toBe('The download failed.');
  });

  it('keeps an empty alert region until there is an error', async () => {
    const wrapper = await mountSuspended(ErrorMessage);

    expect(wrapper.find('[role="alert"]').exists()).toBe(true);
    expect(wrapper.find('.error-message').exists()).toBe(false);
  });

  it("shows markup in the server's messages as text", async () => {
    const markup = '<img src="x" onerror="alert(1)"><b>Bold</b>';
    const laravel = await mountSuspended(ErrorMessage, {
      props: {
        data: extractApiError(
          fetchError(422, {
            message: markup,
            errors: { name: [markup], email: [`${markup} two`] },
          }),
        ),
      },
    });
    const single = await mountSuspended(ErrorMessage, {
      props: {
        text: markup,
        data: extractApiError(fetchError(500, { message: markup })),
      },
    });

    for (const wrapper of [laravel, single]) {
      expect(wrapper.find('img, b, [onerror]').exists()).toBe(false);
      expect(wrapper.text()).toContain(markup);
    }
  });
});
