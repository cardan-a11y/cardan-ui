import type { MaybeRefOrGetter } from 'vue';

/**
 * Makes an element in AppMain the skip link's target while `active`, in place
 * of AppMain itself: a page's content after something that repeats at the top
 * of the pages (tabs, breadcrumbs). Bind the attributes it returns. One claim
 * at a time. It takes effect once the component has mounted, so before
 * hydration AppMain is the target.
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

  // AppMain renders its id before the page's setup runs: counted from the
  // mount, a claim leaves the server's HTML and the hydration one target
  const isMounted = ref(!claims || !getCurrentInstance());
  if (!isMounted.value) onMounted(() => (isMounted.value = true));
  const isClaiming = computed(() => isMounted.value && isActive.value);

  if (claims) {
    let counted = false;

    watch(
      isClaiming,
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

  return computed(() => (isClaiming.value ? { id: 'main', tabindex: -1 } : {}));
}
