/**
 * The `custom-error` of a field component: an error the browser cannot find,
 * such as one from the server. It shows and describes the field like its own
 * error, without holding the form back, until `clearCustomError()` on a new
 * value; when the prop changes and at each valid submit of the field's Form it
 * shows again while the prop holds text. So a page sets or clears the error in
 * its submit handler, or clears it before the request: an error left in the
 * prop from the attempt before shows again at the valid submit. `invalid`: whether the
 * field's own error applies; `exempt`: the browser does not check the control
 * (disabled or read-only), so its own error never applies; `errorShown`: while
 * either error shows.
 */
export function useCustomError(
  customError: () => string | undefined,
  {
    invalid,
    showInvalid = () => false,
    exempt = () => false,
  }: {
    invalid: () => boolean | undefined;
    showInvalid?: () => boolean | undefined;
    exempt?: () => boolean | undefined;
  },
) {
  const formShowInvalid = inject(formShowInvalidKey, ref(false));
  const formSubmitCount = inject(formSubmitCountKey, ref(0));
  const customErrorActive = ref(false);

  function applyCustomError() {
    customErrorActive.value = !!customError();
  }

  function clearCustomError() {
    customErrorActive.value = false;
  }

  onMounted(applyCustomError);
  watch([customError, formSubmitCount], applyCustomError, { flush: 'post' });

  const errorShown = computed(
    () =>
      customErrorActive.value ||
      ((showInvalid() || formShowInvalid.value) && !exempt() && invalid()),
  );

  return { customErrorActive, clearCustomError, errorShown };
}
