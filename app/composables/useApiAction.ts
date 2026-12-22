/**
 * The steps around one call that changes something, such as a save: `loading`
 * while it runs, `errorData` for its ErrorMessage (cleared when the next run
 * starts), a toast after a success and, with `errorToast`, after a failure.
 * One per action: a `run()` while the last one still runs is refused, without
 * a request.
 *
 * @example
 * const { run, loading, errorData } = useApiAction();
 * const result = await run(() => client(url, { method: 'PATCH', body }), {
 *   success: t('toasts.saved'),
 *   onError: () => { value.value = previous; },
 * });
 * if (result.ok) await navigateTo('/');
 */
export function useApiAction() {
  const loading = ref(false);
  const { errorData, handleError } = useErrorMessage();
  const { createToast, hideToast } = useToast();
  const { $i18n } = useNuxtApp();
  let toastId: string | undefined;

  function showToast(toast: Toast) {
    toastId = createToast(toast);
  }

  function errorToast(): Toast {
    const { t } = $i18n;
    const [message] = apiErrorMessages(errorData.value);
    if (message) {
      return { color: 'red', label: message, lang: errorData.value?.language };
    }
    const key = errorData.value?.offline ? 'error.offline' : 'error.general';
    return { color: 'red', label: t(key) };
  }

  async function run<T>(
    call: () => Promise<T>,
    options: ApiActionOptions<T> = {},
  ): Promise<ApiActionResult<T>> {
    if (loading.value) return { ok: false };

    loading.value = true;
    errorData.value = undefined;
    if (toastId) hideToast(toastId);
    toastId = undefined;

    try {
      const data = await call();
      const { success } = options;
      const label = typeof success === 'function' ? success(data) : success;
      if (label) showToast({ color: 'green', label });

      return { ok: true, data };
    } catch (error) {
      handleError(error);
      options.onError?.(error);
      if (options.errorToast && !isCancelled(error)) showToast(errorToast());

      return { ok: false, error };
    } finally {
      loading.value = false;
    }
  }

  return { run, loading: readonly(loading), errorData };
}
