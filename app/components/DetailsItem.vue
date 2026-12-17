<script setup lang="ts" generic="T">
/**
 * One label with its value in a DetailsList: a `div` with a `dt` and a `dd`.
 * The term comes from `term` or the `term` slot, the value is the content: a
 * text, a Chip, a link, a DateTime or a button. A long value wraps anywhere.
 *
 * - `icon`: a decorative icon before the term
 * - `term-hidden`: the term only for screen readers, such as beside an icon
 *   that says it to the eye. With an `icon` there is no visible term to put
 *   above the value, so the icon sits beside it at every width, centred on its first line
 * - `values`: several values for one term, one `dd` each, in place of the
 *   content: each shown as text, or through the `value` slot (`{ value,
 *   index }`). An empty array renders no pair
 *
 * Outside a DetailsList (in a `dl` of a project's own, such as a grid of
 * several pairs per row) the pair stays stacked and its term is `sm` and
 * grey, unless its term is an icon only: that one stays beside the value,
 * in the text colour and size.
 */
const {
  term = undefined,
  icon = undefined,
  termHidden = false,
  values = undefined,
} = defineProps<{
  term?: string;
  icon?: string;
  termHidden?: boolean;
  values?: readonly T[];
}>();

defineSlots<{
  term?: () => unknown;
  default?: () => unknown;
  value?: (props: { value: T; index: number }) => unknown;
}>();

const slots = useSlots();

if ((import.meta.dev || import.meta.test) && values && slots.default) {
  console.warn(
    '[DetailsItem] `values` replaces the content: put each value in the `value` slot',
  );
}
</script>

<template>
  <div
    v-if="!values || values.length"
    :class="[
      'cardan-details-item',
      { 'cardan-details-item--icon-term': termHidden && icon },
    ]"
  >
    <dt
      :class="[
        'cardan-details-item-term',
        { visuallyhidden: termHidden && !icon },
      ]"
    >
      <Icon v-if="icon" :name="icon" class="cardan-details-item-icon" />
      <span :class="{ visuallyhidden: termHidden && icon }">
        <slot name="term">{{ term }}</slot>
      </span>
    </dt>

    <template v-if="values">
      <dd
        v-for="(value, index) in values"
        :key="index"
        class="cardan-details-item-value"
      >
        <slot name="value" :value :index>{{ value }}</slot>
      </dd>
    </template>
    <dd v-else class="cardan-details-item-value">
      <slot />
    </dd>
  </div>
</template>

<style>
.cardan-details-item {
  display: grid;
  align-content: start;
  row-gap: var(--flow-xxs);
  min-inline-size: 0;

  .cardan-details-item-term {
    display: flex;
    align-items: baseline;
    gap: var(--flow-sm);
    min-inline-size: 0;
    color: var(--color-grey-text);
    font-size: var(--details-list-term-font-size, var(--font-size-sm));
    font-weight: var(--font-weight-medium);
    overflow-wrap: anywhere;
  }

  .cardan-details-item-icon {
    flex-shrink: 0;
    align-self: center;
    font-size: larger;
  }

  .cardan-details-item-value {
    min-inline-size: 0;
    margin: 0;
    overflow-wrap: anywhere;
  }

  .cardan-details-item-value + .cardan-details-item-value {
    margin-block-start: calc(var(--flow-xs) - var(--flow-xxs));
  }
}

.cardan-details-item--icon-term {
  grid-template-columns: auto minmax(0, 1fr);
  column-gap: var(--flow-md);

  /* Deviation from the list's baseline alignment: an icon's baseline is its
     bottom edge, so the term is one line high with the icon centred in it */
  > .cardan-details-item-term,
  > .cardan-details-item-value {
    align-self: start;
  }

  > .cardan-details-item-term {
    align-items: center;
    block-size: 1lh;
    color: var(--details-list-term-color, var(--color-text));
    font-size: inherit;

    .cardan-details-item-icon {
      font-size: calc(
        var(--details-list-term-font-size, var(--font-size-sm)) * 1.2
      );
    }
  }

  > .cardan-details-item-value {
    grid-column: 2;
  }
}
</style>
