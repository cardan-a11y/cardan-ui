<script setup lang="ts">
/**
 * One row of a RowList: an `li`. Its parts (a title, a Chip, a figure, a
 * button) sit side by side, the first at the start and the last at the end,
 * and wrap under each other where the row is too narrow; a row whose parts
 * stack takes one element of its own that lays them out. A long text wraps
 * anywhere.
 */
defineSlots<{
  default?: () => unknown;
}>();
</script>

<template>
  <li class="cardan-row-list-item">
    <slot />
  </li>
</template>

<style>
.cardan-row-list-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--row-list-gap, var(--space-sm) var(--space-xl));
  min-inline-size: 0;
  padding-block: var(--row-list-padding, var(--space-sm));
  overflow-wrap: anywhere;
}
</style>
