<script setup lang="ts">
useHead({ title: 'Prose' });

const fontSize = ref<FontSize>('md');

const fontSizeOptions: { value: FontSize; label: string }[] = [
  { value: 'sm', label: 'sm' },
  { value: 'md', label: 'md' },
  { value: 'lg', label: 'lg' },
];

const rules = [
  {
    title: 'Space above, never around',
    text: 'Only an element that follows another gets space. The first and the last child add nothing to the padding of a card, a dialog or a page.',
  },
  {
    title: 'In em',
    text: 'Every gap is in the em of the element that carries it, so the rhythm follows any font size without a rule per size.',
  },
  {
    title: 'Each step larger',
    text: 'Lines, list items, paragraphs, a heading to its text, sections: each gap is larger than the one before.',
  },
  {
    title: 'Direct children only',
    text: 'A component, such as an Accordion or a Callout, is one block of the flow and keeps the spacing inside it. Heading sizes and line length stay with the page.',
  },
];

const steps = [
  { step: 'Lines', value: '1.55', of: 'the text', property: '--line-height' },
  {
    step: 'List items',
    value: '0.35em',
    of: 'the item',
    property: '--prose-gap-item',
  },
  {
    step: 'Paragraphs and other blocks',
    value: '1.25em',
    of: 'the block',
    property: '--prose-gap',
  },
  {
    step: 'Around a button',
    value: '2em',
    of: 'the button above it, the block below it',
    property: '--prose-gap-control',
  },
  {
    step: 'A heading to its text',
    value: '0.75em',
    of: 'the heading',
    property: '--prose-gap-heading',
  },
  {
    step: 'Before a heading or a section',
    value: '2em',
    of: 'the heading',
    property: '--prose-gap-section',
  },
];

const markdown = [
  '### Scope',
  '',
  'We tested the website against the 55 success criteria of WCAG 2.2 at levels A and AA, on a sample of twelve pages.',
  '',
  'The sample covers:',
  '',
  '- the home page and the search results;',
  '- the contact form, with its error messages;',
  '- three articles, each with a video.',
  '',
  '### Method',
  '',
  'Each page was checked with the keyboard alone, with a screen reader and with automated tests.',
  '',
  '#### Screen readers',
  '',
  'NVDA with Firefox on Windows, and VoiceOver with Safari on iOS.',
].join('\n');

const dialogRef = useTemplateRef<DialogComponent>('dialog');

const usage = `<Prose font-size="lg">
  <h2>Scope</h2>
  <p>…</p>

  <section>
    <h2>Method</h2>
    <p>…</p>
  </section>
</Prose>

<!-- Nuxt Content: the prose root is the renderer's own -->
<Prose :as="ContentRenderer" :value="page" />

<!-- HTML from a CMS field, in place of the slot -->
<Prose :trusted-html="page.text" />`;
</script>

<template>
  <div class="demo-page prose-page">
    <p class="demo-eyebrow">Content</p>
    <h1>Prose</h1>
    <p class="demo-lead">
      One spacing rhythm for running text: headings, paragraphs, lists and
      sections, in the layer and in every project. MarkdownPreview follows the
      same rules.
    </p>

    <ul role="list" class="demo-grid demo-tips">
      <li v-for="rule in rules" :key="rule.title" class="demo-tile">
        <strong>{{ rule.title }}</strong>
        <span>{{ rule.text }}</span>
      </li>
    </ul>

    <section class="demo-section" aria-labelledby="prose-rhythm">
      <h2 id="prose-rhythm">The rhythm</h2>
      <p class="demo-hint">
        Each step has a custom property, with its default in
        <code>var()</code>. An <code>h2</code> at 24px gets 48px above it and
        12px below; at 18px, 36px and 9px, with no extra rule.
      </p>

      <Table aria-label="The rhythm of running text">
        <thead>
          <tr>
            <th scope="col">Step</th>
            <th scope="col">Value</th>
            <th scope="col">Of</th>
            <th scope="col">Custom property</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="step in steps" :key="step.property">
            <th scope="row">{{ step.step }}</th>
            <td>{{ step.value }}</td>
            <td>{{ step.of }}</td>
            <td>
              <code>{{ step.property }}</code>
            </td>
          </tr>
        </tbody>
      </Table>
    </section>

    <section class="demo-section" aria-labelledby="prose-sizes">
      <h2 id="prose-sizes">Prose and Markdown</h2>
      <p class="demo-hint">
        The same text in Prose, with a <code>section</code> per part, and in
        MarkdownPreview, which has no sections. The gaps match at every size.
      </p>

      <RadioGroup
        v-model="fontSize"
        :options="fontSizeOptions"
        label="font-size"
        class="prose-size"
      />

      <div class="demo-grid prose-compare">
        <Card border-radius="xl">
          <Prose :font-size="fontSize" data-case="prose-sections">
            <h3>Scope</h3>
            <p>
              We tested the website against the 55 success criteria of WCAG 2.2
              at levels A and AA, on a sample of twelve pages.
            </p>
            <p>The sample covers:</p>
            <ul>
              <li>the home page and the search results;</li>
              <li>the contact form, with its error messages;</li>
              <li>three articles, each with a video.</li>
            </ul>

            <section>
              <h3>Method</h3>
              <p>
                Each page was checked with the keyboard alone, with a screen
                reader and with automated tests.
              </p>
              <h4>Screen readers</h4>
              <p>
                NVDA with Firefox on Windows, and VoiceOver with Safari on iOS.
              </p>
            </section>
          </Prose>
        </Card>

        <Card border-radius="xl">
          <MarkdownPreview
            :content="markdown"
            :font-size="fontSize"
            data-case="prose-markdown"
          />
        </Card>
      </div>
    </section>

    <section class="demo-section" aria-labelledby="prose-mixed">
      <h2 id="prose-mixed">A heading and Markdown in one flow</h2>
      <p class="demo-hint">
        A heading in the template followed by a MarkdownPreview is a heading and
        its text, in the size Prose sets, and a component inside keeps its own
        spacing.
      </p>

      <Card border-radius="xl">
        <Prose font-size="lg" data-case="prose-mixed">
          <h3>Conclusion</h3>
          <MarkdownPreview
            content="The website **does not yet meet** WCAG 2.2 AA. Most findings are in the forms."
          />
          <Callout icon="material-symbols:info-outline-rounded">
            A Callout keeps its own padding.
          </Callout>
          <p>The full list of findings follows the summary.</p>
        </Prose>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="prose-button">
      <h2 id="prose-button">A button in the text</h2>
      <p class="demo-hint">
        A Button between blocks of text stands further from them than a
        paragraph does: its box has no line height around it, and its text is
        smaller, so the paragraph gap would leave it too close. The
        <code>link</code> variant is text without a box and keeps the paragraph
        gap. Under a heading it keeps the heading's gap, and a heading after it
        gets the space before a section.
      </p>

      <Card border-radius="xl">
        <Prose data-case="prose-button">
          <p>
            The report lists every finding with the success criterion it fails
            and a way to fix it.
          </p>
          <Button label="Download the report" variant="outline" />
          <p>The summary below is for readers who do not need the details.</p>
        </Prose>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="prose-html">
      <h2 id="prose-html">HTML from a CMS</h2>
      <p class="demo-hint">
        <code>trusted-html</code> takes the text as a string in place of the
        slot, for a field the team wrote in a CMS. It is rendered as it is, not
        sanitised, on the server too: never for text a visitor wrote.
      </p>

      <Card border-radius="xl">
        <Prose
          trusted-html="<h3>Opening hours</h3><p>The desk is open on weekdays.</p><p>Closed on public holidays.</p>"
          data-case="prose-html"
        />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="prose-dialog">
      <h2 id="prose-dialog">In a dialog</h2>
      <p class="demo-hint">
        The dialog's padding is the only space around the text.
      </p>

      <Button
        label="Open the explanation"
        variant="outline"
        @click="dialogRef?.openDialog()"
      />

      <Dialog ref="dialog" label="How we test">
        <Prose>
          <p>
            Each page was checked with the keyboard alone, with a screen reader
            and with automated tests.
          </p>
          <ul>
            <li>Keyboard: every control in order, with a visible focus.</li>
            <li>Screen reader: names, roles and announced changes.</li>
          </ul>
          <p>A finding names the success criterion it fails.</p>
        </Prose>
      </Dialog>
    </section>

    <section class="demo-section" aria-labelledby="prose-usage">
      <h2 id="prose-usage">Usage</h2>
      <p class="demo-hint">
        <code>as</code> renders another element or component, which is needed
        where a component renders the text inside a root of its own.
      </p>
      <pre><code>{{ usage }}</code></pre>
    </section>
  </div>
</template>

<style>
.prose-page {
  .prose-size {
    margin-block-end: var(--space-xl);
  }

  .prose-compare {
    --demo-column: 20rem;
    align-items: start;
  }
}
</style>
