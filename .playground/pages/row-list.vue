<script setup lang="ts">
useHead({ title: 'Row list' });

const rules = [
  {
    title: 'A component, not a class',
    text: 'RowList and RowListItem bring their own CSS, in place of the .row-list class and the lists each project drew its own lines for, with an hr, a div or a border per row.',
  },
  {
    title: 'One line',
    text: 'The line between the rows is 1px in --color-grey-light, the same as a Divider’s, in every project and also in a Card with a coloured border. A Divider per item is not the way to draw it.',
  },
  {
    title: 'Between, or all',
    text: 'In a Card the lines sit between the rows only; a list on its own on the page also has one above the first row and under the last.',
  },
  {
    title: 'Still a list',
    text: 'role="list" keeps the list and its count for screen readers, without the markers. An ol is for rows whose order means something.',
  },
];

const audits = [
  {
    id: 1,
    title: 'Web shop and checkout',
    status: 'Finished',
    color: 'green',
    date: '2026-11-02T09:00:00Z',
    report: true,
  },
  {
    id: 2,
    title: 'Customer portal',
    status: 'In progress',
    color: 'blue',
    date: '2026-12-01T09:00:00Z',
    report: false,
  },
  {
    id: 3,
    title: 'Annual accessibility overview of every page in the web shop',
    status: 'Planned',
    color: 'default',
    date: '2027-01-15T09:00:00Z',
    report: false,
  },
] as const;

const failedChecks = [
  'Images have a text alternative',
  'Form fields have a label',
  'Text has enough contrast',
];

const results = [
  {
    id: 'start',
    title: 'Getting started',
    text: 'Sign in, add your first product and invite your team.',
  },
  {
    id: 'monitor',
    title: 'The monitor',
    text: 'How the monitor scans your pages every week and what its results mean.',
  },
  {
    id: 'reports',
    title: 'Reports',
    text: 'Download the report of an audit as a PDF, or share it with a link.',
  },
];
</script>

<template>
  <div class="demo-page row-list-page">
    <PageHeader title="Row list">
      <template #before>
        <p class="demo-eyebrow">Data</p>
      </template>

      <p>
        RowList is a list of rows with a line between them, such as audits,
        search results or the tests of a scan. Each RowListItem is one row.
      </p>
    </PageHeader>

    <ul role="list" class="demo-grid demo-tips">
      <li v-for="rule in rules" :key="rule.title" class="demo-tile">
        <strong>{{ rule.title }}</strong>
        <span>{{ rule.text }}</span>
      </li>
    </ul>

    <section class="demo-section" aria-labelledby="row-list-card">
      <SectionHeader
        id="row-list-card"
        :level="2"
        font-size="xxl"
        title="In a card"
      />
      <p class="demo-hint">
        <code>lines="between"</code> is the default: a line between the rows,
        none above the first or under the last, and no space above the first row
        or under the last, so the card’s padding holds the list. A row’s parts
        sit side by side, the last at the end, and wrap under each other where
        the row is too narrow.
      </p>

      <Card>
        <SectionHeader :level="3" title="Audits" />
        <RowList is="ol" class="row-list-audits">
          <RowListItem v-for="audit in audits" :key="audit.id">
            <div class="row-list-audit">
              <div class="row-list-audit-title-line">
                <h4
                  :id="`row-list-audit-${audit.id}`"
                  class="row-list-audit-title"
                >
                  <Button variant="link" to="/row-list" :label="audit.title" />
                </h4>
                <Chip
                  :label="audit.status"
                  :color="audit.color"
                  variant="soft"
                />
              </div>
              <span class="row-list-audit-date">
                <DateTime :datetime="audit.date" />
              </span>
            </div>

            <Button
              v-if="audit.report"
              variant="outline"
              size="sm"
              label="Report"
              :aria-describedby="`row-list-audit-${audit.id}`"
            />
          </RowListItem>
        </RowList>
      </Card>

      <p class="demo-hint">
        In a Card with a coloured border, such as a failed criterion, the line
        stays <code>--color-grey-light</code>: it does not take the Card’s
        <code>--card-border-color</code>.
      </p>

      <Card border-color="red" background-color="red-bg">
        <SectionHeader :level="3" title="Failed checks" />
        <RowList>
          <RowListItem v-for="check in failedChecks" :key="check">
            {{ check }}
          </RowListItem>
        </RowList>
      </Card>

      <Card>
        <pre><code>{{ `<RowList is="ol">
  <RowListItem v-for="audit in audits" :key="audit.id">
    <div class="audit-row-main">…</div>
    <Button label="Report" />
  </RowListItem>
</RowList>` }}</code></pre>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="row-list-all">
      <SectionHeader
        id="row-list-all"
        :level="2"
        font-size="xxl"
        title="On its own"
      />
      <p class="demo-hint">
        <code>lines="all"</code> also draws a line above the first row and under
        the last, with each row’s space inside them, for a list that stands on
        the page without a card, such as search results.
      </p>

      <RowList lines="all" class="row-list-results">
        <RowListItem v-for="result in results" :key="result.id">
          <div class="row-list-result">
            <h3 class="row-list-result-title">
              <Button variant="link" to="/row-list" :label="result.title" />
            </h3>
            <p class="row-list-result-text">{{ result.text }}</p>
          </div>
        </RowListItem>
      </RowList>

      <Card>
        <pre><code>{{ `<RowList lines="all">
  <RowListItem v-for="result in results" :key="result.id">…</RowListItem>
</RowList>` }}</code></pre>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="row-list-look">
      <SectionHeader
        id="row-list-look"
        :level="2"
        font-size="xxl"
        title="Changing the look"
      />
      <p class="demo-hint">
        A list sets a row’s block padding and the space between a row’s parts on
        a class of the project’s own on the RowList:
        <code>--row-list-padding</code> is <code>var(--size-xs)</code> by
        default, one value for the space above and under each row, and
        <code>--row-list-gap</code> is
        <code>var(--size-xs) var(--size-lg)</code> (between the lines a row
        wraps into, and between its parts side by side). The line has no
        property: it is 1px in <code>--color-grey-light</code>, the same as a
        Divider’s, wherever the list sits.
      </p>

      <Card>
        <pre><code>{{ `<RowList class="audit-rows">…</RowList>

.audit-rows {
  --row-list-padding: 1rem;
  --row-list-gap: 0.5rem 1.5rem;
}` }}</code></pre>
      </Card>
    </section>
  </div>
</template>

<style>
.demo-page.row-list-page {
  .card {
    margin-block-end: 1rem;
  }

  .row-list-audit {
    display: grid;
    flex: 1 1 16rem;
    justify-items: start;
    gap: var(--flow-xs);
    min-inline-size: 0;
  }

  .row-list-audit-title-line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--size-xs);
  }

  .row-list-audit-title,
  .row-list-result-title {
    margin: 0;
    font-size: var(--font-size-md);
  }

  .row-list-audit-date,
  .row-list-result-text {
    color: var(--color-grey-text);
    font-size: var(--font-size-sm);
  }

  .row-list-results {
    margin-block-end: 1rem;
  }

  .row-list-result {
    display: grid;
    gap: var(--flow-xs);
  }

  .row-list-result-text {
    margin: 0;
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
