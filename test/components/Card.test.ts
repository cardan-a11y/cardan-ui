import { describe, it, expect } from 'vitest';
import { h } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { Button, Card } from '#components';
import { accessibleName, expectNoViolations, roleOf } from '../a11y';

describe('Card', () => {
  it('that is one link has the link in its heading, named by the title, and another control of its own', async () => {
    let saves = 0;
    const wrapper = await mountSuspended(
      {
        render: () =>
          h(Card, { is: 'article' }, () => [
            h('h3', [
              h(Button, {
                to: '/row-list',
                label: 'Row list',
                variant: 'link',
                stretched: true,
              }),
            ]),
            h('p', 'Rows with a line between them.'),
            h(Button, { label: 'Save', onClick: () => saves++ }),
          ]),
      },
      { attachTo: document.body },
    );

    const links = wrapper.findAll('a');
    expect(links).toHaveLength(1);
    const link = links[0]!;
    expect(roleOf(link)).toBe('link');
    expect(accessibleName(link)).toBe('Row list');
    expect(link.element.parentElement?.localName).toBe('h3');
    expect(accessibleName(wrapper.get('h3'))).toBe('Row list');

    await wrapper.get('button').trigger('click');
    expect(saves).toBe(1);
    await expectNoViolations();
  });
});
