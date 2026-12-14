<script setup lang="ts">
useHead({ title: 'Page and section header' });

const rules = [
  {
    title: 'Components, not classes',
    text: 'PageHeader and SectionHeader bring their own CSS, in place of the .section-topbar and .title-wrapper classes each project wrote itself.',
  },
  {
    title: 'The chip stays out of the name',
    text: 'A Chip next to a heading goes in the chip slot, beside the heading. Inside the heading it would become part of the heading’s name.',
  },
  {
    title: 'The header owns the space under it',
    text: 'The heading has no margin, and what follows the header no top margin, so the space is the same above any content.',
  },
  {
    title: 'Interface, not running text',
    text: 'A heading in these components is not part of Prose’s rhythm. Running text under it goes in a Prose of its own.',
  },
];

const showIcon = ref(false);
const divider = ref(false);
const headerCode = computed(
  () =>
    `<PageHeader${showIcon.value ? ' icon="…"' : ''}${divider.value ? ' divider' : ''} />`,
);
const reportLevel = ref<2 | 3 | 4>(3);
const levelOptions = [
  { label: 'h2', value: 2 },
  { label: 'h3', value: 3 },
  { label: 'h4', value: 4 },
];

const followers = [
  { id: 'markdown', label: 'a MarkdownPreview' },
  { id: 'empty', label: 'an EmptyMessage' },
  { id: 'list', label: 'a list' },
] as const;
</script>

<template>
  <div class="demo-page page-header-page">
    <PageHeader
      title="Page and section header"
      :icon="
        showIcon ? 'material-symbols:view-agenda-outline-rounded' : undefined
      "
      :divider
    >
      <template #before>
        <p class="demo-eyebrow">Layout</p>
      </template>

      <p>
        PageHeader is the title row of a page: its h1, a line above it, a
        description under it and the page’s actions beside it. SectionHeader is
        the same row for a section, from h2 to h6.
      </p>

      <template #actions>
        <Popover
          icon="material-symbols:settings-outline-rounded"
          label="Props"
          hide-label
        >
          <div class="popover-settings-content">
            <h2>Props</h2>

            <div class="props-wrapper">
              <Checkbox v-model="showIcon" label="icon" />
              <Checkbox v-model="divider" label="divider" />
              <code>{{ headerCode }}</code>
            </div>
          </div>
        </Popover>

        <Button
          variant="outline"
          to="/page-header/example"
          label="The example page"
        />
      </template>
    </PageHeader>

    <ul role="list" class="demo-grid demo-tips">
      <li v-for="rule in rules" :key="rule.title" class="demo-tile">
        <strong>{{ rule.title }}</strong>
        <span>{{ rule.text }}</span>
      </li>
    </ul>

    <section class="demo-section" aria-labelledby="page-header-page">
      <SectionHeader
        id="page-header-page"
        :level="2"
        font-size="xxl"
        title="PageHeader"
      />
      <p class="demo-hint">
        The title of this page is a PageHeader: the eyebrow is its
        <code>before</code> slot, the grey text its default slot, at most 67
        characters wide, and the buttons its <code>actions</code> slot, on the
        title’s top edge. When the row has no room, as at 320px, the actions go
        under the title. The props button switches <code>icon</code> and
        <code>divider</code>. The example page shows a PageHeader on a page of
        its own, with <code>focusable</code>.
      </p>

      <Card>
        <pre><code>{{ `<PageHeader :title="audit.title" focusable divider>
  <template #before>
    <Chip label="In progress" />
  </template>

  The audit of the website, against WCAG 2.2 AA.

  <template #actions>
    <Button variant="primary" label="Start the audit" />
  </template>
</PageHeader>` }}</code></pre>
      </Card>

      <p class="demo-hint">
        Attributes go to the <code>h1</code>: an <code>id</code>, or
        <code>aria-live="polite"</code> on a title that counts the results of a
        list. <code>class</code> and <code>style</code> go to the wrapper.
        <code>focusable</code> gives the <code>h1</code>
        <code>tabindex="-1"</code>, so a page can move focus to its title, and
        the component’s <code>focus()</code> does so. <code>lang</code> marks a
        title in another language than the page’s.
      </p>
    </section>

    <section class="demo-section" aria-labelledby="page-header-section">
      <SectionHeader
        id="page-header-section"
        :level="2"
        font-size="xxl"
        title="SectionHeader"
      />
      <p class="demo-hint">
        <code>level</code> (2 to 6, required) picks the heading, and the size
        follows it: <code>xl</code> for an h2, <code>lg</code> for an h3,
        <code>md</code> deeper. <code>font-size</code> sets another size. A Chip
        goes in the <code>chip</code> slot, beside the heading and not in its
        name; the actions go at the end of the row, and under the heading when
        there is no room.
      </p>

      <Card class="page-header-card">
        <SectionHeader
          :level="reportLevel"
          title="Report of 12 March"
          icon="material-symbols:description-outline-rounded"
        >
          <template #chip>
            <Chip label="Draft" color="orange" variant="soft" />
          </template>

          <template #actions>
            <Popover
              icon="material-symbols:settings-outline-rounded"
              label="Props"
              hide-label
            >
              <div class="popover-settings-content">
                <h2>Props</h2>

                <div class="props-wrapper">
                  <Select
                    v-model.number="reportLevel"
                    :options="levelOptions"
                    label="level"
                    size="sm"
                  />
                </div>
              </div>
            </Popover>

            <Button
              variant="outline"
              icon="material-symbols:download-rounded"
              label="Download"
            />
          </template>
        </SectionHeader>

        <p>Twelve findings, three of them new since the last report.</p>
      </Card>

      <Card>
        <pre><code>{{ `<section aria-labelledby="report-title">
  <SectionHeader id="report-title" :level="3" title="Report of 12 March">
    <template #chip><Chip label="Draft" /></template>
    <template #actions><Button label="Download" /></template>
  </SectionHeader>
  …
</section>` }}</code></pre>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="page-header-space">
      <SectionHeader
        id="page-header-space"
        :level="2"
        font-size="xxl"
        title="The space under the header"
      />
      <p class="demo-hint">
        The header sets the space under it and takes the top margin off what
        follows, so the space is the same above any content. Each box below is a
        column without collapsing margins, with a SectionHeader above other
        content.
      </p>

      <div class="demo-grid">
        <div
          v-for="follower in followers"
          :key="follower.id"
          class="page-header-box"
        >
          <SectionHeader :level="3" :title="`Above ${follower.label}`" />

          <MarkdownPreview
            v-if="follower.id === 'markdown'"
            content="Text from **Markdown**, in Prose’s rhythm."
          />
          <EmptyMessage
            v-else-if="follower.id === 'empty'"
            text="No findings yet."
          />
          <ul v-else>
            <li>A list item</li>
            <li>Another one</li>
          </ul>
        </div>
      </div>
    </section>

    <section class="demo-section" aria-labelledby="page-header-look">
      <SectionHeader
        id="page-header-look"
        :level="2"
        font-size="xxl"
        title="Changing the look"
      />
      <p class="demo-hint">
        A project sets the space under the headers in its
        <code>main.css</code>: <code>--page-header-gap</code> is
        <code>var(--flow-xl)</code> by default,
        <code>--section-header-gap</code> <code>var(--flow-lg)</code>, both in
        the em of the text around the header. The gap between the buttons is
        ButtonGroup’s <code>--button-group-gap</code>.
      </p>

      <Card>
        <pre><code>{{ `:root {
  --page-header-gap: 2rem;
  --section-header-gap: 1rem;
}` }}</code></pre>
      </Card>
    </section>
  </div>
</template>

<style>
.demo-page.page-header-page {
  .card {
    margin-block-end: 1rem;
  }

  .page-header-box {
    display: flex;
    flex-direction: column;
    border: 1px dashed var(--color-grey-light);
    border-radius: var(--radius-md);
    padding: 1rem;
  }

  pre {
    margin: 0;
    white-space: pre-wrap;
  }

  code {
    overflow-wrap: anywhere;
  }
}
</style>
