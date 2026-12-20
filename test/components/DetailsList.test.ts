import { describe, it, expect } from 'vitest';
import { h } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { Button, Chip, DetailsItem, DetailsList } from '#components';
import { accessibleName, expectNoViolations, roleOf } from '../a11y';
import { expectConsole } from '../console';

/** Each term with the value it is paired with, in reading order */
function pairs(list: Element) {
  return [...list.querySelectorAll('dt')].map((term) => {
    const value = term.nextElementSibling!;
    return {
      term: accessibleName(term),
      termRole: roleOf(term),
      value: value.textContent!.trim(),
      valueRole: roleOf(value),
    };
  });
}

describe('DetailsList', () => {
  it('pairs each term with its value', async () => {
    const wrapper = await mountSuspended(
      {
        render: () =>
          h(DetailsList, null, () => [
            h(DetailsItem, { term: 'Type' }, () =>
              h(Chip, { label: 'Full audit' }),
            ),
            h(DetailsItem, { term: 'Auditor' }, () =>
              h(Button, { variant: 'link', to: '/', label: 'Anna de Vries' }),
            ),
            h(DetailsItem, null, {
              term: () => ['Report ', h('i', '(PDF)')],
              default: () => h(Button, { label: 'Download' }),
            }),
          ]),
      },
      { attachTo: document.body },
    );

    const list = wrapper.get('dl').element;
    expect(pairs(list)).toEqual([
      {
        term: 'Type',
        termRole: 'term',
        value: 'Full audit',
        valueRole: 'definition',
      },
      {
        term: 'Auditor',
        termRole: 'term',
        value: 'Anna de Vries',
        valueRole: 'definition',
      },
      {
        term: 'Report (PDF)',
        termRole: 'term',
        value: 'Download',
        valueRole: 'definition',
      },
    ]);
    for (const item of list.children) {
      expect(item.tagName).toBe('DIV');
      expect([...item.children].map((child) => child.tagName)).toEqual([
        'DT',
        'DD',
      ]);
    }
    await expectNoViolations();
  });

  it('keeps a hidden term for screen readers, with or without an icon', async () => {
    const wrapper = await mountSuspended(
      {
        render: () =>
          h(DetailsList, { fontSize: 'xs' }, () => [
            h(
              DetailsItem,
              {
                term: 'Phone',
                icon: 'material-symbols:call-outline-rounded',
                termHidden: true,
              },
              () => '+31 20 123 45 67',
            ),
            h(DetailsItem, { term: 'Status', termHidden: true }, () =>
              h(Chip, { label: 'Resolved' }),
            ),
          ]),
      },
      { attachTo: document.body },
    );

    const list = wrapper.get('dl').element;
    expect(pairs(list).map(({ term, value }) => ({ term, value }))).toEqual([
      { term: 'Phone', value: '+31 20 123 45 67' },
      { term: 'Status', value: 'Resolved' },
    ]);
    for (const term of list.querySelectorAll('dt')) {
      expect(term.closest('[aria-hidden="true"]')).toBeNull();
    }
    expect(wrapper.get('dt .iconify, dt svg').attributes('aria-hidden')).toBe(
      'true',
    );
    await expectNoViolations();
  });

  it('gives one term a definition per value, as text or through the value slot', async () => {
    const wrapper = await mountSuspended(
      {
        render: () =>
          h(DetailsList, null, () => [
            h(DetailsItem, {
              term: 'Start URLs',
              values: ['https://example.com', 'https://example.com/shop'],
            }),
            h(
              DetailsItem,
              { term: 'Skip', values: ['/admin', '/checkout'] },
              { value: ({ value }: { value: string }) => h('code', value) },
            ),
            h(DetailsItem, { term: 'Owners', values: [] }),
            h(DetailsItem, { term: 'Most pages' }, () => '500'),
          ]),
      },
      { attachTo: document.body },
    );

    const list = wrapper.get('dl').element;
    const definitions = (item: Element) =>
      [...item.children]
        .filter((child) => roleOf(child) === 'definition')
        .map((child) => child.textContent!.trim());
    expect(
      [...list.children].map((item) => ({
        term: accessibleName(item.querySelector('dt')!),
        values: definitions(item),
      })),
    ).toEqual([
      {
        term: 'Start URLs',
        values: ['https://example.com', 'https://example.com/shop'],
      },
      { term: 'Skip', values: ['/admin', '/checkout'] },
      { term: 'Most pages', values: ['500'] },
    ]);
    for (const item of list.children) {
      expect(item.firstElementChild!.tagName).toBe('DT');
      expect(
        [...item.children].slice(1).every((child) => child.tagName === 'DD'),
      ).toBe(true);
    }
    expect(list.querySelectorAll('dd code')).toHaveLength(2);
    await expectNoViolations();
  });

  it('warns when values and content are both given', async () => {
    expectConsole('warn', /\[DetailsItem\] `values` replaces the content/);
    const wrapper = await mountSuspended(
      {
        render: () =>
          h(DetailsList, null, () =>
            h(DetailsItem, { term: 'Start URLs', values: ['/a'] }, () => 'x'),
          ),
      },
      { attachTo: document.body },
    );
    expect(wrapper.get('dd').text()).toBe('/a');
  });
});
