<script setup lang="ts">
import { Card } from '#components';

defineProps<{
  v: string;
  date: string;
}>();
</script>

<template>
  <Prose
    :as="Card"
    class="changelog-entry"
    :border-width="2"
    padding-block="clamp(var(--space-lg), 4vw, var(--space-xxl))"
    padding-inline="clamp(var(--space-md), 4vw, var(--space-xxl))"
    font-size="lg"
  >
    <h2 class="changelog-entry-title">Cardan UI {{ v }}</h2>

    <p class="changelog-entry-date">
      <DateTime :datetime="date" />
    </p>

    <slot />
  </Prose>
</template>

<style>
.changelog-entry {
  .changelog-entry-title {
    --prose-gap-heading: var(--flow-xs);

    font-size: var(--font-size-xxl);
  }

  .changelog-entry-date {
    color: var(--color-grey-text);
    font-size: var(--font-size-sm);
  }

  /* The slot's markup, which carries no classes */
  h3 {
    font-size: var(--font-size-xl);
  }

  ul > li::marker {
    color: var(--color-accent-graphic);
  }
}
</style>
