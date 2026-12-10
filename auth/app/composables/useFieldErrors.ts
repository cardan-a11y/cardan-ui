import type { Ref } from 'vue';

/**
 * A 422's messages split over a form: `errorFor(field)` for a field's
 * `custom-error` (`roles.0` belongs to `roles`), `formError` with the rest,
 * for ErrorMessage, and `firstField` for focus.
 */
export function useFieldErrors(
  errorData: Ref<ApiErrorData | undefined>,
  fields: () => readonly string[],
) {
  function fieldOf(key: string): string | undefined {
    const shown = fields();
    if (shown.includes(key)) return key;
    const base = key.replace(/\.\d+$/, '');
    return shown.includes(base) ? base : undefined;
  }

  const fieldErrors = computed(() => {
    const errors: Record<string, string> = {};
    for (const [key, messages] of Object.entries(
      errorData.value?.errors ?? {},
    )) {
      const field = fieldOf(key);
      if (field && messages[0] && !errors[field]) errors[field] = messages[0];
    }
    return errors;
  });

  const errorFor = (field: string) => fieldErrors.value[field];

  const formError = computed<ApiErrorData | null>(() => {
    const data = errorData.value;
    if (!data) return null;
    if (!data.errors) return data;
    const rest = Object.fromEntries(
      Object.entries(data.errors).filter(([key]) => !fieldOf(key)),
    );
    return Object.keys(rest).length ? { ...data, errors: rest } : null;
  });

  /** The first shown field with an error, in the order of `fields` */
  const firstField = computed(() =>
    fields().find((field) => fieldErrors.value[field]),
  );

  return { errorFor, formError, firstField };
}
