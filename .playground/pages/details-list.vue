<script setup lang="ts">
useHead({ title: 'Details list' });

const rules = [
  {
    title: 'A component, not a class',
    text: 'DetailsList and DetailsItem bring their own CSS, in place of the .details-list and .definition-list classes and the dl styles each project wrote itself.',
  },
  {
    title: 'No layout prop',
    text: 'Every list starts stacked, the term above the value, and becomes two columns where its container has room. The terms line up in one column.',
  },
  {
    title: 'One term style',
    text: 'In columns the term looks the same as its value; stacked above the value it is grey, one step smaller and medium. Grey text needs a neutral surface, so the list goes on the page, in a card or in a dialog, never on a coloured tint.',
  },
  {
    title: 'A hidden term is still read',
    text: 'term-hidden keeps the term for screen readers only, for a value whose icon or look says what it is to the eye. An icon that stands for its term stays beside the value at every width.',
  },
  {
    title: 'Several values, one term',
    text: 'values gives one term several values, each a definition of its own, so a screen reader announces how many there are.',
  },
];

const fontSizes = ['xxs', 'xs', 'sm', 'md', 'lg', 'xl'] as const;
const fontSizeOptions = fontSizes.map((size) => ({ label: size, value: size }));
const fontSize = ref<(typeof fontSizes)[number]>('md');

const startUrls = [
  'https://www.example.com',
  'https://www.example.com/shop',
  'https://help.example.com/contact',
];
const skipPaths = ['/admin', '/checkout/confirm'];

const valuesCode = `<DetailsItem term="Start URLs" :values="monitor.start_urls" />

<DetailsItem term="Skip" :values="monitor.deny_path_prefixes">
  <template #value="{ value }"><code>{{ value }}</code></template>
</DetailsItem>`;

const halvesCode = `.audit-details {
  container-type: inline-size;

  @container (width >= 40rem) {
    .audit-details-list {
      --details-list-columns: auto minmax(0, 1fr) auto minmax(0, 1fr);
    }

    .audit-details-general {
      --details-item-column: 1 / 3;
    }

    .audit-details-planning {
      --details-item-column: 3 / 5;
    }
  }
}`;

const longUrl =
  'https://www.example.com/products/accessibility/reports/2026/annual-overview-of-every-finding-in-the-web-shop-and-its-checkout';
</script>

<template>
  <div class="demo-page details-list-page">
    <PageHeader title="Details list">
      <template #before>
        <p class="demo-eyebrow">Data</p>
      </template>

      <p>
        DetailsList is a list of labels with their values, such as the details
        of an audit, a product or a user. Each DetailsItem is one pair: a term
        and its value.
      </p>
    </PageHeader>

    <ul role="list" class="demo-grid demo-tips">
      <li v-for="rule in rules" :key="rule.title" class="demo-tile">
        <strong>{{ rule.title }}</strong>
        <span>{{ rule.text }}</span>
      </li>
    </ul>

    <section class="demo-section" aria-labelledby="details-list-example">
      <SectionHeader
        id="details-list-example"
        :level="2"
        font-size="xxl"
        title="An audit’s details"
      />
      <p class="demo-hint">
        The value is the content of a DetailsItem: a text, a Chip, a link, a
        DateTime or a button. <code>term</code> sets the term, or the
        <code>term</code> slot when it needs markup.
      </p>

      <Card>
        <DetailsList>
          <DetailsItem term="Type">
            <Chip label="Full audit" color="blue" variant="soft" />
          </DetailsItem>
          <DetailsItem term="Standard">WCAG 2.2 AA</DetailsItem>
          <DetailsItem term="Auditor">
            <Button variant="link" to="/details-list" label="Anna de Vries" />
          </DetailsItem>
          <DetailsItem term="Start date">
            <DateTime datetime="2026-03-12T09:00:00Z" />
          </DetailsItem>
          <DetailsItem>
            <template #term>Report <i>(PDF)</i></template>
            <Button variant="outline" size="sm" label="Download" />
          </DetailsItem>
        </DetailsList>
      </Card>

      <Card>
        <pre><code>{{ `<DetailsList>
  <DetailsItem term="Type"><Chip label="Full audit" /></DetailsItem>
  <DetailsItem term="Start date"><DateTime :datetime="audit.start" /></DetailsItem>
</DetailsList>` }}</code></pre>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="details-list-width">
      <SectionHeader
        id="details-list-width"
        :level="2"
        font-size="xxl"
        title="Stacked or in columns"
      />
      <p class="demo-hint">
        A container query on the list decides: narrower than 24em, in the list’s
        own font size, each term stands above its value; from 24em the terms and
        the values are two columns. The term column is at most 40% of the list,
        and a long term or value wraps, so nothing overflows at 320px.
        <code>font-size</code> sets the size of the list, from
        <code>xxs</code> to <code>xl</code>. In columns the terms look the same
        as the values; stacked they are grey, one step smaller and medium, which
        sets them apart from the value under them.
      </p>

      <Select
        v-model="fontSize"
        :options="fontSizeOptions"
        label="font-size"
        size="sm"
        class="details-list-size"
      />

      <div class="details-list-widths">
        <section
          v-for="width in ['narrow', 'wide']"
          :key="width"
          :class="['details-list-box', `details-list-box--${width}`]"
          :aria-labelledby="`details-list-${width}`"
        >
          <SectionHeader
            :id="`details-list-${width}`"
            :level="3"
            :title="`In a ${width} container`"
          />

          <DetailsList :font-size>
            <DetailsItem term="Product">Web shop</DetailsItem>
            <DetailsItem term="Address">{{ longUrl }}</DetailsItem>
            <DetailsItem term="Accessibilitystatementpublicationdateandversion">
              12 March 2026
            </DetailsItem>
          </DetailsList>
        </section>
      </div>
    </section>

    <section class="demo-section" aria-labelledby="details-list-small">
      <SectionHeader
        id="details-list-small"
        :level="2"
        font-size="xxl"
        title="Small figures and icons"
      />
      <p class="demo-hint">
        A list of figures beside the content takes a smaller
        <code>font-size</code>. <code>icon</code> puts a decorative icon before
        the term; with <code>term-hidden</code> the term is read by screen
        readers only, and the icon says it to the eye. Such an item has no
        visible term to put above its value, so its icon stays beside the value
        at every width, also in a list too narrow for columns, where the other
        pairs of the same list stack.
      </p>

      <div class="demo-grid">
        <Card>
          <SectionHeader :level="3" title="Samples" />
          <DetailsList font-size="sm">
            <DetailsItem term="Structured">12 pages</DetailsItem>
            <DetailsItem term="Random">8 pages</DetailsItem>
            <DetailsItem term="Findings">143</DetailsItem>
          </DetailsList>
        </Card>

        <Card>
          <SectionHeader :level="3" title="Contact" />
          <DetailsList font-size="xs">
            <DetailsItem
              term="Phone"
              icon="material-symbols:call-outline-rounded"
              term-hidden
            >
              <Button
                variant="link"
                to="tel:+31201234567"
                label="+31 20 123 45 67"
              />
            </DetailsItem>
            <DetailsItem
              term="Email"
              icon="material-symbols:mail-outline-rounded"
              term-hidden
            >
              <Button
                variant="link"
                to="mailto:audits@example.com"
                label="audits@example.com"
              />
            </DetailsItem>
          </DetailsList>
        </Card>
      </div>
    </section>

    <section class="demo-section" aria-labelledby="details-list-icons">
      <SectionHeader
        id="details-list-icons"
        :level="2"
        font-size="xxl"
        title="Icons in a narrow list"
      />
      <p class="demo-hint">
        This list is narrower than 24em, so its ordinary pair stacks, the term
        above the value. The phone number and the email address have an icon for
        a term, and keep it beside them. Outside a DetailsList, in a
        <code>dl</code> of a project’s own, an icon-only item does the same.
      </p>

      <section
        class="details-list-box details-list-box--contact"
        aria-labelledby="details-list-icons-team"
      >
        <SectionHeader
          id="details-list-icons-team"
          :level="3"
          title="Team contact"
        />
        <DetailsList font-size="xs">
          <DetailsItem term="Team">Accessibility team Amsterdam</DetailsItem>
          <DetailsItem
            term="Phone"
            icon="material-symbols:call-outline-rounded"
            term-hidden
          >
            <Button
              variant="link"
              to="tel:+31201234567"
              label="+31 20 123 45 67"
            />
          </DetailsItem>
          <DetailsItem
            term="Email"
            icon="material-symbols:mail-outline-rounded"
            term-hidden
          >
            <Button
              variant="link"
              to="mailto:audits@example.com"
              label="audits@example.com"
            />
          </DetailsItem>
        </DetailsList>
      </section>
    </section>

    <section class="demo-section" aria-labelledby="details-list-fit">
      <SectionHeader
        id="details-list-fit"
        :level="2"
        font-size="xxl"
        title="As wide as its content"
      />
      <p class="demo-hint">
        A DetailsList takes the width of its container and adds none of its own,
        so in a block that is as wide as its content, such as this one at the
        end of a row, it would wrap every value. With <code>fit</code> the list
        is as wide as its longest pair and never becomes columns.
      </p>

      <div class="details-list-row">
        <section aria-labelledby="details-list-fit-contact">
          <SectionHeader
            id="details-list-fit-contact"
            :level="3"
            title="Provided by"
          />
          <DetailsList font-size="xs" fit>
            <DetailsItem
              term="Email"
              icon="material-symbols:mail-outline-rounded"
              term-hidden
            >
              <Button
                variant="link"
                to="mailto:accessibility-audits@example.com"
                label="accessibility-audits@example.com"
              />
            </DetailsItem>
            <DetailsItem
              term="Website"
              icon="material-symbols:link-rounded"
              term-hidden
            >
              <Button
                variant="link"
                to="https://example.com"
                label="example.com"
              />
            </DetailsItem>
          </DetailsList>
        </section>
      </div>
    </section>

    <section class="demo-section" aria-labelledby="details-list-values">
      <SectionHeader
        id="details-list-values"
        :level="2"
        font-size="xxl"
        title="Several values for one term"
      />
      <p class="demo-hint">
        HTML lets one term have several definitions. <code>values</code> takes
        an array and renders one <code>dd</code> for each item, as text, or
        through the <code>value</code> slot when a value needs markup; the slot
        gets the <code>value</code> and its <code>index</code>. In columns the
        term stands beside the first value and the others line up under it;
        stacked, they follow the term. The values of one term are closer
        together than the pairs. An empty array renders no pair at all, so a
        term without values never shows. <code>values</code> takes the place of
        the content: a DetailsItem with both warns in development.
      </p>

      <Card>
        <SectionHeader :level="3" title="Monitor" />
        <DetailsList>
          <DetailsItem term="Product">Web shop</DetailsItem>
          <DetailsItem term="Start URLs" :values="startUrls" />
          <DetailsItem term="Skip" :values="skipPaths">
            <template #value="{ value }">
              <code>{{ value }}</code>
            </template>
          </DetailsItem>
          <DetailsItem term="Most pages">500</DetailsItem>
        </DetailsList>
      </Card>

      <Card>
        <pre><code>{{ valuesCode }}</code></pre>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="details-list-grid">
      <SectionHeader
        id="details-list-grid"
        :level="2"
        font-size="xxl"
        title="Several pairs per row"
      />
      <p class="demo-hint">
        DetailsList has no layout prop. A card that shows its pairs stacked,
        several to a row, puts DetailsItem children in a <code>dl</code> of its
        own and sets the grid on that <code>dl</code>’s class: each pair keeps
        the term above its value and the layer’s term style.
      </p>

      <Card>
        <dl class="details-list-product">
          <DetailsItem term="Type">Website</DetailsItem>
          <DetailsItem term="Monitor">On</DetailsItem>
          <DetailsItem term="Next scan">
            <DateTime datetime="2026-12-20T06:00:00Z" />
          </DetailsItem>
          <DetailsItem term="Address" class="details-list-product-wide">
            {{ longUrl }}
          </DetailsItem>
        </dl>
      </Card>

      <Card>
        <pre><code>{{ `<dl class="product-card-details">
  <DetailsItem term="Type">Website</DetailsItem>
  …
</dl>

.product-card-details {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 12rem), 1fr));
  gap: 0.75rem 1.5rem;
  margin: 0;
}` }}</code></pre>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="details-list-look">
      <SectionHeader
        id="details-list-look"
        :level="2"
        font-size="xxl"
        title="Changing the look"
      />
      <p class="demo-hint">
        A project sets the space between the pairs and between the columns in
        its <code>main.css</code>: <code>--details-list-gap</code> is
        <code>var(--flow-lg)</code> by default,
        <code>--details-list-column-gap</code> <code>var(--flow-xl)</code>, both
        in the em of the list’s font size. Once the list is two columns, the
        term column is <code>--details-list-term-column</code>,
        <code>fit-content(40%)</code> by default: as wide as its longest term,
        up to 40% of the list. A list whose terms must stay on one line sets
        <code>fit-content(60%)</code> on a class of its own; two lists that must
        share one value edge set the same fixed width, such as <code>65%</code>.
      </p>

      <Card>
        <pre><code>{{ `:root {
  --details-list-gap: 1rem;
  --details-list-column-gap: 2rem;
}` }}</code></pre>
      </Card>

      <p class="demo-hint">
        Stacked terms are always grey; in columns they have the normal text
        colour. <code>term-color="grey"</code> makes them grey in columns too,
        where the colour is then the only difference between a term and its
        value. It also sets the colour of an icon that stands for its term,
        which sits beside its value at every width.
      </p>

      <Card>
        <SectionHeader :level="3" title="Grey terms" />
        <DetailsList term-color="grey">
          <DetailsItem term="Client">Example Ltd.</DetailsItem>
          <DetailsItem term="Reviewer">Sam Jansen</DetailsItem>
        </DetailsList>
      </Card>

      <p class="demo-hint">
        <code>columns-from="20em"</code> makes the list two columns from 20em
        (320px at <code>md</code>) in place of 24em, for two lists side by side
        in a card. This box is 22em wide: without <code>columns-from</code> its
        list would stack.
      </p>

      <Card>
        <div class="details-list-box details-list-box--20em">
          <DetailsList columns-from="20em">
            <DetailsItem term="Audit type">WCAG 2.2 AA</DetailsItem>
            <DetailsItem term="Version">1.0</DetailsItem>
            <DetailsItem term="Language">Dutch</DetailsItem>
          </DetailsList>
        </div>
      </Card>

      <p class="demo-hint">
        Two lists under a sub-heading, 25em wide, with
        <code>--details-list-term-column: 65%</code>: every term stays on one
        line (at the default 40% the longest would wrap), and the values of both
        lists share one edge, where <code>fit-content()</code> would size each
        list’s column to its own longest term.
      </p>

      <Card>
        <section
          class="details-list-box details-list-box--plan"
          aria-labelledby="details-list-plan"
        >
          <SectionHeader
            id="details-list-plan"
            :level="3"
            title="Subscription"
          />
          <DetailsList class="details-list-plan">
            <DetailsItem term="Subscription type">Pro</DetailsItem>
            <DetailsItem term="Remaining audits this calendar year">
              12
            </DetailsItem>
          </DetailsList>
          <SectionHeader
            :level="4"
            title="Features"
            class="details-list-plan-features"
          />
          <DetailsList class="details-list-plan">
            <DetailsItem term="Maximum file size">20 MB</DetailsItem>
            <DetailsItem term="Notes">Yes</DetailsItem>
          </DetailsList>
        </section>
        <pre><code>{{ `.details-list-plan {
  --details-list-term-column: 65%;
}` }}</code></pre>
      </Card>

      <p class="demo-hint">
        One list in two halves, such as an audit’s details beside its planning:
        <code>--details-list-columns</code> replaces the list’s two tracks with
        four, and <code>--details-item-column</code> on a class of each item
        puts it in the first half (<code>1 / 3</code>) or the second (<code
          >3 / 5</code
        >). An item without it spans the whole row, and its value takes every
        track after its term, as the description here. Both are set from a
        container width of 40rem; under it the list is one half, and under 24em
        it stacks. Neither property is inherited, so a list inside a value keeps
        its own columns.
      </p>

      <Card class="details-list-halves-card">
        <DetailsList class="details-list-halves">
          <DetailsItem term="Standard" class="details-list-half-start">
            WCAG 2.2 AA
          </DetailsItem>
          <DetailsItem term="Version" class="details-list-half-start">
            1.0
          </DetailsItem>
          <DetailsItem term="Auditor" class="details-list-half-start">
            Anna de Vries
          </DetailsItem>
          <DetailsItem term="Start date" class="details-list-half-end">
            <DateTime datetime="2026-03-12T09:00:00Z" />
          </DetailsItem>
          <DetailsItem term="Due date" class="details-list-half-end">
            <DateTime datetime="2026-04-09T09:00:00Z" />
          </DetailsItem>
          <DetailsItem term="Description">
            The web shop and its checkout, on desktop and mobile, with the
            account pages a customer reaches after signing in.
          </DetailsItem>
        </DetailsList>
        <pre><code>{{ halvesCode }}</code></pre>
      </Card>
    </section>
  </div>
</template>

<style>
.details-list-row {
  display: flex;
  justify-content: flex-end;
}

.demo-page.details-list-page {
  .card {
    margin-block-end: var(--space-md);
  }

  .details-list-size {
    max-inline-size: 12rem;
    margin-block-end: var(--space-md);
  }

  .details-list-widths {
    display: grid;
    gap: var(--space-md);
  }

  .details-list-box {
    border: 1px dashed var(--color-grey-light);
    border-radius: var(--radius-md);
    padding: var(--space-md);
  }

  .details-list-box--narrow {
    max-inline-size: 16rem;
  }

  .details-list-box--20em {
    max-inline-size: calc(22em + 2rem + 2px);
  }

  .details-list-box--plan {
    max-inline-size: calc(25em + 2rem + 2px);
    margin-block-end: var(--space-md);
  }

  .details-list-plan {
    --details-list-term-column: 65%;
  }

  .details-list-plan-features {
    margin-block-start: var(--space-xl);
  }

  .details-list-box--contact {
    max-inline-size: 14rem;
  }

  .details-list-halves-card {
    container-type: inline-size;

    pre {
      margin-block-start: var(--space-xl);
    }
  }

  @container (width >= 40rem) {
    .details-list-halves {
      --details-list-columns: auto minmax(0, 1fr) auto minmax(0, 1fr);
    }

    .details-list-half-start {
      --details-item-column: 1 / 3;
    }

    .details-list-half-end {
      --details-item-column: 3 / 5;
    }
  }

  .details-list-product {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 12rem), 1fr));
    gap: var(--space-sm) var(--space-xl);
    margin: 0;
  }

  .details-list-product-wide {
    grid-column: 1 / -1;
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
