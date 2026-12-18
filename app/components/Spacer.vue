<script setup lang="ts">
/**
 * An empty block as high as a step of the space scale, `--space-xxs`
 * (0.25rem) to `--space-xxxxl` (4rem); `lg`, 1.25rem, without `size`.
 */
const { size = 'lg' } = defineProps<{
  size?: SpaceSize;
}>();
</script>

<template>
  <span
    :class="['spacer', `spacer-size--${size}`]"
    :style="`--spacer-size: var(--space-${size})`"
  />
</template>

<style>
.spacer {
  display: block;
  height: var(--spacer-size);
}
</style>
