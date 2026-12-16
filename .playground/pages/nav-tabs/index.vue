<script setup lang="ts">
// Not in the template, where Prettier would format it as HTML
const usage = [
  '```html',
  `<NavTabs
  label="Audit"
  :items="[
    { label: 'Overview', to: '/audits/12', exact: true },
    { label: 'Findings', to: '/audits/12/findings' },
    { label: 'Report', to: '/audits/12/report', disabled: true },
  ]"
/>

<SkipTarget>…</SkipTarget>`,
  '```',
].join('\n');

const labelSlot = [
  '```html',
  `<NavTabs label="Audit" :items="items">
  <template #label="{ item }">
    {{ item.label }}
    <Chip v-if="counts[item.to]" :label="counts[item.to]" size="xs" />
  </template>
</NavTabs>`,
  '```',
].join('\n');

const properties = [
  '```css',
  `.product-tabs {
  --tabs-gap: 0.5rem 1.5rem;
  --tabs-padding-block: 0.5rem;
  --tabs-line-width: 1.5px;
  --tabs-line-color: var(--card-border-color);
  --tabs-current-font-weight: var(--font-weight-semibold);
}`,
  '```',
].join('\n');
</script>

<template>
  <DemoNavTabs title="Overview">
    <section class="demo-section" aria-labelledby="nav-tabs-links">
      <h3 id="nav-tabs-links">Links, not tabs</h3>
      <p class="demo-hint">
        Tabs switches panels on one page; NavTabs links to pages. It is a
        <code>nav</code> named by its <code>label</code>, with a list of links:
        no tab roles and no arrow keys, every link is a stop of the Tab key. The
        link of the page you are on has <code>aria-current="page"</code>.
        <code>variant</code>, <code>size</code>, <code>font-size</code>,
        <code>icon-size</code> and <code>color</code> look as on Tabs, from the
        same CSS: try them in the props above.
      </p>

      <Card>
        <MarkdownPreview :content="usage" />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="nav-tabs-current">
      <h3 id="nav-tabs-current">The current page, and the pages under it</h3>
      <p class="demo-hint">
        An item stays current on the pages under its path: open a finding on the
        Findings page and Findings stays marked, with
        <code>aria-current="true"</code>, since it is the section, not the page.
        Overview is the start of every other path here, so it has
        <code>exact</code>: without it, it would be current on every page. A
        <code>disabled</code> item, Report, is a page that is not there yet: it
        is dimmed, has no link and is not a stop of the Tab key.
      </p>
    </section>

    <section class="demo-section" aria-labelledby="nav-tabs-label">
      <h3 id="nav-tabs-label">The label slot</h3>
      <p class="demo-hint">
        <code>#label="{ item }"</code> takes the place of an item's icon and
        label inside its link, such as a Chip with a count; its text is part of
        the link's name ("Findings 3"). Tabs has the same slot,
        <code>#label="{ tab }"</code>.
      </p>

      <Card>
        <MarkdownPreview :content="labelSlot" />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="nav-tabs-skip">
      <h3 id="nav-tabs-skip">The skip link passes it</h3>
      <p class="demo-hint">
        The row repeats at the top of each of its pages, so "Skip to main
        content" has to land past it: the page's content after it goes in a
        <code>SkipTarget</code>. In development and in tests NavTabs warns in
        the console when it is inside the skip link's target.
      </p>
    </section>

    <section class="demo-section" aria-labelledby="nav-tabs-look">
      <h3 id="nav-tabs-look">Changing the look</h3>
      <p class="demo-hint">
        Tabs and NavTabs read the same custom properties, which a project sets
        on a class of its own on the component: <code>--tabs-gap</code> (the gap
        between the tabs, from <code>size</code>, and a smaller one between the
        lines of a row that wraps; one value sets both),
        <code>--tabs-padding-block</code> (a tab's, <code>0 0.65rem</code>),
        <code>--tabs-line-width</code> (a tab's line, 1px in
        <code>default</code> and 2px in <code>minimal</code>),
        <code>--tabs-line-color</code> (the lines at rest,
        <code>--color-grey-bg</code>) and
        <code>--tabs-current-font-weight</code> (medium). All-Access's line of
        tabs is <code>default</code> with these:
      </p>

      <Card>
        <MarkdownPreview :content="properties" />
      </Card>
    </section>
  </DemoNavTabs>
</template>
