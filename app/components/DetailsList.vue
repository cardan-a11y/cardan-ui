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
 * - `font-size`: the size of the list, `xxs` to `xl` (`md` by default). In
 *   columns a term has the size and weight of its value; stacked it is one
 *   step smaller, medium and `--color-grey-text`, so the list sits on a
 *   neutral surface (the page, a card, a dialog), never on a coloured tint
 * - `term-color`: the colour of a term beside its value (in columns, or an
 *   icon-only term), `text` (the default) or `grey`
 * - `columns-from`: the list width from which it is two columns, `24em` by
 *   default; `20em` (320px at `md`) for two lists side by side in a card
 *   that must keep their terms beside the values on a laptop
 * - `fit`: the list is as wide as its longest pair, at most its container,
 *   and never becomes columns: for a short list in a block that is as wide
 *   as its content, such as icon rows in a footer. Without it the list is a
 *   size container, which adds no width to such a block
 *
 * A project sets the space between the pairs with `--details-list-gap`
 * (`var(--flow-lg)`) and between the columns with `--details-list-column-gap`
 * (`var(--flow-xl)`) in its `main.css`. `--details-list-term-column` is the
 * term column's track in columns (`fit-content(40%)`), set on a class of the
 * project's own on the list: `fit-content(60%)` for terms that must stay on
 * one line, a fixed `65%` for lists that must share one value edge.
 * `--details-list-columns` replaces both tracks, such as
 * `auto minmax(0, 1fr) auto minmax(0, 1fr)` for two halves of pairs in one
 * list, with `--details-item-column` (`1 / -1`) on a class of each item:
 * `1 / 3` or `3 / 5`. A value spans every track after its term.
 */
import type { StyleValue } from 'vue';

type DetailsFontSize = Extract<
  FontSize,
  'xxs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl'
>;

const {
  fontSize = 'md',
  termColor = 'text',
  columnsFrom = '24em',
  fit = false,
} = defineProps<{
  fontSize?: DetailsFontSize;
  termColor?: 'text' | 'grey';
  columnsFrom?: '20em' | '24em';
  fit?: boolean;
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
    '--details-list-term-color': `var(--color-${termColor === 'grey' ? 'grey-text' : 'text'})`,
  };
});
</script>

<template>
  <dl
    :class="[
      'cardan-details-list',
      {
        'cardan-details-list--columns-20em': columnsFrom === '20em',
        'cardan-details-list--fit': fit,
      },
    ]"
    :style
  >
    <slot />
  </dl>
</template>

<style>
/* Not inherited, so a DetailsList inside a value keeps its own columns */
@property --details-list-columns {
  syntax: '*';
  inherits: false;
}

@property --details-item-column {
  syntax: '*';
  inherits: false;
}

.cardan-details-list {
  container: cardan-details-list / inline-size;
  display: grid;
  grid-template-columns: var(
    --details-list-columns,
    var(--details-list-term-column, fit-content(40%)) minmax(0, 1fr)
  );
  grid-auto-flow: row dense;
  gap: var(--details-list-gap, var(--flow-lg))
    var(--details-list-column-gap, var(--flow-xl));
  inline-size: 100%;
  margin: 0;
  font-size: var(--details-list-font-size);

  > .cardan-details-item {
    grid-column: var(--details-item-column, 1 / -1);
  }

  &.cardan-details-list--fit {
    container-type: normal;
    grid-template-columns: minmax(0, 1fr);
    inline-size: fit-content;
    max-inline-size: 100%;
  }

  /* A copy of the 24em rule: a container query cannot read a custom property */
  @container cardan-details-list (width >= 20em) {
    &.cardan-details-list--columns-20em:not(.cardan-details-list--fit)
      > .cardan-details-item {
      grid-template-columns: subgrid;
      column-gap: normal;
      align-items: baseline;

      > .cardan-details-item-term {
        grid-column: 1;
        color: var(--details-list-term-color);
        font-size: inherit;
        font-weight: inherit;
      }

      > .cardan-details-item-value {
        grid-column: 2 / -1;
      }
    }
  }

  @container cardan-details-list (width >= 24em) {
    &:not(.cardan-details-list--fit) > .cardan-details-item {
      grid-template-columns: subgrid;
      column-gap: normal;
      align-items: baseline;

      > .cardan-details-item-term {
        grid-column: 1;
        color: var(--details-list-term-color);
        font-size: inherit;
        font-weight: inherit;
      }

      > .cardan-details-item-value {
        grid-column: 2 / -1;
      }
    }
  }
}
</style>
