import type { MaybeRef, MaybeRefOrGetter, Ref, WatchSource } from 'vue';

export type PagedListOptions = {
  /** The page, in a ref of the caller's own; one that starts at 1 by default */
  page?: Ref<number>;
  /** The page size, 10 by default; a ref of the caller's own is written too */
  perPage?: MaybeRef<number>;
  /** What else the request reads, such as a filter: a change loads page 1 */
  watch?: WatchSource[];
  /** Nothing is sent while `false`; name what it depends on in `watch` */
  enabled?: MaybeRefOrGetter<boolean>;
  /** `true` does not hold a navigation until the first page is in */
  lazy?: boolean;
  /** `false` loads the first page in the browser only */
  server?: boolean;
  /**
   * For a `page` that follows something of the caller's, such as the address
   * (`useQueryFilters()`): a change in `watch` loads the page it holds, and
   * the last page, when the one asked for is past it, comes here to be put
   * there in place of a write to `page`.
   */
  correctPage?: (page: number) => void;
};

type PagedAnswer<T> = { data?: T[]; meta?: PaginationMeta };

/**
 * A Laravel API's paged list, on `useAsyncData()` under `key`, for a table or
 * list with Pagination: a new `page` loads that page, a new `perPage` or a
 * change in `watch` loads page 1 (the current page while nothing was sent yet,
 * or with `correctPage`), each with one request. Only the last
 * request's answer counts, the rows stay while another page loads or when it
 * fails, and a page past the last one, such as after a delete, loads the last.
 *
 * @example
 * const { rows, meta, page, perPage, loading, errorData, refresh } =
 *   await usePagedList<Client>(
 *     'clients',
 *     (paging) => client('/api/clients', { query: { ...paging, sort: sort.value } }),
 *     { watch: [sort] },
 *   );
 */
export function usePagedList<T>(
  key: string,
  request: (
    paging: { page: number; per_page: number },
    options: { signal: AbortSignal },
  ) => Promise<PagedAnswer<T>>,
  options: PagedListOptions = {},
) {
  const page = options.page ?? ref(1);
  const perPage = ref(options.perPage ?? 10);
  let requested = page.value;

  function correct(number: number) {
    requested = number;
    if (options.correctPage) options.correctPage(number);
    else page.value = number;
  }

  const asyncData = useAsyncData<PagedAnswer<T>>(
    key,
    async (_, { signal }) => {
      const load = async (number: number) =>
        (await request(
          { page: number, per_page: perPage.value },
          { signal },
        )) ?? {};

      const answer = await load(requested);
      const lastPage = answer.meta?.last_page;
      const pastLastPage =
        !answer.data?.length && !!lastPage && requested > lastPage;
      if (!pastLastPage || signal.aborted) return answer;

      correct(lastPage);
      return load(lastPage);
    },
    {
      lazy: options.lazy,
      server: options.server,
      enabled: options.enabled,
    },
  );
  const { data, status, error, execute } = asyncData;

  function load(number: number): Promise<void> {
    requested = number;
    return execute();
  }

  function goTo(number: number): Promise<void> {
    page.value = number;
    return load(number);
  }

  // Answers the server's HTML came with, where the handler may have corrected the page
  const answeredPage = data.value?.meta?.current_page;
  if (answeredPage && answeredPage !== requested) correct(answeredPage);

  // Counted apart from the page: a page change must not run the caller's getters again
  const changes = ref(0);
  const sizeChanges = ref(0);
  watch(options.watch ?? [], () => changes.value++, { flush: 'sync' });
  watch(perPage, () => sizeChanges.value++, { flush: 'sync' });

  watch(
    [page, changes, sizeChanges],
    ([number, change, sizeChange], [, previousChange, previousSizeChange]) => {
      const nothingAsked = status.value === 'idle' && !answer.value;
      const resized = sizeChange !== previousSizeChange;
      const keepsPage = nothingAsked || (!!options.correctPage && !resized);

      if (change !== previousChange || resized) {
        if (keepsPage) load(number);
        else goTo(1);
      } else if (number !== requested) load(number);
    },
  );

  // A failed request empties `data`: the last answer stays
  const answer = computed<PagedAnswer<T> | undefined>(
    (previous) => data.value ?? previous,
  );
  const answered = computed<boolean>(
    (previous) =>
      !!previous ||
      !!answer.value ||
      status.value === 'success' ||
      status.value === 'error',
  );

  const list = {
    rows: computed(() => answer.value?.data ?? []),
    meta: computed(() => answer.value?.meta),
    page,
    perPage,
    /** Any request runs */
    loading: computed(() => status.value === 'pending'),
    /** The first answer is in, a failure included: Table's `skeleton` until then */
    loaded: answered,
    /** The last request's failure, as `useAsyncData()` gives it */
    error,
    /** The same failure for ErrorMessage */
    errorData: computed(() =>
      error.value ? extractApiError(error.value) : undefined,
    ),
    /** Loads a page and resolves once it is shown */
    goTo,
    /** Loads the current page again */
    refresh: () => load(page.value),
  };

  return Object.assign(
    asyncData.then(() => list),
    list,
  );
}

/**
 * `usePagedList` under a name no project uses. The auth layer calls this one: a
 * project's own `usePagedList` would shadow the layer's by name.
 */
export const useLayerPagedList = usePagedList;
