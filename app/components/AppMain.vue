<script setup lang="ts">
/**
 * The page's `<main>`, in AppShell, past the header and the navigation: named,
 * and the skip link's target (`id="main"`, `tabindex="-1"`, without a focus
 * ring) until an element in it takes that over with `useSkipTarget()`, and
 * again once that element's component is gone, also while the element itself
 * still leaves in a transition. Its outline, drawn in forced colors only, lies
 * inside its edge (`outline-offset: -1px`), where no neighbour covers it.
 *
 * `contained` is the content box: the content centred at most
 * `--content-max-width` wide, `--main-padding-inline` beside it and
 * `--main-padding-block` (one or two values) above and below, as padding of
 * `<main>` itself, so the page needs no wrapper. In AppShell's `centered`
 * layout the shell's own edges are the inline padding, so it adds none. A
 * layout turns it off for a page with full-width parts, from the route's
 * `fullWidth` meta (`usePageContained()`, which keeps the box for an error on
 * that route), and that page wraps its centred parts in PageContainer.
 */
const { contained = false } = defineProps<{
  contained?: boolean;
}>();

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
    :class="['app-main', contained && 'app-main--contained']"
    :tabindex="isTarget ? -1 : undefined"
    :aria-label="$t('aria.main-content')"
  >
    <slot />
  </main>
</template>

<style>
.app-main {
  outline-offset: -1px;
}

.app-main--contained {
  padding-block: var(--main-padding-block);
  padding-inline: max(
    var(--main-padding-inline),
    (100% - var(--content-max-width)) / 2
  );
}

.app-shell--centered > .app-main--contained {
  padding-inline: max(0px, (100% - var(--content-max-width)) / 2);
}
</style>
