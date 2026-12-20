<script setup lang="ts">
/** The frame of the /nav-tabs pages: the header, the tabs, and the page's content in a SkipTarget */
const { title } = defineProps<{ title: string }>();

useHead({ title: () => `${title} · Nav tabs` });

const settings = useState('demo-nav-tabs', () => ({
  variant: 'default' as TabsVariant,
  size: 'sm' as TabsSize,
  fontSize: 'sm' as FontSize,
  color: 'text' as TabsColor,
}));

const items: NavTabItem[] = [
  {
    label: 'Overview',
    to: '/nav-tabs',
    icon: 'material-symbols:dashboard-outline-rounded',
    exact: true,
  },
  {
    label: 'Findings',
    to: '/nav-tabs/findings',
    icon: 'material-symbols:checklist-rounded',
  },
  {
    label: 'Report',
    to: '/nav-tabs/report',
    icon: 'material-symbols:description-outline-rounded',
    disabled: true,
  },
];

const counts: Record<string, number> = { '/nav-tabs/findings': 3 };

const variants = ['default', 'minimal'].map((value) => ({
  value,
  label: value,
}));
const sizes = ['xs', 'sm', 'md'].map((value) => ({ value, label: value }));
const fontSizes = ['xs', 'sm', 'md', 'lg'].map((value) => ({
  value,
  label: value,
}));
const colors = ['text', 'green', 'accent'].map((value) => ({
  value,
  label: value,
}));

const code = computed(
  () =>
    `<NavTabs
  label="Audit"
  :items="items"
  variant="${settings.value.variant}"
  size="${settings.value.size}"
  font-size="${settings.value.fontSize}"
  color="${settings.value.color}"
/>`,
);
</script>

<template>
  <div class="demo-page demo-nav-tabs">
    <PageHeader title="Nav tabs">
      <template #before>
        <p class="demo-eyebrow">Layout</p>
      </template>

      <p>
        Links to the pages of one subject that look like
        <Button variant="link" to="/tabs" label="Tabs" />: a navigation, not a
        tab list. Each page here has the same row at its top.
      </p>

      <template #actions>
        <Popover icon="material-symbols:settings-rounded" :max-width="480">
          <div class="popover-settings-content">
            <h2>Props</h2>
            <div class="props-wrapper">
              <Select
                v-model="settings.variant"
                :options="variants"
                size="sm"
                label="variant"
              />
              <Select
                v-model="settings.size"
                :options="sizes"
                size="sm"
                label="size"
              />
              <Select
                v-model="settings.fontSize"
                :options="fontSizes"
                size="sm"
                label="fontSize"
              />
              <Select
                v-model="settings.color"
                :options="colors"
                size="sm"
                label="color"
              />
              <pre><code>{{ code }}</code></pre>
            </div>
          </div>
        </Popover>
      </template>
    </PageHeader>

    <NavTabs
      label="Audit"
      :items="items"
      :variant="settings.variant"
      :size="settings.size"
      :font-size="settings.fontSize"
      :color="settings.color"
    >
      <template #label="{ item }">
        <Icon v-if="item.icon" :name="item.icon" />
        {{ item.label }}
        <Chip
          v-if="typeof item.to === 'string' && counts[item.to]"
          :label="counts[item.to]"
          size="xs"
        />
      </template>
    </NavTabs>

    <SkipTarget class="demo-nav-tabs-content">
      <h2 class="demo-nav-tabs-title">{{ title }}</h2>
      <slot />
    </SkipTarget>
  </div>
</template>

<style>
.demo-page.demo-nav-tabs {
  .demo-nav-tabs-content {
    padding-block-start: var(--space-xl);
  }

  .demo-nav-tabs-title {
    margin-block: 0 var(--flow-lg);
  }
}
</style>
