<script setup lang="ts">
/**
 * A centred part of a page that turned AppMain's content box off (the route's
 * `fullWidth` meta): as wide as the content of a `contained` AppMain, with the
 * same `--content-max-width` and `--main-padding-inline`, so it lines up with
 * the other pages. The full-width parts between stand outside it; it sets no
 * block padding.
 *
 * ```vue
 * <section class="hero">
 *   <PageContainer>…</PageContainer>
 * </section>
 *
 * <PageContainer as="section">…</PageContainer>
 * ```
 */
const { as = 'div' } = defineProps<{
  /** The element it renders. */
  as?: string;
}>();
</script>

<template>
  <component :is="as" class="page-container">
    <slot />
  </component>
</template>

<style>
.page-container {
  padding-inline: max(
    var(--main-padding-inline),
    (100% - var(--content-max-width)) / 2
  );
}

.app-shell--centered > .app-main .page-container {
  padding-inline: max(0px, (100% - var(--content-max-width)) / 2);
}
</style>
