<script setup lang="ts">
useHead({ title: 'Cards & graphics' });

const deliverables = ['WCAG 2.2 report', 'Improvement plan', 'Statement'];

const steps = [
  {
    icon: 'material-symbols:explore-outline-rounded',
    title: 'Explore',
    text: 'Agree on the situation, the level of knowledge and the goals.',
  },
  {
    icon: 'material-symbols:fact-check-outline-rounded',
    title: 'Examine',
    text: 'Audits show where digital accessibility stands today.',
  },
  {
    icon: 'material-symbols:trending-up-rounded',
    title: 'Improve',
    text: 'Training and hands-on support for designers and developers.',
  },
  {
    icon: 'material-symbols:all-inclusive',
    title: 'Embed',
    text: 'Accessibility anchored in teams, processes and decisions.',
  },
];

const circles = [
  { tone: 'accent', label: 'Certificate', title: 'CPACC Preparation' },
  { tone: 'white', label: 'Light', title: 'The brand guide' },
  { tone: 'green-bg', label: 'Light green', title: 'Sector insights' },
];

const linkCards = [
  {
    to: '/details-list',
    title: 'Details list',
    text: 'Labels with their values, in columns once there is room.',
  },
  {
    to: '/row-list',
    title: 'Row list',
    text: 'Rows with a line between them, for a list in a card.',
  },
];

const saved = ref(false);

const tintedPosts = [
  {
    tone: 'accent-bg',
    label: 'Webinar · 1:1',
    title: 'The EAA: what to arrange before June?',
  },
  {
    tone: 'secondary',
    label: 'Customer story · 1:1',
    title: 'From audit to two million customers',
  },
  {
    tone: 'green-bg',
    label: 'Academy · 1:1',
    title: 'CPACC training starts in January',
  },
];
</script>

<template>
  <div class="demo-page cards-page">
    <p class="demo-eyebrow">Brand</p>
    <h1>Cards & graphics</h1>
    <p class="demo-lead">
      Surface, line and circle. Flat and calm: a tint groups content, never a
      shadow.
    </p>

    <section class="demo-section" aria-labelledby="cards-surface">
      <h2 id="cards-surface">The surface</h2>
      <p class="demo-hint">
        A block has <code>--radius-xl</code>, a card inside it
        <code>--radius-lg</code>. A card on the page gets a 1px border, a tinted
        block none.
      </p>
      <p class="demo-hint">
        On a tint, text and icons are <code>--color-text</code>: the tint groups
        or highlights what is on it, such as a tinted card, a section or a
        selected option, and the text stays as it is anywhere else. The tint's
        own <code>-text</code> color, such as <code>--color-green-text</code> on
        <code>--color-green-bg</code>, is for the few words or icons whose color
        is the message: a status or a message whose color says what kind it is
        (Callout, ErrorMessage, a chip), or a link or accent on the tint. Never
        another color's <code>-text</code> on a tint, and no
        <code>--color-grey-text</code>: an EmptyMessage goes on a regular card.
      </p>

      <div class="demo-grid">
        <Card
          background-color="accent-bg"
          border-color="transparent"
          border-radius="xl"
        >
          <Icon name="material-symbols:account-balance-outline-rounded" />
          <h3>Government</h3>
          <p>Know where you stand with the law.</p>
          <Icon
            name="material-symbols:chevron-right-rounded"
            class="cards-end"
          />
        </Card>

        <Card
          background-color="secondary"
          border-color="transparent"
          border-radius="xl"
        >
          <Icon name="material-symbols:fact-check-outline-rounded" />
          <h3>Audits</h3>
          <p>A final verdict on your compliance, with a clear plan.</p>
          <Button
            variant="black"
            size="sm"
            label="Plan an audit"
            class="cards-end"
          />
        </Card>

        <Card
          background-color="green-bg"
          border-color="transparent"
          border-radius="xl"
        >
          <Icon name="material-symbols:checklist-rounded" />
          <h3>What you get</h3>
          <ul role="list">
            <li v-for="item in deliverables" :key="item">
              <Icon name="material-symbols:check-rounded" />
              {{ item }}
            </li>
          </ul>
        </Card>

        <Card border-radius="xl">
          <Icon name="material-symbols:trending-up-rounded" />
          <h3>Customer satisfaction</h3>
          <p class="cards-figure"><span>+</span>15%</p>
          <p class="cards-end cards-note">Sample data</p>
        </Card>
      </div>

      <pre><code>&lt;Card background-color="accent-bg" border-color="transparent" border-radius="xl"&gt;</code></pre>
    </section>

    <section class="demo-section" aria-labelledby="cards-link">
      <h2 id="cards-link">A card that is one link</h2>
      <p class="demo-hint">
        The link sits in the heading, so the heading's text is its name, and
        takes <code>stretched</code>: its target covers the card. The Card
        notices it by itself (no prop): a click anywhere follows the link, the
        card turns <code>--color-white</code> on hover and its focus ring goes
        around the whole card. A <code>link</code> link reads as the card's
        title: the text's colour and no underline, also on hover, where the
        card's background is the feedback (forced colors keep the underline,
        since they draw no hover background). Another control in the card, such
        as the third card's button, keeps its own click without a class, and an
        icon lets the click through to the link, such as the last card's arrow.
        Text in such a card cannot be selected with the pointer: a press on it
        is a press on the link.
      </p>
      <p class="demo-hint">
        The last card has <code>padding-block="0"</code> and
        <code>padding-inline="0"</code>, so its picture reaches the edges; a
        padding prop holds at every width, where a Card without one takes 1rem
        at the sides under 480px.
      </p>

      <ul role="list" class="demo-grid cards-links">
        <Card is="li" v-for="card in linkCards" :key="card.to">
          <h3>
            <Button
              :to="card.to"
              :label="card.title"
              variant="link"
              font-weight="semibold"
              stretched
            />
          </h3>
          <p>{{ card.text }}</p>
        </Card>

        <Card is="li">
          <h3 id="cards-link-page-header">
            <Button
              to="/page-header"
              label="Page header"
              variant="link"
              font-weight="semibold"
              stretched
            />
          </h3>
          <p>The title row of a page, with its actions beside it.</p>
          <Button
            :label="saved ? 'Saved' : 'Save'"
            :icon="
              saved
                ? 'material-symbols:bookmark-rounded'
                : 'material-symbols:bookmark-outline-rounded'
            "
            size="sm"
            aria-describedby="cards-link-page-header"
            class="cards-end"
            @click="saved = !saved"
          />
        </Card>

        <Card is="li" padding-block="0" padding-inline="0">
          <div
            class="cards-art brand-circle cards-art--accent-bg cards-link-art"
          />
          <div class="cards-link-body">
            <h3>
              <Button
                to="/divider"
                label="Divider"
                variant="link"
                font-weight="semibold"
                stretched
              />
            </h3>
            <p>A line between two sections, with the space around it.</p>
            <Icon
              name="material-symbols:arrow-forward-rounded"
              class="cards-end cards-link-arrow"
            />
          </div>
        </Card>
      </ul>
      <p role="status" class="cards-link-status">
        {{ saved ? 'Page header is saved.' : '' }}
      </p>

      <pre><code>&lt;Card&gt;
  &lt;h3&gt;&lt;Button to="/row-list" label="Row list" variant="link" stretched /&gt;&lt;/h3&gt;
  &lt;p&gt;Rows with a line between them, for a list in a card.&lt;/p&gt;
&lt;/Card&gt;</code></pre>
    </section>

    <section class="demo-section" aria-labelledby="cards-line">
      <h2 id="cards-line">Block with a line</h2>
      <p class="demo-hint">
        For steps in a fixed order. No surface, no frame: a 1px line in
        <code>--color-grey-text</code> at the start of the text.
      </p>

      <ol role="list" class="demo-grid cards-steps">
        <li v-for="step in steps" :key="step.title">
          <Icon :name="step.icon" />
          <h3>{{ step.title }}</h3>
          <p>{{ step.text }}</p>
        </li>
      </ol>
    </section>

    <section class="demo-section" aria-labelledby="cards-circle">
      <h2 id="cards-circle">The circle</h2>
      <p class="demo-hint">
        One large circle, centred, a third to half of it in view. Always one
        tone darker than its surface: purple, green, their tints, beige or
        white. In the playground: <code>.brand-circle</code>.
      </p>

      <div class="demo-grid">
        <div
          v-for="circle in circles"
          :key="circle.tone"
          :class="['cards-art', 'brand-circle', `cards-art--${circle.tone}`]"
        >
          <span class="cards-art-label">{{ circle.label }}</span>
          <strong>{{ circle.title }}</strong>
        </div>
      </div>
    </section>

    <section class="demo-section" aria-labelledby="cards-examples">
      <h2 id="cards-examples">Examples</h2>
      <p class="demo-hint">
        A fixed structure: the label on top, the title 24px below it, the logo
        at the bottom. So the title starts in the same place everywhere.
      </p>

      <div class="demo-grid cards-posts">
        <div class="cards-art brand-circle cards-art--accent">
          <span class="cards-art-label">LinkedIn · 1:1</span>
          <strong>1 in 4 people gets stuck online.</strong>
          <CardanLogo variant="white" />
        </div>

        <div class="cards-art brand-circle cards-art--white">
          <CardanLogo />
          <div class="cards-art-stack">
            <Chip color="green" label="Certificate" size="sm" />
            <strong>CPACC Preparation</strong>
            <span>Cardan Academy</span>
          </div>
        </div>

        <div class="cards-art brand-circle cards-art--green light-mode">
          <span class="cards-art-label">Event · 1:1</span>
          <strong>The EAA in practice</strong>
          <CardanLogo variant="white" />
        </div>

        <div
          v-for="post in tintedPosts"
          :key="post.tone"
          :class="['cards-art', 'cards-art--tinted', `cards-art--${post.tone}`]"
        >
          <span class="cards-art-label">{{ post.label }}</span>
          <strong>{{ post.title }}</strong>
          <CardanLogo />
        </div>
      </div>
    </section>
  </div>
</template>

<style>
.cards-page {
  .demo-grid {
    --demo-column: 13rem;
  }

  .card {
    display: flex;
    flex-direction: column;
    align-items: start;
    gap: var(--space-sm);
    margin-block-end: 0;

    h3,
    p {
      margin-block: 0;
    }

    h3 {
      font-size: var(--font-size-lg);
    }

    > .iconify {
      font-size: var(--font-size-xxl);
    }

    ul {
      display: grid;
      gap: var(--space-xs);

      li {
        display: flex;
        gap: var(--space-xs);
      }

      .iconify {
        flex: none;
        font-size: var(--font-size-md);
        block-size: 1lh;
      }
    }

    .cards-end {
      margin-block-start: auto;
    }

    .cards-figure {
      font-size: var(--font-size-xxxxl);
      font-weight: var(--font-weight-bold);
      line-height: 1;

      span {
        color: var(--color-green-text);
      }
    }

    .cards-note {
      padding-block-start: var(--space-xs);
      font-size: var(--font-size-sm);
    }
  }

  pre {
    margin-block: var(--space-xl) 0;
  }

  .cards-art.cards-link-art {
    align-self: stretch;
    aspect-ratio: 16 / 9;
    padding: 0;
    border-start-start-radius: calc(var(--radius-lg) - 1px);
    border-start-end-radius: calc(var(--radius-lg) - 1px);
    border-end-start-radius: 0;
    border-end-end-radius: 0;
  }

  .cards-link-body {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: start;
    align-self: stretch;
    gap: var(--space-sm);
    padding: var(--space-lg);
  }

  .cards-link-arrow {
    font-size: var(--font-size-xl);
  }

  .cards-link-status {
    margin-block: var(--space-sm) 0;
    min-block-size: 1lh;
  }

  .cards-steps {
    gap: var(--space-xl);

    li {
      display: grid;
      align-content: start;
      gap: var(--space-sm);
      padding-inline: var(--space-xxl) var(--space-xl);
      border-inline-start: 1px solid var(--color-grey-text);
    }

    h3,
    p {
      margin-block: 0;
    }

    h3 {
      font-size: var(--font-size-xxl);
    }

    .iconify {
      font-size: var(--font-size-xxl);
    }
  }

  .cards-art {
    --brand-circle-color: color-mix(
      in srgb,
      var(--cards-art-bg),
      var(--color-text) 6%
    );

    display: flex;
    flex-direction: column;
    gap: 0.375rem;
    aspect-ratio: 4 / 3;
    padding: var(--space-xl);
    border-radius: var(--radius-xl);
    background-color: var(--cards-art-bg);
    line-height: var(--line-height-heading);

    strong {
      font-size: var(--font-size-xxl);
    }

    .cards-art-label {
      font-size: var(--font-size-sm);
      font-weight: var(--font-weight-semibold);
    }
  }

  .cards-art--accent {
    --cards-art-bg: var(--color-accent);
    --brand-circle-color: color-mix(in srgb, var(--color-accent), black 12%);

    color: var(--color-on-accent);
  }

  /* Fixed artwork, like the logo: white on dark green in both modes */
  .cards-art--green {
    --cards-art-bg: var(--color-green-text);
    --brand-circle-color: color-mix(
      in srgb,
      var(--color-green-text),
      black 12%
    );

    color: var(--color-white);
  }

  .cards-art--white {
    --cards-art-bg: var(--color-white);
  }

  .cards-art--accent-bg {
    --cards-art-bg: var(--color-accent-bg);
  }

  .cards-art--green-bg {
    --cards-art-bg: var(--color-green-bg);
  }

  .cards-art--secondary {
    --cards-art-bg: var(--color-secondary);
  }

  .cards-posts {
    --demo-column: 16rem;

    .cards-art {
      --brand-circle-size: 160%;
      --brand-circle-top: 66%;

      justify-content: space-between;
      aspect-ratio: 1;
      padding: 1.75rem;

      strong {
        max-inline-size: 90%;
        font-size: clamp(1.5rem, 2.4vw, 1.875rem);
        line-height: 1.15;
      }
    }

    .cards-art--tinted {
      justify-content: start;

      strong {
        margin-block-start: 1.125rem;
      }

      .cardan-logo {
        margin-block-start: auto;
      }
    }

    .cards-art-stack {
      display: grid;
      justify-items: start;
      gap: 0.625rem;

      span:last-child {
        font-size: var(--font-size-sm);
      }
    }
  }
}
</style>
