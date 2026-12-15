<script setup lang="ts">
/**
 * One label with its value in a DetailsList: a `div` with a `dt` and a `dd`.
 * The term comes from `term` or the `term` slot, the value is the content: a
 * text, a Chip, a link, a DateTime or a button. A long value wraps anywhere.
 *
 * - `icon`: a decorative icon before the term
 * - `term-hidden`: the term only for screen readers, such as beside an icon
 *   that says it to the eye
 *
 * Outside a DetailsList (in a `dl` of a project's own, such as a grid of
 * several pairs per row) the pair stays stacked; its term is `sm`.
 */
const {
  term = undefined,
  icon = undefined,
  termHidden = false,
} = defineProps<{
  term?: string;
  icon?: string;
  termHidden?: boolean;
}>();

defineSlots<{
  term?: () => unknown;
  default?: () => unknown;
}>();
</script>

<template>
  <div class="cardan-details-item">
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

    <dd class="cardan-details-item-value">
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
  }

  .cardan-details-item-value {
    min-inline-size: 0;
    margin: 0;
    overflow-wrap: anywhere;
  }
}
</style>
