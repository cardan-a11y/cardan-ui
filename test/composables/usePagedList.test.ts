import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref, type Ref } from 'vue';
import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { useNuxtApp, usePagedList } from '#imports';
import { fetchError } from '../fetch';

type Paging = { page: number; per_page: number };
type Answer = { data: string[]; meta: PaginationMeta };
type Options = Parameters<typeof usePagedList>[2];

function answerOf({ page, per_page }: Paging, lastPage = 5): Answer {
  const data = page > lastPage ? [] : [`page ${page} by ${per_page}`];
  return {
    data,
    meta: {
      current_page: page,
      from: data.length || null,
      last_page: lastPage,
      links: [],
      path: '/',
      per_page,
      to: data.length || null,
      total: lastPage * per_page,
    },
  };
}

/** A request that waits until the test settles it */
function held() {
  const calls: {
    paging: Paging;
    signal: AbortSignal;
    answer: () => void;
    fail: (error: unknown) => void;
  }[] = [];
  const request = (paging: Paging, { signal }: { signal: AbortSignal }) =>
    new Promise<Answer>((resolve, reject) => {
      calls.push({
        paging,
        signal,
        answer: () => resolve(answerOf(paging)),
        fail: reject,
      });
    });
  return { calls, request };
}

const mounted: VueWrapper[] = [];
let lists = 0;

/** The composable as a component's setup calls it, without waiting for the first page */
async function mountList(
  request: Parameters<typeof usePagedList<string>>[1],
  options: Options = {},
) {
  let list!: ReturnType<typeof usePagedList<string>>;
  const key = `test-list-${++lists}`;
  const wrapper = await mountSuspended(
    defineComponent({
      setup() {
        list = usePagedList<string>(key, request, { lazy: true, ...options });
        const { rows } = list;
        return () => h('p', rows.value.join());
      },
    }),
  );
  mounted.push(wrapper);
  await flushPromises();
  return { list, wrapper };
}

const pagings = (request: { mock: { calls: unknown[][] } }) =>
  request.mock.calls.map(([paging]) => paging);

const answers = (lastPage = 5) =>
  vi.fn(async (paging: Paging) => answerOf(paging, lastPage));

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
});

describe('usePagedList', () => {
  it('holds the setup that awaits it until the first page is in', async () => {
    const wrapper = await mountSuspended(
      defineComponent({
        async setup() {
          const { rows, meta } = await usePagedList<string>(
            'test-list-awaited',
            answers(3),
          );
          const first = `${rows.value} of ${meta.value?.last_page}`;
          return () => h('p', first);
        },
      }),
    );
    mounted.push(wrapper);

    expect(wrapper.text()).toBe('page 1 by 10 of 3');
  });

  it('loads another page with one request, through goTo() and through the ref', async () => {
    const request = answers();
    const { list, wrapper } = await mountList(request);

    await list.goTo(2);
    expect(list.rows.value).toEqual(['page 2 by 10']);
    await flushPromises();

    list.page.value = 3;
    await flushPromises();
    expect(wrapper.text()).toBe('page 3 by 10');
    expect(list.meta.value?.current_page).toBe(3);
    expect(pagings(request)).toEqual([
      { page: 1, per_page: 10 },
      { page: 2, per_page: 10 },
      { page: 3, per_page: 10 },
    ]);
  });

  it('goes to page 1 with one request for another page size, written to the caller’s ref', async () => {
    const request = answers();
    const perPage = ref(20);
    const { list } = await mountList(request, { perPage });
    await list.goTo(3);

    list.perPage.value = 50;
    await flushPromises();

    expect(perPage.value).toBe(50);
    expect(list.page.value).toBe(1);
    expect(pagings(request)).toEqual([
      { page: 1, per_page: 20 },
      { page: 3, per_page: 20 },
      { page: 1, per_page: 50 },
    ]);
  });

  it('goes to page 1 with one request for a change the caller names, from page 1 too', async () => {
    const request = answers();
    const sort = ref('name');
    const { list } = await mountList(request, { watch: [sort] });
    await list.goTo(2);

    sort.value = 'date';
    await flushPromises();
    expect(list.page.value).toBe(1);
    expect(request).toHaveBeenCalledTimes(3);

    sort.value = 'name';
    await flushPromises();
    expect(request).toHaveBeenCalledTimes(4);
    expect(pagings(request).slice(2)).toEqual([
      { page: 1, per_page: 10 },
      { page: 1, per_page: 10 },
    ]);
  });

  it('sends one request when the page and a named change come together', async () => {
    const request = answers();
    const sort = ref('name');
    const { list } = await mountList(request, { watch: [sort] });

    list.page.value = 4;
    sort.value = 'date';
    await flushPromises();

    expect(list.page.value).toBe(1);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('loads the page the caller holds for a named change, and hands them a page past the last one, with `correctPage`', async () => {
    const request = answers(5);
    const sort = ref('name');
    const page = ref(1);
    const correctPage = vi.fn((number: number) => {
      page.value = number;
    });
    const { list } = await mountList(request, {
      page,
      watch: [sort],
      correctPage,
    });

    page.value = 4;
    sort.value = 'date';
    await flushPromises();
    expect(list.rows.value).toEqual(['page 4 by 10']);
    expect(correctPage).not.toHaveBeenCalled();

    page.value = 9;
    sort.value = 'name';
    await flushPromises();
    expect(correctPage).toHaveBeenCalledExactlyOnceWith(5);
    expect(list.rows.value).toEqual(['page 5 by 10']);

    list.perPage.value = 20;
    await flushPromises();
    expect(page.value).toBe(1);
    expect(pagings(request)).toEqual([
      { page: 1, per_page: 10 },
      { page: 4, per_page: 10 },
      { page: 9, per_page: 10 },
      { page: 5, per_page: 10 },
      { page: 1, per_page: 20 },
    ]);
  });

  it('starts at the caller’s page and keeps it in their ref', async () => {
    const request = answers();
    const page: Ref<number> = ref(4);
    const { list } = await mountList(request, { page });
    expect(list.rows.value).toEqual(['page 4 by 10']);

    await list.goTo(2);
    expect(page.value).toBe(2);
  });

  it('drops a late answer and aborts its request', async () => {
    const { calls, request } = held();
    const { list } = await mountList(request);
    calls[0]!.answer();
    await flushPromises();

    const slow = list.goTo(2);
    const last = list.goTo(3);
    expect(calls[1]!.signal.aborted).toBe(true);

    calls[2]!.answer();
    await Promise.all([slow, last]);
    calls[1]!.answer();
    await flushPromises();

    expect(list.rows.value).toEqual(['page 3 by 10']);
    expect(list.page.value).toBe(3);
    expect(list.loading.value).toBe(false);
  });

  it('loads the last page when the current one no longer exists', async () => {
    let lastPage = 3;
    const request = vi.fn(async (paging: Paging) => answerOf(paging, lastPage));
    const { list } = await mountList(request);
    await list.goTo(3);

    lastPage = 2;
    await list.refresh();
    await flushPromises();

    expect(list.page.value).toBe(2);
    expect(list.rows.value).toEqual(['page 2 by 10']);
    expect(pagings(request).slice(2)).toEqual([
      { page: 3, per_page: 10 },
      { page: 2, per_page: 10 },
    ]);
  });

  it('keeps the rows while a page loads and when it fails, and clears the error on the next answer', async () => {
    const { calls, request } = held();
    const { list } = await mountList(request);
    expect(list.loaded.value).toBe(false);
    expect(list.loading.value).toBe(true);
    calls[0]!.answer();
    await flushPromises();
    expect(list.loaded.value).toBe(true);

    const failed = list.goTo(2);
    await nextTick();
    expect(list.loading.value).toBe(true);
    expect(list.rows.value).toEqual(['page 1 by 10']);

    calls[1]!.fail(fetchError(403, { message: 'Not yours.' }));
    await failed;
    expect(list.loading.value).toBe(false);
    expect(list.rows.value).toEqual(['page 1 by 10']);
    expect(list.errorData.value?.message).toBe('Not yours.');

    const retried = list.refresh();
    calls[2]!.answer();
    await retried;
    expect(list.errorData.value).toBeUndefined();
    expect(list.rows.value).toEqual(['page 2 by 10']);
  });

  it('counts a failed first request as loaded, without rows', async () => {
    const { list } = await mountList(async () => {
      throw fetchError(500, { message: 'Server error' });
    });

    expect(list.loaded.value).toBe(true);
    expect(list.rows.value).toEqual([]);
    expect(list.errorData.value?.message).toBe('Server error');
  });

  it('sends nothing until it is enabled', async () => {
    const request = answers();
    const ready = ref(false);
    const { list } = await mountList(request, {
      enabled: ready,
      watch: [ready],
    });
    expect(request).not.toHaveBeenCalled();
    expect(list.loaded.value).toBe(false);

    ready.value = true;
    await flushPromises();
    expect(list.rows.value).toEqual(['page 1 by 10']);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('keeps the page a disabled list starts at, once it is enabled', async () => {
    const request = answers();
    const ready = ref(false);
    const page = ref(4);
    await mountList(request, { page, enabled: ready, watch: [ready] });

    ready.value = true;
    await flushPromises();

    expect(page.value).toBe(4);
    expect(pagings(request)).toEqual([{ page: 4, per_page: 10 }]);
  });

  it('turns the page with a named getter that returns a new array each time', async () => {
    const request = answers();
    const selected = ref(['A']);
    const { list } = await mountList(request, {
      watch: [() => [...selected.value]],
    });

    await list.goTo(2);
    await flushPromises();
    expect(list.page.value).toBe(2);
    expect(request).toHaveBeenCalledTimes(2);

    selected.value = ['A', 'AA'];
    await flushPromises();
    expect(list.page.value).toBe(1);
    expect(request).toHaveBeenCalledTimes(3);
  });

  it('takes the page from the server’s answer, which may be the last one', async () => {
    const nuxtApp = useNuxtApp();
    const request = answers();
    const page = ref(9);
    nuxtApp.payload.data[`test-list-${lists + 1}`] = answerOf({
      page: 5,
      per_page: 10,
    });
    nuxtApp.isHydrating = true;
    let list!: Awaited<ReturnType<typeof mountList>>['list'];
    try {
      ({ list } = await mountList(request, { page }));
    } finally {
      nuxtApp.isHydrating = false;
    }

    expect(page.value).toBe(5);
    expect(list.rows.value).toEqual(['page 5 by 10']);
    expect(request).not.toHaveBeenCalled();
  });
});
