<script setup lang="ts">
/**
 * A wrapping row of buttons, such as a form's or a dialog's actions. It is a
 * `group` only when it has a name (`aria-label` or `aria-labelledby`), since
 * an unnamed group tells a screen reader nothing.
 *
 * - `align`: `start` (default), `end`, or `between` (the first and last
 *   button at the edges)
 * - `grow`: the buttons share the width, as in a dialog
 * - `stack`: in a container narrower than 30rem the buttons go full width,
 *   one under the other; a stacked group takes its container's full width
 *
 * A project sets the gap in its `main.css` with `--button-group-gap`
 * (`var(--size-xs)` by default). It sets no outer margin of its own: a class
 * of its own on the component sets `margin`, such as `--flow-xxl` under text.
 */
const {
  align = 'start',
  grow = false,
  stack = false,
} = defineProps<{
  align?: 'start' | 'end' | 'between';
  grow?: boolean;
  stack?: boolean;
}>();

defineSlots<{
  default?: () => unknown;
}>();
</script>

<template>
  <div
    :class="[
      'cardan-button-group',
      align !== 'start' && `cardan-button-group--${align}`,
      {
        'cardan-button-group--grow': grow,
        'cardan-button-group--stack': stack,
      },
    ]"
    :role="
      $attrs['aria-label'] || $attrs['aria-labelledby'] ? 'group' : undefined
    "
  >
    <slot />
  </div>
</template>

<style>
.cardan-button-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--button-group-gap, var(--size-xs));

  &.cardan-button-group--end {
    justify-content: flex-end;
  }

  &.cardan-button-group--between {
    justify-content: space-between;
  }

  &.cardan-button-group--grow > * {
    flex-grow: 1;
  }

  &.cardan-button-group--stack {
    container: cardan-button-group / inline-size;
    inline-size: 100%;

    @container cardan-button-group (width < 30rem) {
      > * {
        flex-basis: 100%;
      }
    }
  }
}
</style>
