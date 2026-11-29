import type { MaybeRefOrGetter } from 'vue';

/**
 * Makes an element in AppMain the skip link's target while `active`, in place
 * of AppMain itself: a page's content after something that repeats at the top
 * of the pages (tabs, breadcrumbs). Bind the attributes it returns. One claim
 * at a time.
 *
 * ```vue
 * <script setup>
 * const skipTarget = useSkipTarget();
 * </script>
 *
 * <template>
 *   <Tabs … />
 *   <div v-bind="skipTarget">…</div>
 * </template>
 * ```
 */
export function useSkipTarget(active: MaybeRefOrGetter<boolean> = true) {
  const claims = inject(skipTargetClaimsKey, null);
  const isActive = computed(() => toValue(active));

  if (claims) {
    let counted = false;

    watch(
      isActive,
      (now) => {
        if (now === counted) return;
        counted = now;
        claims.value += now ? 1 : -1;
      },
      { immediate: true },
    );
    onScopeDispose(() => {
      if (counted) claims.value--;
    });
  }

  return computed(() =>
    isActive.value ? { id: 'main', tabindex: -1 } : {},
  );
}
