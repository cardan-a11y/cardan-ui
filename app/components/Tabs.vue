<script setup lang="ts">
/**
 * The APG tabs pattern with automatic activation: a tab that gets focus by
 * an arrow key, Home or End is selected and shows its panel. Left and Right
 * wrap around the ends and pass over a disabled tab; the list is one tab
 * stop, on the selected tab, or on the first enabled one while the selected
 * tab is disabled or nothing is selected. The open panel is the next stop.
 *
 * A panel is the slot named after its tab's value. The `tabpanel` slot
 * instead renders one panel for every tab, such as a list the tab filters,
 * labelled by the selected tab.
 *
 * With `page-navigation` the tabs are a page's navigation, the same at the
 * top of several pages or on every visit of one: the skip link has to land
 * past the tab list, so the content of the open panel goes in a SkipTarget
 * (`active` for the open panel only). It then warns in development when the
 * tab list is inside the skip link's target (`useSkipPast()`).
 *
 * The `label` slot (`#label="{ tab }"`) is the content of each tab in place
 * of its icon and `label`, such as a Chip with a count; its text is the tab's
 * name, and the panel's (so no tab has the value `label`, as none has `top`,
 * `bottom` or `tabpanel`). NavTabs is the same row as links to pages; the two
 * share their CSS (`assets/css/tabs.css`) and its custom properties:
 * `--tabs-gap`, `--tabs-padding-block`, `--tabs-line-width`,
 * `--tabs-line-color` and `--tabs-current-font-weight`.
 */

const activeTab = defineModel<string>();

const {
  tabs,
  size = 'sm',
  fontSize = 'sm',
  iconSize = undefined,
  variant = 'default',
  color = 'text',
  ariaLabel = undefined,
  pageNavigation = false,
} = defineProps<{
  tabs: TabOption[];
  size?: TabsSize;
  fontSize?: FontSize;
  iconSize?: FontSize;
  variant?: TabsVariant;
  color?: TabsColor;
  ariaLabel?: string;
  /** The tabs are the page's navigation, which the skip link has to pass. */
  pageNavigation?: boolean;
}>();

const id = useId();
const tablistRef = useTemplateRef<HTMLElement>('tablist');
const tabpanelRef = useTemplateRef('tabpanel');
const skipPast = useSkipPast(tablistRef, 'Tabs', () => pageNavigation);

function enabledTabElements() {
  return Array.from(
    tablistRef.value?.querySelectorAll<HTMLButtonElement>(
      '[role="tab"]:not(:disabled)',
    ) ?? [],
  );
}

function activate(tab?: HTMLButtonElement) {
  tab?.focus();
  tab?.click();
}

function handleStep(event: KeyboardEvent, step: 1 | -1) {
  const tabs = enabledTabElements();
  const index = tabs.indexOf(event.currentTarget as HTMLButtonElement);
  activate(tabs.at((index + step) % tabs.length));
}

function handleFirstTab() {
  activate(enabledTabElements()[0]);
}

function handleLastTab() {
  activate(enabledTabElements().at(-1));
}

function setActiveTab(tab: TabOption) {
  activeTab.value = tab.value;
}

const focusableTab = computed(() => {
  const selected = tabs.find(
    (tab) => tab.value === activeTab.value && !tab.disabled,
  );
  return (selected ?? tabs.find((tab) => !tab.disabled))?.value;
});

function focusTabpanel() {
  tabpanelRef.value?.focus();
}

const slots = useSlots();

const tabId = (index: number) => `${id}-tab-${index}`;
const panelId = (index: number) =>
  slots.tabpanel ? `${id}-tabpanel` : `${id}-tabpanel-${index}`;

const selectedIndex = computed(() =>
  tabs.findIndex((tab) => tab.value === activeTab.value),
);

defineExpose({
  setActiveTab,
  focusTabpanel,
});
</script>

<template>
  <div
    :class="[
      'tabs-wrapper',
      `tabs-variant--${variant}`,
      `tabs-color--${color}`,
      `tabs-size--${size}`,
    ]"
    :style="{
      '--tabs-font-size': `var(--font-size-${fontSize})`,
      '--tabs-icon-size': iconSize && `var(--font-size-${iconSize})`,
    }"
  >
    <div
      ref="tablist"
      v-bind="skipPast"
      class="tablist"
      role="tablist"
      :aria-label="ariaLabel"
    >
      <template v-for="(tab, index) in tabs" :key="'tab-' + tab.value">
        <button
          :id="tabId(index)"
          type="button"
          class="tab"
          role="tab"
          :aria-selected="tab.value === activeTab"
          :tabindex="tab.value === focusableTab ? '0' : '-1'"
          :aria-controls="panelId(index)"
          :disabled="tab.disabled"
          @keydown.left.prevent="handleStep($event, -1)"
          @keydown.right.prevent="handleStep($event, 1)"
          @keydown.home.prevent="handleFirstTab()"
          @keydown.end.prevent="handleLastTab()"
          @click="setActiveTab(tab)"
        >
          <slot name="label" :tab="tab">
            <Icon v-if="tab.icon" :name="tab.icon" />
            <span class="tab-text">{{ tab.label }}</span>
          </slot>
        </button>
      </template>
    </div>

    <slot name="top" />

    <div ref="tabpanel" class="tabpanel-wrapper" tabindex="-1">
      <div
        v-if="$slots.tabpanel"
        :id="panelId(0)"
        :aria-labelledby="selectedIndex >= 0 ? tabId(selectedIndex) : undefined"
        role="tabpanel"
        class="tabpanel"
        tabindex="0"
      >
        <slot name="tabpanel" />
      </div>

      <template v-else>
        <template v-for="(tab, index) in tabs" :key="tab.value">
          <div
            v-show="tab.value === activeTab"
            :id="panelId(index)"
            :aria-labelledby="tabId(index)"
            role="tabpanel"
            class="tabpanel"
            :tabindex="tab.value === activeTab ? '0' : '-1'"
          >
            <slot :name="tab.value" />
          </div>
        </template>
      </template>
    </div>

    <slot name="bottom" />
  </div>
</template>

<style>
@import '../assets/css/tabs.css';

.tabs-wrapper {
  .tabpanel-wrapper {
    outline: 1px solid transparent;
  }

  .tabpanel {
    display: grid;
    padding-block-start: var(--space-md);
  }
}
</style>
