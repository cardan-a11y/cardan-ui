<script setup lang="ts">
/**
 * The page's `<main>`, in AppShell, past the header and the navigation: named,
 * and the skip link's target (`id="main"`, `tabindex="-1"`, without a focus
 * ring) until an element in it takes that over with `useSkipTarget()`.
 */
const claims = ref(0);
provide(skipTargetClaimsKey, claims);

const isTarget = computed(() => claims.value === 0);

if (import.meta.dev) {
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
    :tabindex="isTarget ? -1 : undefined"
    :aria-label="$t('aria.main-content')"
  >
    <slot />
  </main>
</template>
