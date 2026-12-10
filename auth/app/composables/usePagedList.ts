import type { MaybeRefOrGetter, Ref } from 'vue';

type PagedAnswer<T> = { data?: T[]; meta?: PaginationMeta };

/**
 * A Laravel API's paged list, for a table: loaded on mount, with `page` and
 * `per_page` and each filter as `filter[<key>]` in the query; a change of the
 * endpoint, a filter or `perPage` loads page 1 again. `loaded` turns true at
 * the first answer (the Table's skeleton until then), `loading` holds while
 * any request runs, and only the last request's answer is kept. Nothing is
 * sent while the endpoint is `undefined`.
 */
export function usePagedList<T>(
  endpoint: MaybeRefOrGetter<string | undefined>,
  filters: MaybeRefOrGetter<Record<string, string | undefined>> = {},
) {
  const { client } = useAuth();

  const page = ref(1);
  const perPage = ref(10);
  const rows = ref([]) as Ref<T[]>;
  const meta = ref<PaginationMeta>();
  const loaded = ref(false);
  const loading = ref(false);
  const error = ref<ApiErrorData>();

  const query = computed(() => {
    const query: Record<string, string | number> = {
      page: page.value,
      per_page: perPage.value,
    };
    for (const [key, value] of Object.entries(toValue(filters))) {
      if (value) query[`filter[${key}]`] = value;
    }
    return query;
  });

  let latest = 0;

  async function load(): Promise<void> {
    const url = toValue(endpoint);
    if (!url) return;

    const ticket = ++latest;
    loading.value = true;
    try {
      const answer = await client<PagedAnswer<T>>(url, { query: query.value });
      if (ticket !== latest) return;
      rows.value = answer?.data ?? [];
      meta.value = answer?.meta;
      error.value = undefined;
    } catch (failure) {
      if (ticket !== latest) return;
      error.value = extractApiError(failure);
    } finally {
      if (ticket === latest) {
        loading.value = false;
        loaded.value = true;
      }
    }

    const lastPage = meta.value?.last_page;
    const pastLastPage =
      !rows.value.length && lastPage && page.value > lastPage;
    if (pastLastPage) await goTo(lastPage);
  }

  function goTo(next: number) {
    page.value = next;
    return load();
  }

  watch(
    [() => toValue(endpoint), () => JSON.stringify(toValue(filters)), perPage],
    () => goTo(1),
  );

  onMounted(load);

  return {
    page: readonly(page),
    perPage,
    rows,
    meta,
    loaded: readonly(loaded),
    loading: readonly(loading),
    error,
    /** Loads a page and resolves once it is shown */
    goTo,
    /** Loads the current page again */
    refresh: load,
  };
}
