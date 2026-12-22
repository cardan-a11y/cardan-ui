import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { queryParam, usePagedList, useQueryFilters, useRouter } from '#imports';
import { addToPage } from '../dom';

/** The filters of a findings list: a text, a list, a flag that is off by default and a value of its own kind */
const schema = {
  status: queryParam.string(),
  categories: queryParam.list(),
  draft: queryParam.boolean(false),
  sample: {
    default: undefined as number | false | undefined,
    parse: (text: string) =>
      text === 'none' ? false : queryParam.number().parse(text),
    serialize: (value: number | false) =>
      value === false ? 'none' : String(value),
  },
};

type Filters = ReturnType<typeof useQueryFilters<typeof schema>>;
type Paging = { page: number; per_page: number };

const mounted: VueWrapper[] = [];
let lists = 0;

const address = () => useRouter().currentRoute.value.fullPath;

/** A navigation nobody awaits, such as a write to `page`, has landed */
const atAddress = (expected: string) =>
  vi.waitFor(() => expect(address()).toBe(expected));

async function mountFilters(at: string) {
  let filters!: Filters;
  const wrapper = await mountSuspended(
    defineComponent({
      setup() {
        filters = useQueryFilters(schema);
        return () => h('p', filters.applied.value.status);
      },
    }),
    { route: at },
  );
  mounted.push(wrapper);
  return filters;
}

/** The filters with a paged list on them, whose API has `lastPage` pages */
async function mountList(at: string, lastPage = 5) {
  let filters!: Filters;
  const request = vi.fn(async ({ page, per_page }: Paging) => ({
    data: page > lastPage ? [] : [`page ${page}`],
    meta: {
      current_page: page,
      from: 1,
      last_page: lastPage,
      links: [],
      path: '/',
      per_page,
      to: 1,
      total: lastPage * per_page,
    },
  }));
  const key = `test-query-list-${++lists}`;
  const wrapper = await mountSuspended(
    defineComponent({
      setup() {
        filters = useQueryFilters(schema);
        const { rows } = usePagedList<string>(key, request, {
          ...filters.paging,
          lazy: true,
        });
        return () => h('p', rows.value.join());
      },
    }),
    { route: at },
  );
  mounted.push(wrapper);
  await flushPromises();
  const asked = () =>
    request.mock.calls.map(([paging]) => (paging as Paging).page);
  return { filters, wrapper, asked };
}

afterEach(async () => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  await useRouter().push('/');
});

describe('useQueryFilters', () => {
  it('reads the filters and the page from the address, with the default for one it does not name', async () => {
    const { applied, draft, page } = await mountFilters(
      '/table?status=failed&categories=wcag,pdf&sample=none&page=3',
    );

    expect(applied.value).toEqual({
      status: 'failed',
      categories: ['wcag', 'pdf'],
      draft: false,
      sample: false,
    });
    expect(draft).toEqual(applied.value);
    expect(page.value).toBe(3);
  });

  it('reads an empty parameter as no value, where the default is one', async () => {
    const { applied } = await mountFilters('/table?draft=');
    expect(applied.value.draft).toBeUndefined();
  });

  it('starts at page 1 for a page that is no number', async () => {
    for (const text of ['0', '-2', 'two', '1.5']) {
      const { page } = await mountFilters(`/table?page=${text}`);
      expect(page.value).toBe(1);
    }
  });

  it('leaves the address alone while the draft changes', async () => {
    const { applied, draft } = await mountFilters('/table?status=failed');

    draft.status = 'remark';
    draft.categories.push('pdf');
    await flushPromises();

    expect(address()).toBe('/table?status=failed');
    expect(applied.value.status).toBe('failed');
    expect(applied.value.categories).toEqual([]);
  });

  it('applies the draft on page 1, without the defaults, and keeps what else the address holds', async () => {
    const { applied, draft, page, apply } = await mountFilters(
      '/table?tab=open&status=failed&page=4#finding-12',
    );

    draft.status = undefined;
    draft.categories = ['wcag', 'pdf'];
    draft.sample = 12;
    expect(await apply()).toBe(true);

    expect(address()).toBe('/table?tab=open&categories=wcag,pdf&sample=12');
    expect(page.value).toBe(1);
    expect(applied.value).toEqual({
      status: undefined,
      categories: ['wcag', 'pdf'],
      draft: false,
      sample: 12,
    });
  });

  it('writes no value as an empty parameter, where the default is one', async () => {
    const { applied, draft, apply } = await mountFilters('/table');

    draft.draft = undefined;
    await apply();

    expect(address()).toBe('/table?draft=');
    expect(applied.value.draft).toBeUndefined();
  });

  it('writes the filters in the schema’s order, whatever order they were set in', async () => {
    const { draft, apply } = await mountFilters('/table?sample=12');

    draft.status = 'failed';
    await apply();

    expect(address()).toBe('/table?status=failed&sample=12');
  });

  it('answers that nothing changed when the draft is what the address says', async () => {
    const { apply } = await mountFilters('/table?status=failed');
    expect(await apply()).toBe(false);
    expect(address()).toBe('/table?status=failed');
  });

  it('resets every filter to its default and the page to 1', async () => {
    const { applied, draft, reset } = await mountFilters(
      '/table?status=failed&draft=true&categories=wcag&page=2',
    );

    expect(await reset()).toBe(true);

    expect(address()).toBe('/table');
    expect(draft).toEqual(applied.value);
    expect(applied.value).toEqual({
      status: undefined,
      categories: [],
      draft: false,
      sample: undefined,
    });
  });

  it('brings the draft back to the address when it changes, as Back does', async () => {
    const { draft } = await mountFilters('/table?status=failed');
    draft.status = 'remark';

    await useRouter().push('/table?status=passed&categories=pdf');

    expect(draft.status).toBe('passed');
    expect(draft.categories).toEqual(['pdf']);
  });

  it('keeps `applied` as it is when only the page or the hash changes', async () => {
    const { applied, page } = await mountFilters('/table?status=failed');
    const before = applied.value;

    page.value = 2;
    await atAddress('/table?status=failed&page=2');

    addToPage('<p id="finding-12">A finding</p>');
    await useRouter().push('/table?status=failed&page=2#finding-12');
    expect(applied.value).toBe(before);
  });
});

describe('useQueryFilters with usePagedList', () => {
  it('starts at the page in the address, and turns the page there', async () => {
    const { filters, wrapper, asked } = await mountList(
      '/table?status=failed&page=3',
    );
    expect(wrapper.text()).toBe('page 3');

    filters.page.value = 4;
    await atAddress('/table?status=failed&page=4');
    await flushPromises();

    expect(asked()).toEqual([3, 4]);
  });

  it('loads page 1 with one request when filters are applied', async () => {
    const { filters, asked } = await mountList('/table?page=3');

    filters.draft.status = 'failed';
    await filters.apply();
    await flushPromises();

    expect(address()).toBe('/table?status=failed');
    expect(asked()).toEqual([3, 1]);
  });

  it('loads the page of an address whose filters changed too, with one request', async () => {
    const { wrapper, asked } = await mountList('/table?status=failed');

    await useRouter().push('/table?status=remark&page=3');
    await flushPromises();

    expect(wrapper.text()).toBe('page 3');
    expect(address()).toBe('/table?status=remark&page=3');
    expect(asked()).toEqual([1, 3]);
  });

  it('replaces a page past the last one with the last, without a history entry', async () => {
    const router = useRouter();
    await router.push('/table');
    const replace = vi.spyOn(router, 'replace');
    const push = vi.spyOn(router, 'push');

    const { wrapper, asked } = await mountList('/table?page=9', 5);
    await atAddress('/table?page=5');

    expect(wrapper.text()).toBe('page 5');
    expect(asked()).toEqual([9, 5]);
    // The test's own navigations are addresses as text
    const written = (calls: unknown[][]) =>
      calls.map(([to]) => to).filter((to) => typeof to !== 'string');
    expect(written(replace.mock.calls)).toEqual([
      { query: { page: '5' }, hash: '' },
    ]);
    expect(written(push.mock.calls)).toEqual([]);
  });
});
