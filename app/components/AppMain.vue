<script setup lang="ts">
/**
 * The page's `<main>`, in AppShell, past the header and the navigation: named,
 * and the skip link's target (`id="main"`, `tabindex="-1"`, without a focus
 * ring) until an element in it takes that over with `useSkipTarget()`, and
 * again once that element's component is gone, also while the element itself
 * still leaves in a transition.
 */
const claims = ref(0);
provide(skipTargetClaimsKey, claims);

const isTarget = computed(() => claims.value === 0);
const mainRef = useTemplateRef<HTMLElement>('main');

// A claimed element still leaving in a transition gives the id up as AppMain
// takes it back, in the same step
watch(
  isTarget,
  (now) => {
    if (!now) return;
    for (const element of mainRef.value?.querySelectorAll('[id="main"]') ??
      []) {
      element.removeAttribute('id');
      element.removeAttribute('tabindex');
    }
  },
  { flush: 'sync' },
);

if (import.meta.dev || import.meta.test) {
  watch(
    claims,
    () => {
      if (document.querySelectorAll('[id="main"]').length > 1) {
        console.warn(
          '[AppMain] more than one element is the skip link target: one useSkipTarget() at a time',
        );
      }
    },
    { flush: 'post' },
  );
}
</script>

<template>
  <main
    :id="isTarget ? 'main' : undefined"
    ref="main"
    :tabindex="isTarget ? -1 : undefined"
    :aria-label="$t('aria.main-content')"
  >
    <slot />
  </main>
</template>
