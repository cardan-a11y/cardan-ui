<script setup lang="ts">
useHead({ title: 'Tabs pattern' });

const tabs = [
  {
    value: 'a',
    label: 'Accessibility requirements',
    icon: 'material-symbols:accessibility-new-rounded',
  },
  {
    value: 'b',
    label: 'Overflowing content',
    icon: 'material-symbols:format-text-overflow-rounded',
  },
  {
    value: 'c',
    label: 'Disabled tab',
    icon: 'material-symbols:block-rounded',
    disabled: true,
  },
];

const activeTab = ref('a');

const countTabs = [
  { value: 'pages', label: 'Pages', count: 12 },
  { value: 'pdfs', label: 'PDFs', count: 3 },
  { value: 'videos', label: 'Videos', count: 0, disabled: true },
];
const countTab = ref('pages');
const counts = Object.fromEntries(
  countTabs.map((tab) => [tab.value, tab.count]),
);

// Not in the template, where Prettier would format it as HTML
const labelSlot = [
  '```html',
  `<Tabs v-model="tab" :tabs="tabs" aria-label="Sample">
  <template #label="{ tab }">
    {{ tab.label }}
    <Chip :label="counts[tab.value]" size="xs" />
  </template>
</Tabs>`,
  '```',
].join('\n');

const tabsFontSize = ref<TabsSize>('sm');
const tabsIconSize = ref<FontSize>('md');
const tabsVariant = ref<TabsVariant>('default');

const tabsFontSizes: { value: TabsSize; label: string }[] = [
  {
    value: 'md',
    label: 'md',
  },
  {
    value: 'sm',
    label: 'sm',
  },
  {
    value: 'xs',
    label: 'xs',
  },
];

const tabsIconSizes: { value: FontSize; label: string }[] = [
  {
    value: 'xl',
    label: 'xl (20px)',
  },
  {
    value: 'lg',
    label: 'lg (18px)',
  },
  {
    value: 'md',
    label: 'md (16px)',
  },
  {
    value: 'sm',
    label: 'sm (14px)',
  },
  {
    value: 'xs',
    label: 'xs (12px)',
  },
];

const tabsVariants: { value: TabsVariant; label: string }[] = [
  {
    value: 'default',
    label: 'default',
  },
  {
    value: 'minimal',
    label: 'minimal',
  },
];
</script>

<template>
  <div class="demo-page tabs">
    <p class="demo-eyebrow">Layout</p>
    <h1>Tabs pattern</h1>
    <p class="demo-lead">
      Sections of content that show one panel at a time, each opened by its tab
      in a list above the panel. It follows the APG
      <Button
        label="tabs"
        to="https://www.w3.org/WAI/ARIA/apg/patterns/tabs"
        variant="link"
        target="_blank"
      />
      pattern: a tab opens as it gets focus.
    </p>

    <section class="demo-section" aria-labelledby="tabs-demo">
      <SectionHeader id="tabs-demo" :level="2" font-size="xxl" title="Tabs">
        <template #actions>
          <Popover icon="material-symbols:settings-rounded" :max-width="480">
            <div class="popover-settings-content">
              <h2>Props</h2>
              <div class="props-wrapper">
                <Select
                  v-model="tabsFontSize"
                  :options="tabsFontSizes"
                  size="sm"
                  label="fontSize"
                />
                <Select
                  v-model="tabsIconSize"
                  :options="tabsIconSizes"
                  size="sm"
                  label="iconSize"
                />
                <Select
                  v-model="tabsVariant"
                  :options="tabsVariants"
                  size="sm"
                  label="variant"
                />
                <code
                  >{{`<Tabs
                    font-size="${tabsFontSize}"
                    icon-size="${tabsIconSize}"
                    variant="${tabsVariant}"
                  />`}}</code
                >
              </div>
            </div>
          </Popover>
        </template>
      </SectionHeader>
      <p class="demo-hint">
        <code>tabs</code> lists the tabs, each with a <code>value</code>, a
        <code>label</code> and optionally an <code>icon</code> or
        <code>disabled</code>. <code>v-model</code> is the value of the open
        tab, and a panel is the slot named after its tab's value.
      </p>

      <Card>
        <Tabs
          v-model="activeTab"
          :font-size="tabsFontSize"
          :icon-size="tabsIconSize"
          :variant="tabsVariant"
          :tabs="tabs"
          aria-label="Demo tabs"
        >
          <template #a>
            <ul class="a11y-list">
              <li>
                It is recommended that tabs activate automatically when they
                receive focus.
              </li>

              <li>
                When the Tab List is focussed, the <kbd>Tab</kbd> key should
                move focus to the Tab Panel.
              </li>

              <li>
                When the Tab List is focussed, the
                <kbd>
                  <Icon name="material-symbols:arrow-right-alt-rounded" />
                </kbd>
                key moves focus to the next tab.
              </li>

              <li>
                When the Tab List is focussed, the
                <kbd>
                  <Icon name="material-symbols:arrow-left-alt-rounded" />
                </kbd>
                key moves focus to the previous tab.
              </li>

              <li>
                Each element that serves as a tab has <code>role="tab"</code>.
              </li>

              <li>
                The element that serves as the container for the set of tabs has
                <code>role="tablist"</code>.
              </li>

              <li>
                The tablist element has a label, either visible, or for screen
                readers.
              </li>

              <li>
                The elements that contains the content for a tab have
                <code>role="tabpanel"</code>.
              </li>

              <li>
                The active tab element has <code>aria-selected</code> set to
                true and all other tab elements to false.
              </li>

              <li>
                Each tab has an <code>aria-controls</code> attribute referring
                to its associated tabpanel element.
              </li>

              <li>
                Each element with role tabpanel has the property
                <code>aria-labelledby</code> referring to its associated tab
                element.
              </li>
            </ul>
          </template>

          <template #b>
            <div class="overflow-content" tabindex="0">
              <p>
                This tab panel can be used to test keyboard accessibility for
                overflowing content.
              </p>
              <p>
                Lorem ipsum dolor sit amet consectetur adipisicing elit.
                Repellat sed nisi voluptatem perferendis facilis ab, aperiam
                mollitia neque deserunt expedita ea! Repudiandae quaerat, unde
                cupiditate libero fuga excepturi obcaecati. Sunt? Lorem ipsum,
                dolor sit amet consectetur adipisicing elit. Cum, fuga. Nihil
                iste enim expedita repellat consequuntur officiis sequi illo
                provident ducimus voluptatem aliquam corrupti sapiente adipisci
                ex, fugit rerum necessitatibus.
              </p>
              <p>
                Lorem ipsum dolor sit amet consectetur adipisicing elit.
                Repellat sed nisi voluptatem perferendis facilis ab, aperiam
                mollitia neque deserunt expedita ea! Repudiandae quaerat, unde
                cupiditate libero fuga excepturi obcaecati. Sunt? Lorem ipsum,
                dolor sit amet consectetur adipisicing elit. Cum, fuga. Nihil
                iste enim expedita repellat consequuntur officiis sequi illo
                provident ducimus voluptatem aliquam corrupti sapiente adipisci
                ex, fugit rerum necessitatibus.
              </p>
              <p>
                Lorem ipsum dolor sit amet consectetur adipisicing elit.
                Repellat sed nisi voluptatem perferendis facilis ab, aperiam
                mollitia neque deserunt expedita ea! Repudiandae quaerat, unde
                cupiditate libero fuga excepturi obcaecati. Sunt? Lorem ipsum,
                dolor sit amet consectetur adipisicing elit. Cum, fuga. Nihil
                iste enim expedita repellat consequuntur officiis sequi illo
                provident ducimus voluptatem aliquam corrupti sapiente adipisci
                ex, fugit rerum necessitatibus.
              </p>
              <p>
                Lorem ipsum dolor sit amet consectetur adipisicing elit.
                Repellat sed nisi voluptatem perferendis facilis ab, aperiam
                mollitia neque deserunt expedita ea! Repudiandae quaerat, unde
                cupiditate libero fuga excepturi obcaecati. Sunt? Lorem ipsum,
                dolor sit amet consectetur adipisicing elit. Cum, fuga. Nihil
                iste enim expedita repellat consequuntur officiis sequi illo
                provident ducimus voluptatem aliquam corrupti sapiente adipisci
                ex, fugit rerum necessitatibus.
              </p>
              <p>
                Lorem ipsum, dolor sit amet consectetur adipisicing elit. Cum,
                fuga. Nihil iste enim expedita repellat consequuntur officiis
                sequi illo provident ducimus voluptatem aliquam corrupti
                sapiente adipisci ex, fugit rerum necessitatibus. Lorem ipsum,
                dolor sit amet consectetur adipisicing elit. Alias, magnam? Ad
                aperiam quaerat adipisci atque dolores? Sapiente, distinctio
                accusantium, laudantium numquam ut perferendis laborum harum
                molestias magnam saepe eius! Molestias. Lorem ipsum dolor sit
                amet, consectetur adipisicing elit. Assumenda accusamus illum
                voluptas soluta error blanditiis facere expedita nihil hic
                possimus rem repellendus, vero a iste nesciunt. Aperiam
                veritatis modi sint. Lorem ipsum dolor sit amet consectetur
                adipisicing elit. Architecto nisi perferendis ad laboriosam
                culpa eaque asperiores tenetur earum, id saepe cupiditate
                laudantium! Saepe obcaecati autem, quaerat nostrum laborum unde
                perferendis!
              </p>
            </div>
          </template>
        </Tabs>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="tabs-label">
      <SectionHeader
        id="tabs-label"
        :level="2"
        font-size="xxl"
        title="The label slot"
      />
      <p class="demo-hint">
        <code>#label="{ tab }"</code> takes the place of a tab's icon and label
        inside the tab, such as a Chip with a count. Its text is part of the
        tab's name, and of its panel's: "Pages 12". Without the slot a tab shows
        its <code>icon</code> and <code>label</code>.
      </p>

      <Card>
        <Tabs v-model="countTab" :tabs="countTabs" aria-label="Sample">
          <template #label="{ tab }">
            {{ tab.label }}
            <Chip :label="counts[tab.value]" size="xs" />
          </template>

          <template #pages>
            <p class="tabs-count-panel">The twelve pages of the sample.</p>
          </template>
          <template #pdfs>
            <p class="tabs-count-panel">The three PDFs of the sample.</p>
          </template>
        </Tabs>
      </Card>

      <Card class="tabs-label-code">
        <MarkdownPreview :content="labelSlot" />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="tabs-nav">
      <SectionHeader
        id="tabs-nav"
        :level="2"
        font-size="xxl"
        title="Links to pages: NavTabs"
      />
      <p class="demo-hint">
        Tabs switch panels on one page. A row of links to pages that looks like
        Tabs is
        <Button variant="link" to="/nav-tabs" label="NavTabs" />: a navigation
        with the same variants, sizes and colours, from the same CSS, the
        current page marked with <code>aria-current</code>, and no arrow keys.
      </p>
    </section>
  </div>
</template>

<style>
.demo-page.tabs {
  .card {
    margin-block-end: 0;
    padding-inline-end: var(--space-xxxxl);
  }

  .a11y-list {
    margin-block: 0;
  }

  .tabs-count-panel {
    margin: 0;
  }

  .tabs-label-code {
    margin-block-start: var(--space-md);
  }

  .overflow-content {
    max-height: 36svh;
    overflow: auto;

    &:focus-visible {
      outline-offset: 0.5rem;
      border-radius: var(--radius-xs);
      outline: 2px solid var(--focus-color);
    }
  }
}
</style>
