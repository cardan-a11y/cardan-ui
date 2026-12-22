import type { MaybeRefOrGetter } from 'vue';

let lists = 0;

/**
 * `usePagedList()` for a table on one of `cardanAuth.endpoints`: fetched in
 * the browser with the session's client, without holding a navigation, each
 * filter as `filter[<key>]` in the query. Nothing is sent while the endpoint
 * is `undefined`.
 */
export function useEndpointList<T>(
  endpoint: MaybeRefOrGetter<string | undefined>,
  filters: MaybeRefOrGetter<Record<string, string | undefined>> = {},
) {
  const { client } = useAuth();

  const filterQuery = computed(() =>
    Object.fromEntries(
      Object.entries(toValue(filters))
        .filter(([, value]) => value)
        .map(([key, value]) => [`filter[${key}]`, value]),
    ),
  );

  return useLayerPagedList<T>(
    `cardan-auth:list-${++lists}`,
    (paging) =>
      client(toValue(endpoint)!, {
        query: { ...paging, ...filterQuery.value },
      }),
    {
      watch: [() => toValue(endpoint), () => JSON.stringify(filterQuery.value)],
      enabled: () => !!toValue(endpoint),
      lazy: true,
      server: false,
    },
  );
}
