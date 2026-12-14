import { describe, it, expect } from 'vitest';
import { h } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { Button, ButtonGroup } from '#components';
import { accessibleName, expectNoViolations, roleOf } from '../a11y';

const buttons = () => [
  h(Button, { label: 'Save' }),
  h(Button, { label: 'Cancel', variant: 'ghost' }),
];

describe('ButtonGroup', () => {
  it('without a name is no group, only a box around its buttons', async () => {
    const wrapper = await mountSuspended(ButtonGroup, {
      slots: { default: buttons },
      attachTo: document.body,
    });

    expect(wrapper.element.tagName).toBe('DIV');
    expect(wrapper.element.getAttribute('role')).toBeNull();
    expect(wrapper.findAll('button').map((button) => button.text())).toEqual([
      'Save',
      'Cancel',
    ]);
    await expectNoViolations();
  });

  it('with aria-label is a group of that name', async () => {
    const wrapper = await mountSuspended(ButtonGroup, {
      attrs: { 'aria-label': 'Report actions' },
      slots: { default: buttons },
      attachTo: document.body,
    });

    expect(roleOf(wrapper.element)).toBe('group');
    expect(accessibleName(wrapper.element)).toBe('Report actions');
    await expectNoViolations();
  });

  it('with aria-labelledby is a group named by that element', async () => {
    const wrapper = await mountSuspended(
      {
        render: () =>
          h('div', [
            h('h2', { id: 'report-actions' }, 'Actions'),
            h(
              ButtonGroup,
              { 'aria-labelledby': 'report-actions' },
              { default: buttons },
            ),
          ]),
      },
      { attachTo: document.body },
    );

    const group = wrapper.get('[aria-labelledby]').element;
    expect(roleOf(group)).toBe('group');
    expect(accessibleName(group)).toBe('Actions');
    await expectNoViolations();
  });
});
