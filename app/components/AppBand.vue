<script setup lang="ts">
/**
 * A bar under AppHeader that sticks with it (a preview notice, the customer a
 * partner works in), in AppShell's band area. While it sticks and has a
 * height, that height is `--app-header-sticky-below` on `:root`, so the scroll
 * padding, a sticky sidebar and SidebarLayout's sticky panel count it in (WCAG
 * 2.4.11); it is removed when the band is empty or gone. The content brings
 * its own landmark and name, such as a named `section`, and may render
 * nothing.
 */
import { useMediaQuery, useResizeObserver } from '@vueuse/core';

const STICKY_BELOW = '--app-header-sticky-below';

const bandRef = useTemplateRef<HTMLDivElement>('band');
const height = ref(0);
const sticksWithHeader = useMediaQuery(
  '(min-width: 360px) and (min-height: 480px)',
);

useResizeObserver(bandRef, ([entry]) => {
  height.value = entry?.borderBoxSize[0]?.blockSize ?? 0;
});

watch(
  () => (sticksWithHeader.value ? height.value : 0),
  (below) => {
    const root = document.documentElement.style;
    if (below) root.setProperty(STICKY_BELOW, `${below}px`);
    else root.removeProperty(STICKY_BELOW);
  },
);

onBeforeUnmount(() =>
  document.documentElement.style.removeProperty(STICKY_BELOW),
);
</script>

<template>
  <div ref="band" class="app-band">
    <slot />
  </div>
</template>

<style>
.app-band {
  min-inline-size: 0;

  @media (min-width: 360px) and (min-height: 480px) {
    position: sticky;
    /* Under the header (3), above the page's sticky parts (1) */
    z-index: 2;
    inset-block-start: calc(var(--app-header-height) + 1px);
  }
}
</style>
