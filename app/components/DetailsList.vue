<script setup lang="ts">
/**
 * A list of labels with their values, as a `dl` of DetailsItem children.
 * No prop forces a layout: each pair is stacked (the term above the value)
 * and the list becomes two columns, terms lined up, once the list is 24em
 * wide, in its own font size (384px at `md`).
 * It takes the full width of its container.
 * An icon-only term (DetailsItem `icon` with `term-hidden`) never stacks: its
 * icon stays beside the value. A term with several `values` stands beside the
 * first; the values are under each other.
 *
 * - `font-size`: the size of the values, `xxs` to `xl` (`md` by default); the terms are one
 *   step smaller, in `--color-grey-text`, so the list sits on a neutral
 *   surface (the page, a card, a dialog), never on a coloured tint
 * - `term-font-size`: the size of the terms, `xxs` to `xl`, for a list whose
 *   terms match its values (one step under `font-size` by default)
 * - `columns-from`: the list width from which it is two columns, `24em` by
 *   default; `20em` (320px at `md`) for two lists side by side in a card
 *   that must keep their terms beside the values on a laptop
 *
 * A project sets the space between the pairs with `--details-list-gap`
 * (`var(--flow-lg)`) and between the columns with `--details-list-column-gap`
 * (`var(--flow-xl)`) in its `main.css`. `--details-list-term-column` is the
 * term column's track in columns (`fit-content(40%)`), set on a class of the
 * project's own on the list: `fit-content(60%)` for terms that must stay on
 * one line, a fixed `60%` for lists that must share one value edge.
 */
import type { StyleValue } from 'vue';

type DetailsFontSize = Extract<
  FontSize,
  'xxs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl'
>;

const {
  fontSize = 'md',
  termFontSize = undefined,
  columnsFrom = '24em',
} = defineProps<{
  fontSize?: DetailsFontSize;
  termFontSize?: DetailsFontSize;
  columnsFrom?: '20em' | '24em';
}>();

defineSlots<{
  default?: () => unknown;
}>();

const sizes: DetailsFontSize[] = ['xxs', 'xs', 'sm', 'md', 'lg', 'xl'];

const style = computed<StyleValue>(() => {
  const termSize =
    termFontSize ?? sizes[Math.max(sizes.indexOf(fontSize) - 1, 0)];
  return {
    '--details-list-font-size': `var(--font-size-${fontSize})`,
    '--details-list-term-font-size': `var(--font-size-${termSize})`,
  };
});
</script>

<template>
  <dl
    :class="[
      'cardan-details-list',
      { 'cardan-details-list--columns-20em': columnsFrom === '20em' },
    ]"
    :style
  >
    <slot />
  </dl>
</template>

<style>
.cardan-details-list {
  container: cardan-details-list / inline-size;
  display: grid;
  grid-template-columns:
    var(--details-list-term-column, fit-content(40%))
    minmax(0, 1fr);
  gap: var(--details-list-gap, var(--flow-lg))
    var(--details-list-column-gap, var(--flow-xl));
  inline-size: 100%;
  margin: 0;
  font-size: var(--details-list-font-size);

  > .cardan-details-item {
    grid-column: 1 / -1;
  }

  /* A copy of the 24em rule: a container query cannot read a custom property */
  @container cardan-details-list (width >= 20em) {
    &.cardan-details-list--columns-20em > .cardan-details-item {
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

  @container cardan-details-list (width >= 24em) {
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
