/**
 * Whether the layout's AppMain is `contained`: true unless the page's route
 * meta has `fullWidth`, and always while the error page shows, which renders
 * in the failed route's layout and so with that route's meta.
 *
 * `<AppMain :contained="contained">` with `const contained = usePageContained()`.
 */
export function usePageContained() {
  const route = useRoute();
  const error = useError();

  return computed(() => Boolean(error.value) || !route.meta.fullWidth);
}
