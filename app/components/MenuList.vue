<script setup lang="ts">
/**
 * A navigation with a list of links and buttons (no menu roles); an item
 * with `items` is a list of its own in the same landmark, or a Popover in the
 * `topbar` variant; in an `inline` list `--menu-list-gap` is the same between
 * every item's icon and text, a Popover's too. An item is current on its own page only; with
 * `exact: false` also on the pages below its path, as a section's link
 * (Button's `exact`). A `sidebar` item has Button's rounded focus ring, 2px
 * outside it (AppSidebar keeps room for it); the other variants' rows run to
 * their panel's edges and keep the ring inside them.
 *
 * A line separates two items where their `group` changes, or after an item
 * with `divider: true`; never before the first item or after the last, so a
 * list whose items a project filters needs no index arithmetic. A list in
 * the list starts with a line of its own, also as the first item, unless the
 * item before it ended with one. The line is an `hr` in the item, a
 * separator, drawn by MenuList itself (1px in `--color-grey-light`, a border,
 * so forced colors draw it), not by the template's `:where(hr)`. Its space is
 * the variant's (none, 0.75rem in `sidebar`); `--menu-list-divider-space` sets
 * it for a list, as Popover does.
 */
const {
  list,
  buttonVariant = 'menu',
  buttonSize = 'md',
  hTag = 'h2',
  id = useId(),
  label = undefined,
  labelLink = undefined,
  labelIcon = undefined,
  ariaLabel = undefined,
  ariaLabelledby = undefined,
  fontSize = undefined,
  iconSize = undefined,
} = defineProps<{
  list: MenuItem[];
  label?: string;
  labelLink?: string;
  labelIcon?: string;
  ariaLabel?: string;
  ariaLabelledby?: string;
  buttonVariant?: ButtonVariant;
  buttonSize?: ButtonSize;
  fontSize?: FontSize;
  iconSize?: FontSize;
  hTag?: string;
  inline?: boolean;
  id?: string;
}>();

const nested = inject(menuListNestedKey, false);
provide(menuListNestedKey, true);

function lineAfter(index: number) {
  const item = list[index];
  const next = list[index + 1];
  if (!item || !next) return false;
  return !!item.divider || item.group !== next.group;
}

function handleClick(item: MenuItem) {
  emit('click', item);

  if (item?.onClick) {
    item.onClick();
  }
}

const emit = defineEmits<{
  click: [item: MenuItem];
}>();
</script>

<template>
  <component
    :is="nested ? 'div' : 'nav'"
    :role="nested ? 'group' : undefined"
    :aria-labelledby="label ? id : ariaLabelledby"
    :aria-label="ariaLabelledby ? undefined : ariaLabel"
    class="menu-list-nav"
  >
    <component :is="hTag" v-if="label" :id="id" class="menu-list-label">
      <NuxtLink v-if="labelLink" :to="labelLink" class="label-link">
        <Icon v-if="labelIcon" :name="labelIcon" />

        <span>{{ label }}</span>
      </NuxtLink>

      <template v-else>{{ label }}</template>
    </component>

    <ul
      role="list"
      :class="[
        'menu-list',
        `menu-list--${buttonVariant}`,
        inline && 'menu-list--inline',
      ]"
    >
      <li
        v-for="(item, index) in list"
        :key="'menu-list-item-' + item.id"
        class="menu-list-item"
      >
        <Popover
          v-if="item.items?.length && buttonVariant === 'topbar'"
          :list="item.items"
          :hide-label="false"
          :label="item.label"
          :icon="item.icon"
          :icon-pos="item.iconPos"
          :show-arrow-icon="item.showArrowIcon"
          :size="buttonSize"
          :font-size="fontSize"
          button-variant="ghost"
          placement="bottom"
          span="right"
          @click="emit('click', $event)"
        >
          <template #menu-list-item="{ item: subItem }">
            <MenuListTooltip :item="subItem">
              {{ subItem.tooltip }}
            </MenuListTooltip>
          </template>
        </Popover>

        <template v-else-if="item.items?.length">
          <hr v-if="!lineAfter(index - 1)" class="menu-list-divider" />

          <MenuList
            :list="item.items"
            :aria-label="item.label || item.title"
            :button-size="buttonSize"
            :font-size="fontSize"
            :icon-size="iconSize"
            button-variant="sidebar"
            @click="emit('click', $event)"
          >
            <template #menu-list-item="{ item: subItem }">
              <MenuListTooltip :item="subItem">
                {{ subItem.tooltip }}
              </MenuListTooltip>
            </template>
          </MenuList>
        </template>

        <Button
          v-else
          :label="item.label || item.title"
          :to="item.to || item.href || item.path"
          :icon="item.icon"
          :icon-pos="item.iconPos"
          :disabled="item.disabled"
          :loading="item.loading"
          :target="item.target"
          :external="item.external"
          :download="item.download"
          :hide-external-icon="item.hideExternalIcon"
          :exact="item.exact"
          :size="buttonSize"
          :font-size="fontSize"
          :icon-size="iconSize"
          :variant="item.variant || buttonVariant"
          @click="handleClick(item)"
        />

        <slot name="menu-list-item" v-bind="{ item }" />

        <hr v-if="lineAfter(index)" class="menu-list-divider" />
      </li>
    </ul>
  </component>
</template>

<style>
.menu-list-label {
  font-weight: var(--font-weight-bold);
  font-size: var(--font-size-lg);
  color: var(--color-grey-text);
  margin-block-start: var(--space-xl);
  margin-block-end: var(--space-md);

  .label-link {
    display: flex;
    align-items: center;
    gap: var(--flow-md);
    text-decoration: none;
    font-size: var(--font-size-lg);
    text-underline-offset: 0.25em;

    .iconify {
      color: var(--color-grey-graphic);
    }

    &:hover {
      text-decoration: underline;
      color: var(--color-accent-text);

      .iconify {
        color: var(--color-grey-text);
      }
    }

    &.router-link-active {
      text-decoration: underline;

      .iconify {
        color: var(--color-grey-text);
      }
    }
  }
}

.menu-list-item {
  /* A row that runs to its panel's edges (a Popover, UserMenu) keeps its ring
     inside it; a sidebar item keeps Button's rounded ring outside it */
  > .button:not(.button-variant--sidebar) {
    --button-radius: 0;
    outline-offset: -2px;
  }

  &:last-of-type {
    .button-variant--menu {
      border-bottom-left-radius: var(--radius-sm);
      border-bottom-right-radius: var(--radius-sm);
    }
  }
}

/* Three classes, so a project's `.x hr` does not reach it */
.menu-list > .menu-list-item > .menu-list-divider {
  inline-size: 100%;
  block-size: 0;
  margin-block: var(--menu-list-divider-space, 0);
  margin-inline: 0;
  /* A border, not a background: forced colors paint a background over in
     Canvas, which hid the line, and draw a border in CanvasText */
  border: 0;
  border-block-start: 1px solid var(--color-grey-light);
}

.menu-list--sidebar > .menu-list-item > .menu-list-divider {
  margin-block: var(--menu-list-divider-space, var(--space-sm));
}

.menu-list-nav:has(.button-variant--sidebar) .menu-list-item {
  margin-block-end: var(--space-xs);
}

/* --menu-list-gap: the space between the items of an inline list */
.menu-list--inline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--menu-list-gap, var(--space-xl));

  > .menu-list-item {
    display: inline-block;
  }
  &.menu-list--topbar > .menu-list-item > .popover-wrapper > .popover-trigger {
    margin-inline: calc(-1 * var(--popover-trigger-padding-inline));
  }
  .popover-content-wrapper {
    border-start-end-radius: 0;
    border-start-start-radius: 0;
  }
}

.menu-list {
  min-width: 200px;

  &:has(.button-variant--sidebar) {
    .menu-list-item:has(.menu-list-tooltip) {
      display: flex;
      flex-wrap: wrap;
      flex-direction: row-reverse;
      justify-content: start;
      align-items: center;

      .tooltip-trigger-button {
        margin-inline-start: 1.75rem;
      }

      > .button {
        padding-inline-start: var(--space-xs);

        > .iconify {
          display: none;
        }
      }
    }
  }

  &:has(.button-variant--menu) {
    .menu-list-item:has(.menu-list-tooltip) {
      display: grid;
      grid-template-columns: 1fr auto;
      align-items: center;

      .tooltip-trigger-button {
        margin-inline-end: calc(1.25em - var(--space-xxs));
      }

      > .button {
        flex-direction: row;

        > .iconify {
          display: none;
        }
      }

      .menu-list-divider {
        grid-column: span 2;
      }
    }
  }
}
</style>
