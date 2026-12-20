import { describe, it, expect } from 'vitest';
import { h } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { Button, Chip, PageHeader } from '#components';
import {
  accessibleName,
  expectFocused,
  expectNoViolations,
  roleOf,
} from '../a11y';

const slots = {
  before: () => h(Chip, { label: 'In progress' }),
  default: () => h('p', 'The audit of the website, against WCAG 2.2 AA.'),
  actions: () => h(Button, { label: 'Start the audit' }),
};

describe('PageHeader', () => {
  it('is the page’s h1, named by its title alone', async () => {
    const wrapper = await mountSuspended(PageHeader, {
      props: {
        title: 'Audit of example.com',
        icon: 'material-symbols:description-outline-rounded',
      },
      slots,
      attachTo: document.body,
    });

    const heading = wrapper.get('h1').element;
    expect(roleOf(heading)).toBe('heading');
    expect(accessibleName(heading)).toBe('Audit of example.com');
    expect(wrapper.text()).toContain('In progress');
    expect(wrapper.text()).toContain('against WCAG 2.2 AA');
    expect(wrapper.find('button').text()).toBe('Start the audit');
    expect(wrapper.get('.iconify, svg').attributes('aria-hidden')).toBe('true');
    await expectNoViolations();
  });

  it('puts the chip after the h1, outside its name', async () => {
    const wrapper = await mountSuspended(PageHeader, {
      props: { title: 'Finding 4', alignItems: 'center' },
      slots: {
        chip: () => h(Chip, { label: 'Resolved' }),
        actions: () => h(Button, { label: 'Edit' }),
      },
      attachTo: document.body,
    });

    const heading = wrapper.get('h1').element;
    const text = wrapper.text();
    expect(accessibleName(heading)).toBe('Finding 4');
    expect(heading.textContent).not.toContain('Resolved');
    expect(text.indexOf('Resolved')).toBeGreaterThan(text.indexOf('Finding 4'));
    expect(text.indexOf('Resolved')).toBeLessThan(text.indexOf('Edit'));
    await expectNoViolations();
  });

  it('takes its title from the title slot', async () => {
    const wrapper = await mountSuspended(PageHeader, {
      slots: { title: () => ['Audit of ', h('i', 'example.com')] },
      attachTo: document.body,
    });

    expect(accessibleName(wrapper.get('h1').element)).toBe(
      'Audit of example.com',
    );
  });

  it('is not in the tab order, and with focusable takes focus from the page', async () => {
    const plain = await mountSuspended(PageHeader, {
      props: { title: 'Audits' },
      attachTo: document.body,
    });
    expect(plain.get('h1').attributes('tabindex')).toBeUndefined();
    plain.unmount();

    const wrapper = await mountSuspended(PageHeader, {
      props: { title: 'Audits', focusable: true },
      attachTo: document.body,
    });
    const heading = wrapper.get('h1');
    expect(heading.attributes('tabindex')).toBe('-1');

    (wrapper.vm as unknown as { focus: () => void }).focus();
    expectFocused(heading.element);
  });

  it('passes its attributes to the h1', async () => {
    const wrapper = await mountSuspended(PageHeader, {
      props: { title: 'Audits (12)', lang: 'en' },
      attrs: {
        id: 'audits-title',
        'aria-live': 'polite',
      },
      attachTo: document.body,
    });

    const heading = wrapper.get('h1');
    expect(heading.attributes()).toMatchObject({
      id: 'audits-title',
      'aria-live': 'polite',
      lang: 'en',
    });
    await expectNoViolations();
  });
});
