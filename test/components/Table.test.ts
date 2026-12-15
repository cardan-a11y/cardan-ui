import { describe, it, expect } from 'vitest';
import { h } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { Button, Table } from '#components';
import { accessibleName, expectNoViolations, roleOf } from '../a11y';

const rows = `
  <thead><tr><th scope="col">Name</th><th scope="col">Score</th></tr></thead>
  <tbody><tr><td>Ada</td><td>9</td></tr></tbody>
`;

describe('Table', () => {
  it('is named by a caption from aria-label', async () => {
    const wrapper = await mountSuspended(Table, {
      props: { ariaLabel: 'Results' },
      slots: { default: rows },
      attachTo: document.body,
    });

    const table = wrapper.get('table');
    expect(accessibleName(table.element)).toBe('Results');
    expect(table.get('caption').text()).toBe('Results');
    await expectNoViolations();
  });

  it('is busy only while it loads', async () => {
    const wrapper = await mountSuspended(Table, {
      props: { ariaLabel: 'Results', loading: true },
      slots: { default: rows },
      attachTo: document.body,
    });
    const table = wrapper.get('table');
    expect(table.attributes('aria-busy')).toBe('true');

    await wrapper.setProps({ loading: false });
    expect(table.attributes('aria-busy')).toBeUndefined();
  });

  it('has a cell that is one link, named by its text, beside the other cells', async () => {
    const wrapper = await mountSuspended(
      {
        render: () =>
          h(Table, { ariaLabel: 'Components' }, () => [
            h('tbody', [
              h('tr', [
                h('th', { scope: 'row' }, [
                  h(Button, {
                    to: '/row-list',
                    label: 'Row list',
                    variant: 'link',
                    stretched: true,
                  }),
                ]),
                h('td', 'Rows with a line between them'),
              ]),
            ]),
          ]),
      },
      { attachTo: document.body },
    );

    const header = wrapper.get('th');
    expect(roleOf(header)).toBe('rowheader');
    expect(accessibleName(header)).toBe('Row list');
    const link = header.get('a');
    expect(accessibleName(link)).toBe('Row list');
    expect(wrapper.get('td').find('a').exists()).toBe(false);
    await expectNoViolations();
  });
});
