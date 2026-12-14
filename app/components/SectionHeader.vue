<script setup lang="ts">
/**
 * The title row of a section: an `h2` to `h6` from `level`, from `title` or
 * the `title` slot, with an optional decorative `icon` before it.
 *
 * - `level` picks the element, and the size follows it: `h2` `xl`, `h3`
 *   `lg`, `h4` and deeper `md`; `font-size` sets another
 * - `chip` slot: beside the heading, outside it, so it is not part of the
 *   heading's name
 * - `actions` slot: at the end of the row, on the heading's top edge, in a
 *   ButtonGroup; under the heading when the row has no room
 *
 * Attributes reach the heading (an `id` for the section's
 * `aria-labelledby`), `class` and `style` the wrapper. The heading has no
 * margin and what follows the header no top margin: the header owns the
 * space under it, `--section-header-gap` (`var(--flow-lg)` by default),
 * which a project sets in its `main.css`.
 */
import type { StyleValue } from 'vue';

defineOptions({ inheritAttrs: false });

const {
  level,
  title = undefined,
  icon = undefined,
  fontSize = undefined,
} = defineProps<{
  level: 2 | 3 | 4 | 5 | 6;
  title?: string;
  icon?: string;
  fontSize?: FontSize;
}>();

defineSlots<{
  title?: () => unknown;
  chip?: () => unknown;
  actions?: () => unknown;
}>();

const { attrs, controlAttrs } = useControlAttrs();

const size = computed(
  () => fontSize ?? (level === 2 ? 'xl' : level === 3 ? 'lg' : 'md'),
);
</script>

<template>
  <div
    :class="['cardan-section-header', attrs.class]"
    :style="[
      { '--section-header-font-size': `var(--font-size-${size})` },
      attrs.style as StyleValue,
    ]"
  >
    <div class="cardan-section-header-title-line">
      <div class="cardan-section-header-heading">
        <span v-if="icon" class="cardan-section-header-icon">
          <Icon :name="icon" />
        </span>

        <component
          :is="`h${level}`"
          v-bind="controlAttrs()"
          class="cardan-section-header-title"
        >
          <slot name="title">{{ title }}</slot>
        </component>
      </div>

      <span v-if="$slots.chip" class="cardan-section-header-chip">
        <slot name="chip" />
      </span>
    </div>

    <ButtonGroup v-if="$slots.actions" class="cardan-section-header-actions">
      <slot name="actions" />
    </ButtonGroup>
  </div>
</template>

<style>
/* Without specificity: a project's own margin wins in any stylesheet order */
:where(.cardan-section-header) {
  margin-block-end: var(--section-header-gap, var(--flow-lg));
}

:where(.cardan-section-header + *) {
  margin-block-start: 0;
}

.cardan-section-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--size-xs) var(--size-sm);

  .cardan-section-header-title-line {
    display: flex;
    flex: 1 1 15rem;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: var(--flow-xs) var(--flow-md);
    min-inline-size: 0;
    font-size: var(--section-header-font-size);
    line-height: var(--line-height-heading);
  }

  .cardan-section-header-heading {
    display: flex;
    align-items: flex-start;
    gap: var(--flow-md);
    min-inline-size: 0;
  }

  .cardan-section-header-icon,
  .cardan-section-header-chip {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    min-block-size: 1lh;
  }

  .cardan-section-header-title {
    min-inline-size: 0;
    margin-block: 0;
    font-size: inherit;
    overflow-wrap: anywhere;
  }
}
</style>
