<script setup lang="ts">
/**
 * A list of labels with their values, as a `dl` of DetailsItem children.
 * There is no layout prop: each pair is stacked (the term above the value)
 * and the list becomes two columns, terms lined up, once the list is 20em
 * wide, in its own font size. It takes the full width of its container.
 * An icon-only term (DetailsItem `icon` with `term-hidden`) never stacks: its
 * icon stays beside the value. A term with several `values` stands beside the
 * first; the values are under each other.
 *
 * - `font-size`: the size of the values, `xxs` to `xl` (`md` by default); the terms are one
 *   step smaller, in `--color-grey-text`, so the list sits on a neutral
 *   surface (the page, a card, a dialog), never on a coloured tint
 *
 * A project sets the space between the pairs with `--details-list-gap`
 * (`var(--flow-lg)`) and between the columns with `--details-list-column-gap`
 * (`var(--flow-xl)`) in its `main.css`.
 */
import type { StyleValue } from 'vue';

type DetailsFontSize = Extract<
  FontSize,
  'xxs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl'
>;

const { fontSize = 'md' } = defineProps<{
  fontSize?: DetailsFontSize;
}>();

defineSlots<{
  default?: () => unknown;
}>();

const sizes: DetailsFontSize[] = ['xxs', 'xs', 'sm', 'md', 'lg', 'xl'];

const style = computed<StyleValue>(() => {
  const termSize = sizes[Math.max(sizes.indexOf(fontSize) - 1, 0)];
  return {
    '--details-list-font-size': `var(--font-size-${fontSize})`,
    '--details-list-term-font-size': `var(--font-size-${termSize})`,
  };
});
</script>

<template>
  <dl class="cardan-details-list" :style>
    <slot />
  </dl>
</template>

<style>
.cardan-details-list {
  container: cardan-details-list / inline-size;
  display: grid;
  grid-template-columns: fit-content(40%) minmax(0, 1fr);
  gap: var(--details-list-gap, var(--flow-lg))
    var(--details-list-column-gap, var(--flow-xl));
  inline-size: 100%;
  margin: 0;
  font-size: var(--details-list-font-size);

  > .cardan-details-item {
    grid-column: 1 / -1;
  }

  @container cardan-details-list (width >= 20em) {
    > .cardan-details-item {
      grid-template-columns: subgrid;
      column-gap: normal;
      align-items: baseline;

      > .cardan-details-item-term {
        grid-column: 1;
      }

      > .cardan-details-item-value {
        grid-column: 2;
      }
    }
  }
}
</style>
