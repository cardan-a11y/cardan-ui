import type { MaybeRefOrGetter } from 'vue';

/**
 * For navigation that repeats at the top of the pages (breadcrumbs, a page's
 * tabs): the skip link has to land past it (WCAG 2.4.1). Bind the attribute
 * it returns to the element; `skipLinkLanding()` in test/browser/helpers.ts
 * finds it by that. In development and tests it warns when the element is
 * inside the skip link's target once it has rendered: the content after it
 * then goes in a SkipTarget.
 *
 * ```vue
 * <script setup>
 * const nav = useTemplateRef('nav');
 * const skipPast = useSkipPast(nav, 'TheBreadcrumbs');
 * </script>
 *
 * <template>
 *   <nav ref="nav" v-bind="skipPast">…</nav>
 * </template>
 * ```
 */
export function useSkipPast(
  element: MaybeRefOrGetter<HTMLElement | null | undefined>,
  name: string,
  active: MaybeRefOrGetter<boolean> = true,
) {
  if (import.meta.client && (import.meta.dev || import.meta.test)) {
    let isGone = false;
    onScopeDispose(() => (isGone = true));

    watch(
      () => (toValue(active) ? toValue(element) : null),
      async (rendered) => {
        if (!rendered) return;
        // A SkipTarget after it claims the target as it mounts
        await nextTick();
        // Not while it leaves in a transition, its page's claim gone
        if (isGone || !rendered.isConnected) return;

        if (document.getElementById('main')?.contains(rendered)) {
          console.warn(
            `[${name}] is inside the skip link's target, so the skip link does not pass it: put the content after it in a <SkipTarget>`,
          );
        }
      },
      { flush: 'post', immediate: true },
    );
  }

  return computed(() => (toValue(active) ? { 'data-skip-past': '' } : {}));
}
