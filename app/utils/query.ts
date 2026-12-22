/** A value that `useQueryFilters()` keeps in a parameter of the address's query */
export type QueryParam<T> = {
  /** The value while the address has no such parameter; the address leaves it out */
  default: T;
  /** The value of the parameter's text; for `''` and text that is no value, the value for none */
  parse: (text: string) => T;
  /** The text of a value, which `parse()` turns back into it */
  serialize: (value: NonNullable<T>) => string;
};

/** The kinds of parameter a filter usually is; an object of your own with the same three fields is another */
export const queryParam = {
  string(fallback?: string): QueryParam<string | undefined> {
    return {
      default: fallback,
      parse: (text) => text || undefined,
      serialize: (value) => value,
    };
  },

  number(fallback?: number): QueryParam<number | undefined> {
    return {
      default: fallback,
      parse: (text) =>
        text.trim() && Number.isFinite(Number(text)) ? Number(text) : undefined,
      serialize: String,
    };
  },

  /** `true`, `false` or none: with a default, none is written as an empty parameter */
  boolean(fallback?: boolean): QueryParam<boolean | undefined> {
    return {
      default: fallback,
      parse: (text) =>
        text === 'true' ? true : text === 'false' ? false : undefined,
      serialize: String,
    };
  },

  /** Several values in one parameter, joined by commas: for slugs and ids, which hold none */
  list(): QueryParam<string[]> {
    return {
      default: [],
      parse: (text) => (text ? text.split(',') : []),
      serialize: (value) => value.join(','),
    };
  },
};
