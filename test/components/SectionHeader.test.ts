import { describe, it, expect } from 'vitest';
import { h } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { Button, Chip, SectionHeader } from '#components';
import {
  accessibleName,
  expectFocused,
  expectNoViolations,
  roleOf,
} from '../a11y';

describe('SectionHeader', () => {
  it.each([2, 3, 4, 5, 6] as const)(
    'level %i is a heading of that level',
    async (level) => {
      const wrapper = await mountSuspended(SectionHeader, {
        props: { level, title: 'Findings' },
        attachTo: document.body,
      });

      const heading = wrapper.get(`h${level}`).element;
      expect(roleOf(heading)).toBe('heading');
      expect(accessibleName(heading)).toBe('Findings');
      expect(wrapper.findAll('h1, h2, h3, h4, h5, h6')).toHaveLength(1);
    },
  );

  it('keeps the chip and the actions out of the heading’s name', async () => {
    const wrapper = await mountSuspended(SectionHeader, {
      props: {
        level: 2,
        title: 'Report of 12 March',
        icon: 'material-symbols:description-outline-rounded',
      },
      slots: {
        chip: () => h(Chip, { label: 'Draft' }),
        actions: () => h(Button, { label: 'Download' }),
      },
      attachTo: document.body,
    });

    const heading = wrapper.get('h2').element;
    expect(accessibleName(heading)).toBe('Report of 12 March');
    expect(wrapper.text()).toContain('Draft');
    expect(wrapper.get('button').text()).toBe('Download');
    expect(wrapper.get('.iconify, svg').attributes('aria-hidden')).toBe('true');
    await expectNoViolations();
  });

  it('takes its title from the title slot', async () => {
    const wrapper = await mountSuspended(SectionHeader, {
      props: { level: 3 },
      slots: { title: () => ['Findings on ', h('i', 'example.com')] },
      attachTo: document.body,
    });

    expect(accessibleName(wrapper.get('h3').element)).toBe(
      'Findings on example.com',
    );
  });

  it('passes its attributes to the heading, so a section takes its name', async () => {
    const wrapper = await mountSuspended(
      {
        render: () =>
          h('section', { 'aria-labelledby': 'findings-title' }, [
            h(SectionHeader, {
              level: 2,
              title: 'Findings',
              id: 'findings-title',
              lang: 'en',
            }),
            h('p', 'Twelve findings.'),
          ]),
      },
      { attachTo: document.body },
    );

    const heading = wrapper.get('h2');
    expect(heading.attributes()).toMatchObject({
      id: 'findings-title',
      lang: 'en',
    });
    const section = wrapper.get('section').element;
    expect(roleOf(section)).toBe('region');
    expect(accessibleName(section)).toBe('Findings');
    await expectNoViolations();
  });

  it('puts the before slot ahead of the heading, outside its name', async () => {
    const wrapper = await mountSuspended(SectionHeader, {
      props: { level: 3, title: 'Finding 4' },
      slots: {
        before: () => h('a', { href: '#finding-4' }, 'Link to finding 4'),
      },
      attachTo: document.body,
    });

    const heading = wrapper.get('h3').element;
    const link = wrapper.get('a').element;
    expect(accessibleName(heading)).toBe('Finding 4');
    expect(heading.contains(link)).toBe(false);
    expect(
      link.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await expectNoViolations();
  });

  it('puts the description under the heading, outside its name', async () => {
    const wrapper = await mountSuspended(SectionHeader, {
      props: { level: 2, title: 'Monitor' },
      slots: {
        default: () => h('p', 'The monitor checks on day 3 of each month.'),
        actions: () => h(Button, { label: 'Check now' }),
      },
      attachTo: document.body,
    });

    const heading = wrapper.get('h2').element;
    const description = wrapper.get('p').element;
    expect(accessibleName(heading)).toBe('Monitor');
    expect(heading.contains(description)).toBe(false);
    expect(
      heading.compareDocumentPosition(description) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      description.compareDocumentPosition(wrapper.get('button').element) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await expectNoViolations();
  });

  it('is not in the tab order, and with focusable takes focus from the page', async () => {
    const plain = await mountSuspended(SectionHeader, {
      props: { level: 2, title: 'Findings' },
      attachTo: document.body,
    });
    expect(plain.get('h2').attributes('tabindex')).toBeUndefined();
    plain.unmount();

    const wrapper = await mountSuspended(SectionHeader, {
      props: { level: 2, title: 'Findings', focusable: true },
      attachTo: document.body,
    });
    const heading = wrapper.get('h2');
    expect(heading.attributes('tabindex')).toBe('-1');

    (wrapper.vm as unknown as { focus: () => void }).focus();
    expectFocused(heading.element);
  });
});
