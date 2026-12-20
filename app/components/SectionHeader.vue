<script setup lang="ts">
/**
 * The title row of a section: an `h2` to `h6` from `level`, from `title` or
 * the `title` slot, with an optional decorative `icon` before it.
 *
 * - `level` picks the element, and the size follows it: `h2` `xl`, `h3`
 *   `lg`, `h4` and deeper `md`; `font-size` sets another
 * - `icon-size`: the icon's size, the title's when not set
 * - `before` slot: before the icon and the heading, on their line, outside
 *   the heading (an anchor link)
 * - default slot: the description under the heading, outside it,
 *   `--section-header-description-gap` below it (`var(--flow-md)`, as
 *   PageHeader's), at most 67ch, in the text's own colour
 * - `chip` slot: beside the heading, outside it, so it is not part of the
 *   heading's name
 * - `actions` slot: at the end of the row, in a ButtonGroup; under the
 *   heading when the row has no room: the title and the chip claim
 *   `--section-header-title-basis` (`15rem`) first; `auto` keeps the actions
 *   beside a short title as long as both fit (a sidebar card)
 * - `align-items`: `start` (default) puts the chip and the actions on the
 *   heading's top edge, `center` centres them on the heading; with a
 *   description the actions centre on the heading and the description together
 * - `focusable`: `tabindex="-1"` on the heading, for a page that moves focus
 *   to it; `focus()` does so
 *
 * Attributes reach the heading (an `id` for the section's
 * `aria-labelledby`), `class` and `style` the wrapper. The heading has no
 * margin and what follows the header no top margin: the header owns the
 * space under it, `--section-header-gap` (`var(--flow-lg)` by default,
 * `var(--flow-xl)` under a description). A project sets the title's weight in its `main.css`,
 * `--section-header-font-weight` (`var(--font-weight-bold)`).
 */
import type { StyleValue } from 'vue';

defineOptions({ inheritAttrs: false });

const {
  level,
  title = undefined,
  icon = undefined,
  fontSize = undefined,
  iconSize = undefined,
  alignItems = 'start',
  focusable = false,
} = defineProps<{
  level: 2 | 3 | 4 | 5 | 6;
  title?: string;
  icon?: string;
  fontSize?: FontSize;
  iconSize?: FontSize;
  alignItems?: 'start' | 'center';
  focusable?: boolean;
}>();

defineSlots<{
  default?: () => unknown;
  before?: () => unknown;
  title?: () => unknown;
  chip?: () => unknown;
  actions?: () => unknown;
}>();

const { attrs, controlAttrs } = useControlAttrs();
const heading = useTemplateRef<HTMLHeadingElement>('heading');

defineExpose({ focus: () => heading.value?.focus() });

const size = computed(
  () => fontSize ?? (level === 2 ? 'xl' : level === 3 ? 'lg' : 'md'),
);
</script>

<template>
  <div
    :class="[
      'cardan-section-header',
      { 'cardan-section-header--center': alignItems === 'center' },
      attrs.class,
    ]"
    :style="[
      {
        '--section-header-font-size': `var(--font-size-${size})`,
        '--section-header-icon-size':
          iconSize && `var(--font-size-${iconSize})`,
      },
      attrs.style as StyleValue,
    ]"
  >
    <div class="cardan-section-header-block">
      <div class="cardan-section-header-title-line">
        <div class="cardan-section-header-heading">
          <span v-if="$slots.before" class="cardan-section-header-before">
            <slot name="before" />
          </span>

          <span v-if="icon" class="cardan-section-header-icon">
            <Icon :name="icon" />
          </span>

          <component
            :is="`h${level}`"
            ref="heading"
            v-bind="controlAttrs()"
            :tabindex="focusable ? -1 : undefined"
            class="cardan-section-header-title"
          >
            <slot name="title">{{ title }}</slot>
          </component>
        </div>

        <span v-if="$slots.chip" class="cardan-section-header-chip">
          <slot name="chip" />
        </span>
      </div>

      <div v-if="$slots.default" class="cardan-section-header-description">
        <slot />
      </div>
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

:where(
  .cardan-section-header:has(
    > .cardan-section-header-block
      > .cardan-section-header-description:not(:empty)
  )
) {
  margin-block-end: var(--section-header-gap, var(--flow-xl));
}

:where(.cardan-section-header + *) {
  margin-block-start: 0;
}

.cardan-section-header {
  --section-header-line: max(
    calc(var(--line-height-heading) * var(--section-header-font-size)),
    var(--section-header-icon-size, 0px)
  );

  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-sm);

  &.cardan-section-header--center,
  &.cardan-section-header--center .cardan-section-header-title-line,
  &.cardan-section-header--center .cardan-section-header-heading {
    align-items: center;
  }

  .cardan-section-header-block {
    flex: 1 1 var(--section-header-title-basis, 15rem);
    min-inline-size: 0;
  }

  .cardan-section-header-title-line {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: calc(0.25 * var(--section-header-font-size))
      calc(0.5 * var(--section-header-font-size));
    min-inline-size: 0;
  }

  .cardan-section-header-heading {
    display: flex;
    align-items: flex-start;
    gap: calc(0.5 * var(--section-header-font-size));
    min-inline-size: 0;
  }

  .cardan-section-header-before,
  .cardan-section-header-icon,
  .cardan-section-header-chip {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    min-block-size: var(--section-header-line);
  }

  .cardan-section-header-icon {
    font-size: var(--section-header-icon-size, var(--section-header-font-size));
  }

  .cardan-section-header-title {
    min-inline-size: 0;
    margin-block: calc(
        (
            var(--section-header-line) - var(--line-height-heading) *
              var(--section-header-font-size)
          ) /
          2
      )
      0;
    font-size: var(--section-header-font-size);
    line-height: var(--line-height-heading);
    font-weight: var(--section-header-font-weight, var(--font-weight-bold));
    overflow-wrap: anywhere;

    &[tabindex='-1']:focus {
      outline: 1px solid transparent;
    }
  }

  &.cardan-section-header--center .cardan-section-header-title {
    margin-block: 0;
  }

  .cardan-section-header-description {
    max-inline-size: 67ch;
    margin-block-start: var(--section-header-description-gap, var(--flow-md));

    > :first-child {
      margin-block-start: 0;
    }

    > :last-child {
      margin-block-end: 0;
    }
  }
}
</style>
