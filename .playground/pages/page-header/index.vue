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
const showChip = ref(false);
const divider = ref(false);
const titleSize = ref<FontSize>('xxl');
const headerIconSize = ref<FontSize | ''>('');
const headerAlign = ref<'start' | 'center'>('start');
const sizeOptions = (['lg', 'xl', 'xxl', 'xxxl'] as const).map((size) => ({
  label: size,
  value: size,
}));
const iconSizeOptions = [
  { label: 'the title’s', value: '' },
  ...(['md', 'lg', 'xl', 'xxl', 'xxxl'] as const).map((size) => ({
    label: size,
    value: size,
  })),
];
const headerCode = computed(
  () =>
    `<PageHeader${showIcon.value ? ' icon="…"' : ''}${headerIconSize.value ? ` icon-size="${headerIconSize.value}"` : ''}${titleSize.value === 'xxl' ? '' : ` font-size="${titleSize.value}"`}${headerAlign.value === 'center' ? ' align-items="center"' : ''}${divider.value ? ' divider' : ''} />`,
);
const reportLevel = ref<2 | 3 | 4>(3);
const levelOptions = [
  { label: 'h2', value: 2 },
  { label: 'h3', value: 3 },
  { label: 'h4', value: 4 },
];
const reportAlign = ref<'start' | 'center'>('start');
const reportIconSize = ref<FontSize | ''>('');
const alignOptions = [
  { label: 'start', value: 'start' },
  { label: 'center', value: 'center' },
];
const reportHeader = useTemplateRef<{ focus: () => void }>('reportHeader');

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
      :icon-size="headerIconSize || undefined"
      :font-size="titleSize"
      :align-items="headerAlign"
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

      <template v-if="showChip" #chip>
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
              <Checkbox v-model="showIcon" label="icon" />
              <Select
                v-model="headerIconSize"
                :options="iconSizeOptions"
                label="icon-size"
                size="sm"
              />
              <Select
                v-model="titleSize"
                :options="sizeOptions"
                label="font-size"
                size="sm"
              />
              <Select
                v-model="headerAlign"
                :options="alignOptions"
                label="align-items"
                size="sm"
              />
              <Checkbox v-model="showChip" label="chip slot" />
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
        under the title. The props button switches <code>icon</code>,
        <code>icon-size</code>, <code>font-size</code>,
        <code>align-items</code>, the <code>chip</code> slot and
        <code>divider</code>. The example page shows a PageHeader on a page of
        its own, with <code>focusable</code>.
      </p>

      <Card>
        <pre><code>{{ `<PageHeader :title="audit.title" focusable divider>
  <template #before>
    <Chip label="In progress" />
  </template>

  <template #chip>
    <Chip label="Anonymous" />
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

      <p class="demo-hint">
        <code>font-size</code> sets the size of the title, <code>xxl</code> by
        default, for a page whose title must be larger, such as a landing page,
        or smaller, such as a detail page. The size is set on the
        <code>h1</code> itself, and the icon and the space beside it follow it,
        so they keep their proportions at any size. The description under the
        title keeps the size of the text around the header.
        <code>icon-size</code> gives the icon a size of its own, such as a 20px
        icon beside an 18px title. The icon stays centred on the first line of
        the title at any size: when it is taller than that line, the title moves
        down to its middle.
      </p>

      <p class="demo-hint">
        A Chip that belongs to the title, such as the status of a finding, goes
        in the <code>chip</code> slot. It sits beside the <code>h1</code>, half
        the title’s font size away, and under it when the line has no room. It
        is outside the <code>h1</code>, so it is not part of the title’s name,
        and a screen reader reads it right after the title.
      </p>

      <p class="demo-hint">
        <code>align-items</code> places the chip and the actions against the
        title. <code>start</code>, the default, puts them on the title’s top
        edge, so a title that wraps keeps them at its first line.
        <code>center</code> centres them on the title, for actions that are
        taller than the title, such as a field to filter the page by. With a
        description under the title, <code>center</code> centres the actions on
        the title and the description together, as they form one block beside
        the actions; the chip stays centred on the title.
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
        <code>md</code> deeper. <code>font-size</code> sets another size, on the
        heading itself, and <code>icon-size</code> gives the icon a size of its
        own, centred on the heading’s first line as on PageHeader. A Chip goes
        in the <code>chip</code> slot, beside the heading and not in its name;
        the space between them is half the heading’s font size, so it grows with
        the heading. The actions go at the end of the row, and under the heading
        when there is no room.
      </p>

      <p class="demo-hint">
        The <code>before</code> slot holds what comes before the heading on its
        line, such as the anchor link of the report below. It comes before the
        heading in the page too, so a screen reader reads it and the Tab key
        reaches it in the order the eye sees it, and it is not part of the
        heading’s name. <code>align-items</code> places the chip and the actions
        against the heading: <code>start</code>, the default, puts them on the
        heading’s top edge, so a heading that wraps keeps them at its first
        line; <code>center</code> centres them on the heading. The props button
        of the report switches it.
      </p>

      <p class="demo-hint">
        The default slot holds the section’s description, under the heading and
        outside it, <code>--section-header-description-gap</code> under it
        (<code>var(--flow-md)</code>, as PageHeader’s), in the colour of the
        text around it. With a
        description, <code>center</code> centres the actions on the heading and
        the description together.
      </p>

      <Card class="page-header-card">
        <SectionHeader
          id="report-title"
          ref="reportHeader"
          :level="reportLevel"
          :align-items="reportAlign"
          :icon-size="reportIconSize || undefined"
          title="Report of 12 March"
          icon="material-symbols:description-outline-rounded"
          focusable
        >
          <template #before>
            <Button
              variant="ghost"
              size="xs"
              icon="material-symbols:link-rounded"
              to="#report-title"
              label="Link to the report of 12 March"
              hide-label
            />
          </template>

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
                  <Select
                    v-model="reportAlign"
                    :options="alignOptions"
                    label="align-items"
                    size="sm"
                  />
                  <Select
                    v-model="reportIconSize"
                    :options="iconSizeOptions"
                    label="icon-size"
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

          <p>Twelve findings, three of them new since the last report.</p>
        </SectionHeader>

        <DetailsList>
          <DetailsItem term="Pages">48</DetailsItem>
          <DetailsItem term="Checked on">12 March 2026</DetailsItem>
        </DetailsList>
      </Card>

      <p class="demo-hint">
        <code>focusable</code> gives the heading <code>tabindex="-1"</code>, as
        on PageHeader, so a page can move focus to a section, for instance after
        an action that opens or loads it. The component’s
        <code>focus()</code> does so. The heading then shows no focus ring, as
        it is not a control, except in forced colors mode, where it gets a thin
        outline.
      </p>

      <ButtonGroup class="page-header-focus">
        <Button
          variant="outline"
          label="Move focus to the report"
          @click="reportHeader?.focus()"
        />
      </ButtonGroup>

      <Card>
        <pre><code>{{ `<section aria-labelledby="report-title">
  <SectionHeader
    id="report-title"
    ref="reportHeader"
    :level="3"
    title="Report of 12 March"
    align-items="center"
    focusable
  >
    <template #before>
      <Button to="#report-title" label="Link to the report" hide-label … />
    </template>
    <template #chip><Chip label="Draft" /></template>
    <template #actions><Button label="Download" /></template>
    <p>Twelve findings, three of them new since the last report.</p>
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
        <code>main.css</code>: <code>--page-header-gap</code> and
        <code>--section-header-gap</code> are both <code>var(--flow-lg)</code>
        by default, in the em of the text around the header. A SectionHeader
        with a description has <code>var(--flow-xl)</code> under it, so the
        description stays closer to its heading than to the content. The gap between the buttons is
        ButtonGroup’s <code>--button-group-gap</code>.
      </p>

      <p class="demo-hint">
        The weight of the titles is <code>--page-header-font-weight</code> and
        <code>--section-header-font-weight</code>, both
        <code>var(--font-weight-bold)</code> by default, as the template’s
        headings. A project that keeps a weight of its own sets them once in its
        <code>main.css</code>; neither is a token to copy from the template. The
        size of a title is a prop, <code>font-size</code>, since it differs from
        page to page. The space between PageHeader’s title and its description
        is fixed, <code>var(--flow-md)</code> in the em of the description, the
        same in every project. The space between SectionHeader’s title and its
        description is <code>--section-header-description-gap</code>, the same
        <code>var(--flow-md)</code> by default.
      </p>

      <p class="demo-hint">
        SectionHeader’s actions move under the title as soon as the title and
        its chip cannot keep <code>--section-header-title-basis</code>
        (<code>15rem</code>) beside them, so a long title does not squeeze its
        buttons. In a narrow container, such as a sidebar card, a short title
        then stacks while there is room for both. Setting the property to
        <code>auto</code> on that header keeps the title and its button on one
        row as long as they fit, and wraps the button only when they do not.
        Both boxes below are as narrow as a sidebar card: the first uses the
        default, the second <code>auto</code>.
      </p>

      <div class="page-header-narrow">
        <div class="page-header-box">
          <SectionHeader :level="2" title="Attachments" align-items="center">
            <template #actions>
              <Button label="Upload file" variant="outline" size="sm" />
            </template>
          </SectionHeader>
        </div>
        <div class="page-header-box">
          <SectionHeader
            :level="2"
            title="Attachments"
            align-items="center"
            class="page-header-basis-auto"
          >
            <template #actions>
              <Button label="Upload file" variant="outline" size="sm" />
            </template>
          </SectionHeader>
        </div>
      </div>

      <Card>
        <pre><code>{{ `:root {
  --page-header-gap: 2rem;
  --page-header-font-weight: var(--font-weight-semibold);
  --section-header-gap: 1rem;
  --section-header-font-weight: var(--font-weight-semibold);
}` }}</code></pre>
      </Card>
    </section>
  </div>
</template>

<style>
.demo-page.page-header-page {
  .card {
    margin-block-end: var(--space-md);
  }

  .page-header-focus {
    margin-block-end: var(--space-md);
  }

  .page-header-box {
    display: flex;
    flex-direction: column;
    border: 1px dashed var(--color-grey-light);
    border-radius: var(--radius-md);
    padding: var(--space-md);
  }

  .page-header-narrow {
    display: grid;
    gap: var(--space-md);
    max-inline-size: 23rem;
    margin-block-end: var(--space-md);
  }

  .page-header-basis-auto {
    --section-header-title-basis: auto;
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
