import type { ComputedRef, WritableComputedRef } from 'vue';
import type { LocationQueryRaw } from 'vue-router';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each parameter has a value type of its own
type QuerySchema = Record<string, QueryParam<any>>;
type QueryValues<S extends QuerySchema> = {
  -readonly [K in keyof S]: S[K]['default'];
};

const PAGE = 'page';

/**
 * A list's filters and page number in the address's query, so its link can be
 * shared and Back returns to the filters before: `applied` is what the address
 * says, for the request; `draft` is what a form edits, and follows the address;
 * `apply()` and `reset()` write the draft as one history entry, on page 1. A
 * value equal to its default is left out. `paging` goes to `usePagedList()`.
 * The parameter `page` is the page number's.
 *
 * @example
 * const { draft, applied, apply, reset, paging } = useQueryFilters({
 *   status: queryParam.string(),
 *   categories: queryParam.list(),
 * });
 * const { rows, meta, page } = await usePagedList<Finding>(
 *   'findings',
 *   (paged) => client('/api/findings', { query: { ...paged, ...applied.value } }),
 *   paging,
 * );
 */
export function useQueryFilters<S extends QuerySchema>(schema: S) {
  const route = useRoute();
  const router = useRouter();
  const keys = Object.keys(schema) as (keyof S & string)[];

  function inAddress(key: string): string | undefined {
    const value = route.query[key];
    const first = Array.isArray(value) ? value[0] : value;
    return first === undefined ? undefined : (first ?? '');
  }

  const textOf = (key: keyof S, value: unknown) =>
    value == null ? '' : schema[key]!.serialize(value);

  function appliedText(key: keyof S & string): string {
    const text = inAddress(key);
    const { default: fallback, parse } = schema[key]!;
    return textOf(key, text === undefined ? fallback : parse(text));
  }

  const appliedTexts = computed(() => JSON.stringify(keys.map(appliedText)));

  const applied = computed(() => {
    const texts = JSON.parse(appliedTexts.value) as string[];
    return Object.fromEntries(
      keys.map((key, index) => [key, schema[key]!.parse(texts[index]!)]),
    );
  }) as ComputedRef<QueryValues<S>>;

  const copy = (value: unknown) => (Array.isArray(value) ? [...value] : value);
  const copyOf = (values: QueryValues<S>) =>
    Object.fromEntries(keys.map((key) => [key, copy(values[key])]));

  const draft: Record<string, unknown> = reactive(copyOf(applied.value));
  watch(applied, (values) => Object.assign(draft, copyOf(values)));

  function withPage(number: number): LocationQueryRaw {
    return { ...route.query, [PAGE]: number > 1 ? String(number) : undefined };
  }

  const page: WritableComputedRef<number> = computed({
    get: () => {
      const number = Number(inAddress(PAGE));
      return Number.isInteger(number) && number > 0 ? number : 1;
    },
    set: (number) => {
      router.push({ query: withPage(number) });
    },
  });

  /** Writes the draft to the address, on page 1, and answers whether that changed it */
  async function apply(): Promise<boolean> {
    const texts = keys.map((key) => textOf(key, draft[key]));
    const changed =
      JSON.stringify(texts) !== appliedTexts.value || page.value !== 1;

    const query: LocationQueryRaw = Object.fromEntries(
      Object.entries(route.query).filter(
        ([key]) => key !== PAGE && !(key in schema),
      ),
    );
    keys.forEach((key, index) => {
      const isDefault = texts[index] === textOf(key, schema[key]!.default);
      if (!isDefault) query[key] = texts[index];
    });

    await router.push({ query });
    return changed;
  }

  /** Puts every filter back to its default and applies that */
  function reset(): Promise<boolean> {
    const defaults = Object.fromEntries(
      keys.map((key) => [key, schema[key]!.default]),
    ) as QueryValues<S>;
    Object.assign(draft, copyOf(defaults));
    return apply();
  }

  return {
    applied,
    draft: draft as QueryValues<S>,
    page,
    apply,
    reset,
    /** The options of `usePagedList()` that make the address the page's owner */
    paging: {
      page,
      watch: [applied],
      correctPage: (number: number) => {
        if (import.meta.client)
          router.replace({ query: withPage(number), hash: route.hash });
      },
    },
  };
}
