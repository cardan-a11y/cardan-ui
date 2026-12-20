<script setup lang="ts">
useHead({ title: 'Breadcrumbs' });

const trail: BreadcrumbItem[] = [
  { label: 'Home', to: '/' },
  { label: 'Tabs', to: '/tabs' },
  { label: 'Breadcrumbs' },
];

const longTrail: BreadcrumbItem[] = [
  { label: 'Home', to: '/' },
  { label: 'Kennisbank', to: '/text', lang: 'nl' },
  { label: 'Webinars digitale toegankelijkheid', to: '/video', lang: 'nl' },
  {
    label:
      'Hoe volwassen is je organisatie in digitale toegankelijkheid? Webinar Accessibility Maturity Model',
    lang: 'nl',
  },
];

// Not in the template, where Prettier would format it as HTML
const skipExample = [
  '```html',
  `<Breadcrumbs :items="trail" />

<SkipTarget>
  <h1>…</h1>
</SkipTarget>`,
  '```',
].join('\n');
</script>

<template>
  <div class="demo-page breadcrumbs-page">
    <p class="demo-eyebrow">Layout</p>
    <h1>Breadcrumbs</h1>
    <p class="demo-lead">
      A trail of links to the parent pages of the current page, so a user sees
      where the page sits in the site. It follows the APG
      <Button
        label="breadcrumb"
        to="https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb"
        variant="link"
        target="_blank"
      />
      pattern.
    </p>

    <section class="demo-section" aria-labelledby="breadcrumbs-trail">
      <h2 id="breadcrumbs-trail">Trail</h2>
      <p class="demo-hint">
        <code>items</code> is the trail in order, home included. The last item
        is the current page and needs no <code>to</code>.
      </p>

      <Card>
        <Breadcrumbs :items="trail" in-content />

        <code
          >{{ `<Breadcrumbs
            :items="[
              { label: 'Home', to: '/' },
              { label: 'Tabs', to: '/tabs' },
              { label: 'Breadcrumbs' },
            ]"
          />` }}</code
        >
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="breadcrumbs-long">
      <h2 id="breadcrumbs-long">A long trail</h2>
      <p class="demo-hint">
        The trail wraps where it runs out of room, and a long title breaks
        inside its own item. These items are Dutch on an English page, so each
        has a <code>lang</code>.
      </p>

      <Card>
        <Breadcrumbs
          :items="longTrail"
          label="Breadcrumb, long trail"
          in-content
        />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="breadcrumbs-space">
      <h2 id="breadcrumbs-space">The space under the trail</h2>
      <p class="demo-hint">
        A trail at the top of a page keeps <code>--space-md</code> under it, so
        the page sets no margin on what follows: the content, the skeleton that
        stands in for it while it loads, and an error all start at the same
        height. <code>--breadcrumbs-gap</code> on a class of the project's own
        sets another distance. A trail with <code>in-content</code>, as in the
        examples on this page, has no space of its own: what it stands in spaces
        it. Where the trail is an item of a grid or a flex column with a gap,
        the gap already spaces it, and the project sets
        <code>--breadcrumbs-gap: 0</code>.
      </p>
    </section>

    <section class="demo-section" aria-labelledby="breadcrumbs-skip">
      <h2 id="breadcrumbs-skip">The skip link passes the trail</h2>
      <p class="demo-hint">
        A trail repeats at the top of the pages, so "Skip to main content" has
        to land past it. Inside <code>AppMain</code>, the page's content after
        the trail goes in a <code>SkipTarget</code>, which takes the skip link's
        target over from <code>&lt;main&gt;</code>.
      </p>

      <Card>
        <MarkdownPreview :content="skipExample" class="breadcrumbs-skip-code" />

        <ul class="a11y-list">
          <li>
            In development and in tests the trail warns in the console when it
            is inside the skip link's target; a test's console guard fails on
            that warning.
          </li>
          <li>
            A trail that is part of the content, such as a folder's path or the
            examples on this page, takes <code>in-content</code> and is not
            checked.
          </li>
          <li>
            A project's own navigation of this kind joins the check with
            <code>useSkipPast()</code>, and <code>skipLinkLanding()</code> in
            <code>test/browser/helpers.ts</code> follows the skip link on a page
            and lists what it did not pass.
          </li>
        </ul>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="breadcrumbs-a11y">
      <h2 id="breadcrumbs-a11y">Accessibility requirements</h2>

      <Card>
        <ul class="a11y-list">
          <li>
            The trail is a <code>nav</code> landmark with a name: "Breadcrumb"
            in the page's language, or the <code>label</code> prop. Two trails
            on a page need different names.
          </li>

          <li>
            The links are in an ordered list, so a screen reader says how many
            steps the trail has.
          </li>

          <li>
            The last item is the current page: text with
            <code>aria-current="page"</code>, not a link to the page you are on.
          </li>

          <li>
            The slash between the items is decoration. It is CSS generated
            content with an empty alternative text (<code
              >content: '/' / ''</code
            >), so a screen reader does not read it.
          </li>

          <li>
            An item in another language than the page has a
            <code>lang</code>.
          </li>
        </ul>
      </Card>
    </section>
  </div>
</template>

<style>
.breadcrumbs-page {
  .card {
    margin-block-end: 0;
  }

  .card > code {
    display: block;
    margin-block-start: var(--space-md);
    overflow-wrap: anywhere;
  }

  .breadcrumbs-skip-code {
    margin-block-end: var(--space-md);

    pre {
      word-break: normal;
    }
  }

  .a11y-list {
    margin-block: 0;
  }
}
</style>
