import { describe, it, expect } from 'vitest';
import { nextTick } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { Pagination } from '#components';
import {
  accessibleName,
  expectFocused,
  expectNoViolations,
  roleOf,
} from '../a11y';

function metaOf(lastPage: number, perPage = 10): PaginationMeta {
  return {
    current_page: 1,
    from: 1,
    last_page: lastPage,
    links: [],
    path: '/api/v1/users',
    per_page: perPage,
    to: perPage,
    total: lastPage * perPage,
  };
}

async function mountPagination(
  props: {
    page: number;
    lastPage?: number;
    meta?: PaginationMeta | null;
    label?: string;
  },
  /** What the parent does with a new page: by default, show it */
  onPage?: (page: number) => Record<string, unknown>,
) {
  const wrapper = await mountSuspended(Pagination, {
    props: {
      ...props,
      'onUpdate:page': (page: number) =>
        wrapper.setProps(onPage ? onPage(page) : { page }),
    },
    attachTo: document.body,
  });

  const button = (name: string) => {
    const found = wrapper
      .findAll('button')
      .find((button) => accessibleName(button) === name);
    if (!found) throw new Error(`No button named ${name}`);
    return found.element as HTMLButtonElement;
  };

  const pageCount = () => {
    const found = wrapper
      .findAll('nav *')
      .find((element) => /^page \d+ of \d+$/.test(element.text()));
    if (!found) throw new Error('No page count');
    return found.element as HTMLElement;
  };

  /** Clicks a button that has focus, as a keyboard user does */
  const activate = async (name: string) => {
    button(name).focus();
    button(name).click();
    // The new page, then the focus that follows it
    await nextTick();
    await nextTick();
  };

  return { wrapper, button, pageCount, activate };
}

describe('Pagination', () => {
  it('is a labelled navigation of named buttons around the page count', async () => {
    const { wrapper, button, pageCount } = await mountPagination({
      page: 1,
      lastPage: 3,
    });

    const nav = wrapper.get('nav');
    expect(roleOf(nav)).toBe('navigation');
    expect(accessibleName(nav)).toBe('Pagination');

    expect(
      nav.findAll('button').map((button) => accessibleName(button)),
    ).toEqual(['First page', 'Previous page', 'Next page', 'Last page']);
    expect(pageCount().textContent?.trim()).toBe('page 1 of 3');

    // On the first page the way back is disabled, the way on is not
    expect(button('First page').disabled).toBe(true);
    expect(button('Previous page').disabled).toBe(true);
    expect(button('Next page').disabled).toBe(false);
    expect(button('Last page').disabled).toBe(false);

    expect(accessibleName(wrapper.get('select'))).toBe('items per page');

    await expectNoViolations();
  });

  it('takes a name of its own, for a page with more than one', async () => {
    const { wrapper } = await mountPagination({
      page: 1,
      lastPage: 3,
      label: 'Pagination of Users',
    });

    expect(accessibleName(wrapper.get('nav'))).toBe('Pagination of Users');
  });

  it('goes to the page a button names', async () => {
    const { wrapper, pageCount, activate } = await mountPagination({
      page: 2,
      lastPage: 5,
    });

    await activate('Next page');
    expect(pageCount().textContent?.trim()).toBe('page 3 of 5');

    await activate('Last page');
    expect(pageCount().textContent?.trim()).toBe('page 5 of 5');

    await activate('First page');
    expect(pageCount().textContent?.trim()).toBe('page 1 of 5');

    expect(wrapper.emitted('update:page')).toEqual([[3], [5], [1]]);
  });

  it('keeps focus on the button when it still applies', async () => {
    const { button, activate } = await mountPagination({
      page: 2,
      lastPage: 5,
    });

    await activate('Next page');

    expectFocused(button('Next page'));
  });

  it('moves focus to the way back when the button under it is disabled on the last page', async () => {
    const { button, activate } = await mountPagination({
      page: 1,
      lastPage: 2,
    });

    await activate('Next page');
    expect(button('Next page').disabled).toBe(true);
    expectFocused(button('Previous page'));
    await expectNoViolations();
  });

  it('moves focus to the way on when the button under it is disabled on the first page', async () => {
    const { button, activate } = await mountPagination({
      page: 3,
      lastPage: 3,
    });

    await activate('First page');
    expect(button('First page').disabled).toBe(true);
    expectFocused(button('Next page'));
  });

  it('moves focus to the page count when no button applies', async () => {
    // The list shrank to a single page as it went back to the first
    const { button, pageCount, activate } = await mountPagination(
      { page: 2, lastPage: 2 },
      (page) => ({ page, lastPage: 1 }),
    );

    await activate('Previous page');

    for (const name of ['First page', 'Previous page', 'Next page']) {
      expect(button(name).disabled).toBe(true);
    }
    expectFocused(pageCount());
    expect(pageCount().textContent?.trim()).toBe('page 1 of 1');
  });

  it('takes the last page from the meta of a paged answer, and follows it', async () => {
    const { wrapper, button, pageCount, activate } = await mountPagination({
      page: 1,
      meta: metaOf(3),
    });

    expect(pageCount().textContent?.trim()).toBe('page 1 of 3');

    await activate('Last page');
    expect(wrapper.emitted('update:page')).toEqual([[3]]);
    expect(button('Next page').disabled).toBe(true);

    // The next answer has fewer pages
    await wrapper.setProps({ page: 1, meta: metaOf(1) });
    expect(pageCount().textContent?.trim()).toBe('page 1 of 1');
    expect(button('Next page').disabled).toBe(true);
    expect(button('Last page').disabled).toBe(true);
  });

  it('is a single page until the first answer brings its meta', async () => {
    const { button, pageCount } = await mountPagination({
      page: 1,
      meta: null,
    });

    expect(pageCount().textContent?.trim()).toBe('page 1 of 1');
    expect(button('Next page').disabled).toBe(true);
  });

  it.todo(
    'announces the new page count: it is no status, so after Next with focus kept on the button (revealResults) nothing says the page changed; a role="status" would also speak next to focusResults, the owner decides',
  );
});
