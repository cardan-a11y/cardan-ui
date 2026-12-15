<script setup lang="ts">
/**
 * The title row of a page: its `h1` from `title` or the `title` slot, with an
 * optional decorative `icon` before it, the page's actions beside it.
 *
 * - `before` slot: a line above the title, such as a status or a way back
 * - default slot: the description under the title, `--flow-md` below it,
 *   grey, at most 67ch
 * - `actions` slot: to the right of the title, on its top edge, in a
 *   ButtonGroup; under the title when the row has no room
 * - `font-size`: the title's size, `xxl` by default; the icon follows it
 * - `divider`: a line under the header
 * - `focusable`: `tabindex="-1"` on the `h1`, for a page that moves focus to
 *   its title; `focus()` does so
 *
 * Attributes reach the `h1` (an `id`, `lang` for a title in another language,
 * `aria-live` for a title that counts results), `class` and `style` the
 * wrapper. The `h1` has no margin and what follows the header no top margin:
 * the header owns the space under it,
 * `--page-header-gap` (`var(--flow-xl)` by default). A heading here is
 * interface, not running text in a Prose.
 *
 * A project sets the title's weight in its `main.css`,
 * `--page-header-font-weight` (`var(--font-weight-bold)`).
 */
import type { StyleValue } from 'vue';

defineOptions({ inheritAttrs: false });

const {
  title = undefined,
  icon = undefined,
  fontSize = 'xxl',
  divider = false,
  focusable = false,
} = defineProps<{
  title?: string;
  icon?: string;
  fontSize?: FontSize;
  divider?: boolean;
  focusable?: boolean;
}>();

defineSlots<{
  default?: () => unknown;
  before?: () => unknown;
  title?: () => unknown;
  actions?: () => unknown;
}>();

const { attrs, controlAttrs } = useControlAttrs();
const heading = useTemplateRef<HTMLHeadingElement>('heading');

defineExpose({ focus: () => heading.value?.focus() });
</script>

<template>
  <div
    :class="[
      'cardan-page-header',
      { 'cardan-page-header--divider': divider },
      attrs.class,
    ]"
    :style="[
      { '--page-header-font-size': `var(--font-size-${fontSize})` },
      attrs.style as StyleValue,
    ]"
  >
    <div v-if="$slots.before" class="cardan-page-header-before">
      <slot name="before" />
    </div>

    <div class="cardan-page-header-row">
      <div class="cardan-page-header-block">
        <div class="cardan-page-header-title-line">
          <span v-if="icon" class="cardan-page-header-icon">
            <Icon :name="icon" />
          </span>

          <h1
            ref="heading"
            v-bind="controlAttrs()"
            :tabindex="focusable ? -1 : undefined"
            class="cardan-page-header-title"
          >
            <slot name="title">{{ title }}</slot>
          </h1>
        </div>

        <div v-if="$slots.default" class="cardan-page-header-description">
          <slot />
        </div>
      </div>

      <ButtonGroup v-if="$slots.actions" class="cardan-page-header-actions">
        <slot name="actions" />
      </ButtonGroup>
    </div>
  </div>
</template>

<style>
/* Without specificity: a project's own margin wins in any stylesheet order */
:where(.cardan-page-header) {
  margin-block-end: var(--page-header-gap, var(--flow-xl));
}

:where(.cardan-page-header + *) {
  margin-block-start: 0;
}

.cardan-page-header {
  &.cardan-page-header--divider {
    padding-block-end: var(--page-header-gap, var(--flow-xl));
    border-block-end: 1px solid var(--color-grey-light);
  }

  .cardan-page-header-before {
    margin-block-end: var(--flow-md);
  }

  .cardan-page-header-before,
  .cardan-page-header-description {
    > :first-child {
      margin-block-start: 0;
    }

    > :last-child {
      margin-block-end: 0;
    }
  }

  .cardan-page-header-row {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--size-xs) var(--size-sm);
  }

  .cardan-page-header-block {
    flex: 1 1 20rem;
    min-inline-size: 0;
  }

  .cardan-page-header-title-line {
    display: flex;
    align-items: flex-start;
  }

  .cardan-page-header-icon,
  .cardan-page-header-title {
    font-size: var(--page-header-font-size);
    line-height: var(--line-height-heading);
  }

  .cardan-page-header-icon {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    min-block-size: 1lh;
    margin-inline-end: var(--flow-md);
  }

  .cardan-page-header-title {
    min-inline-size: 0;
    margin-block: 0;
    font-weight: var(--page-header-font-weight, var(--font-weight-bold));
    overflow-wrap: anywhere;

    &[tabindex='-1']:focus {
      outline: 1px solid transparent;
    }
  }

  .cardan-page-header-description {
    max-inline-size: 67ch;
    margin-block-start: var(--flow-md);
    color: var(--color-grey-text);
  }
}
</style>
