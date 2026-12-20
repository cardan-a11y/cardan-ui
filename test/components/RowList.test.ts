import { describe, it, expect } from 'vitest';
import { h } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { Button, Chip, RowList, RowListItem } from '#components';
import { expectNoViolations, roleOf } from '../a11y';

const rows = () => [
  h(RowListItem, null, () => [
    h(Button, { variant: 'link', to: '/', label: 'Web shop' }),
    h(Chip, { label: 'Finished' }),
  ]),
  h(RowListItem, null, () => [
    h(Button, { variant: 'link', to: '/', label: 'Customer portal' }),
    h(Button, { label: 'Report' }),
  ]),
  h(RowListItem, null, () => 'Annual overview'),
];

describe('RowList', () => {
  for (const is of ['ul', 'ol'] as const) {
    it(`is a list of its rows as ${is}`, async () => {
      const wrapper = await mountSuspended(
        { render: () => h(RowList, is === 'ul' ? null : { is }, rows) },
        { attachTo: document.body },
      );

      const list = wrapper.get(is).element;
      expect(roleOf(list)).toBe('list');
      expect([...list.children].map((item) => roleOf(item))).toEqual([
        'listitem',
        'listitem',
        'listitem',
      ]);
      expect([...list.children].map((item) => item.textContent)).toEqual([
        'Web shopFinished',
        'Customer portalReport',
        'Annual overview',
      ]);
      await expectNoViolations();
    });
  }
});
