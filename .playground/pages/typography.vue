<script setup lang="ts">
useHead({ title: 'Typography' });

const weights = [
  { name: 'Regular', token: '--font-weight-regular', value: 400 },
  { name: 'Medium', token: '--font-weight-medium', value: 500 },
  { name: 'SemiBold', token: '--font-weight-semibold', value: 600 },
  { name: 'Bold', token: '--font-weight-bold', value: 700 },
  { name: 'ExtraBold', token: '--font-weight-extrabold', value: 800 },
];

const scale = [
  {
    size: 'xxxxl',
    px: 48,
    use: 'Heading 1, display',
    sample: 'Our method',
    weight: 'bold',
  },
  {
    size: 'xxxl',
    px: 32,
    use: 'Heading 2',
    sample: 'Accessibility as a service',
    weight: 'bold',
  },
  {
    size: 'xxl',
    px: 24,
    use: 'Heading 3',
    sample: 'Continuous WCAG monitoring',
    weight: 'bold',
  },
  {
    size: 'xl',
    px: 20,
    use: 'Small heading, lead',
    sample: 'Every audit ends in a clear report',
    weight: 'semibold',
  },
  {
    size: 'lg',
    px: 18,
    use: 'Intro',
    sample: 'From first awareness to full implementation.',
  },
  {
    size: 'md',
    px: 16,
    use: 'Body text',
    sample: 'One in four people runs into a digital barrier every day.',
  },
  { size: 'sm', px: 14, use: 'Label, hint', sample: 'Plan a free intake' },
  { size: 'xs', px: 12, use: 'Chip, caption', sample: 'Sample data' },
  {
    size: 'xxs',
    px: 10,
    use: 'Badge only',
    sample: 'NEW',
    weight: 'medium',
  },
];

const lineHeights = [
  { token: '--line-height', value: '1.55', use: 'Running text.' },
  { token: '--line-height-heading', value: '1.25', use: 'Headings.' },
  {
    token: '--line-height-ui',
    value: '1.25',
    use: 'Buttons, inputs, labels.',
  },
];

const flow = [
  {
    token: '--flow-xxs',
    value: '0.125em',
    use: 'A label to a field in the compact Markdown editor.',
  },
  {
    token: '--flow-xs',
    value: '0.25em',
    use: 'A label to its field, an instruction to its field, the icon in a chip or an error line.',
  },
  {
    token: '--flow-sm',
    value: '0.35em',
    use: 'A label or legend to its "required" chip or tooltip; list items in Prose.',
  },
  {
    token: '--flow-md',
    value: '0.5em',
    use: 'An icon to its text in a button or a message; a small legend to its options.',
  },
  {
    token: '--flow-lg',
    value: '0.75em',
    use: 'A heading to its text; a group legend to its options.',
  },
  {
    token: '--flow-xl',
    value: '1.25em',
    use: 'Between paragraphs and other blocks.',
  },
  {
    token: '--flow-xxl',
    value: '2em',
    use: 'Before a heading or a new section, such as a form after its intro.',
  },
];

const space = [
  {
    token: '--space-xxs',
    value: '0.25rem',
    use: 'An icon button to its neighbour; the room an outline needs.',
  },
  {
    token: '--space-xs',
    value: '0.5rem',
    use: 'The items of a toolbar or a chip row.',
  },
  {
    token: '--space-sm',
    value: '0.75rem',
    use: 'The buttons of a ButtonGroup; the rows of a RowList; the page padding on a phone.',
  },
  {
    token: '--space-md',
    value: '1rem',
    use: 'The default gap: the fields of a form, the cards of a small grid.',
  },
  { token: '--space-lg', value: '1.25rem', use: "A Card's block padding." },
  {
    token: '--space-xl',
    value: '1.5rem',
    use: "A Card's inline padding; the columns of a grid; the page padding from 480px.",
  },
  {
    token: '--space-xxl',
    value: '2rem',
    use: 'A sidebar to the content beside it; two sections of a page.',
  },
  {
    token: '--space-xxxl',
    value: '2.5rem',
    use: "The space above a page's content.",
  },
  {
    token: '--space-xxxxl',
    value: '4rem',
    use: "The space under a page's content.",
  },
];

const rules = [
  {
    title: 'One typeface',
    text: 'Hanken Grotesk for everything, Arial as fallback. Inputs use the system font.',
  },
  {
    title: 'Tokens, not pixels',
    text: 'Size with --font-size-*, or the font-size prop of a component: font-size="lg".',
  },
  {
    title: 'Headings by level',
    text: 'Pick h1 to h6 for the outline, never for the size. h-tag sets the level on a component.',
  },
  {
    title: 'About 75 characters a line',
    text: 'Space is accessibility too. Running text stops at about 75 characters: max-inline-size: 75ch.',
  },
];

const weightUses = [
  {
    name: 'Regular 400',
    token: '--font-weight-regular',
    use: 'Body text and intro. Anything lighter is harder to read on a screen that is not retina.',
  },
  {
    name: 'Medium 500',
    token: '--font-weight-medium',
    use: 'Labels, buttons, quotes and the smallest size, xxs. A little extra weight keeps small text legible, and sets a quote apart without italics.',
  },
  {
    name: 'SemiBold 600',
    token: '--font-weight-semibold',
    use: 'To vary. It gives a busy layout room to breathe where Bold would weigh too much.',
  },
  {
    name: 'Bold 700',
    token: '--font-weight-bold',
    use: 'Headings, from display to h3.',
  },
];

const { formatNumber: number } = useNumber();
const grade = computed(() => number(8.2, { decimals: 1 }));

const lines = ref(1);
const text = ref(
  'Lorem ipsum dolor sit amet, consectetur adipisicing elit. Sequi est, amet quae placeat odit officia inventore rerum ad pariatur a minima quos ut deleniti aperiam qui eligendi id dolores distinctio. Lorem, ipsum dolor sit amet consectetur adipisicing elit. Ipsa consectetur corrupti ad blanditiis ratione tempora modi labore, esse facilis in eos distinctio aperiam repellendus ab earum qui commodi officiis eveniet.',
);
</script>

<template>
  <div class="demo-page typography-page">
    <p class="demo-eyebrow">Brand</p>
    <h1>Typography</h1>
    <p class="demo-lead">
      Hanken Grotesk for everything: open, easy to read and free. Clother is
      only for the wordmark, and is a shape in the logo already.
    </p>

    <div class="typography-specimen">
      <span class="typography-aa" aria-hidden="true">Aa</span>

      <div>
        <p class="typography-alphabet">
          ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789 € %
          &amp; ?!
        </p>

        <ul role="list" class="typography-weights">
          <li
            v-for="weight in weights"
            :key="weight.token"
            :style="{ '--weight': `var(${weight.token})` }"
          >
            <span>{{ weight.name }} {{ weight.value }}</span>
            <code>{{ weight.token }}</code>
          </li>
        </ul>
      </div>
    </div>

    <ul role="list" class="demo-grid demo-tips typography-rules">
      <li v-for="rule in rules" :key="rule.title" class="demo-tile">
        <strong>{{ rule.title }}</strong>
        <span>{{ rule.text }}</span>
      </li>
    </ul>

    <section class="demo-section" aria-labelledby="typography-scale">
      <h2 id="typography-scale">Scale</h2>
      <p class="demo-hint">
        Nine sizes. <code>h1</code> grows from 32 to 48px with the window,
        <code>h2</code> is <code>xxxl</code> and <code>h3</code> is
        <code>xxl</code> by default.
      </p>

      <ul role="list" class="typography-scale">
        <li v-for="step in scale" :key="step.size">
          <div class="typography-scale-meta">
            <code>--font-size-{{ step.size }}</code>
            <span>{{ step.px }}px · {{ step.use }}</span>
          </div>

          <p
            :style="{
              '--sample-size': `var(--font-size-${step.size})`,
              '--sample-weight': `var(--font-weight-${step.weight ?? 'regular'})`,
            }"
          >
            {{ step.sample }}
          </p>
        </li>
      </ul>
    </section>

    <section class="demo-section" aria-labelledby="typography-weight">
      <h2 id="typography-weight">Weight</h2>
      <p class="demo-hint">
        Each weight has its own job. Body text is Regular and headings are Bold,
        as the brand book sets them; the steps in between add legibility or
        variation.
      </p>

      <ul role="list" class="demo-grid demo-tips typography-weight-uses">
        <li
          v-for="weight in weightUses"
          :key="weight.token"
          class="demo-tile"
          :style="{ '--weight': `var(${weight.token})` }"
        >
          <strong>{{ weight.name }}</strong>
          <code>{{ weight.token }}</code>
          <span>{{ weight.use }}</span>
        </li>
      </ul>

      <h3>ExtraBold</h3>
      <Card class="typography-grade">
        <span>
          Exam result
          <Chip :label="grade" variant="solid" color="green" radius="full" />
        </span>
        <p>ExtraBold has one use: a figure in a chip, such as an exam grade.</p>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="typography-line-height">
      <h2 id="typography-line-height">Line height</h2>
      <p class="demo-hint">
        Set by the element already: use a token only where a component leaves
        it.
      </p>

      <ul role="list" class="demo-grid">
        <li v-for="item in lineHeights" :key="item.token" class="demo-tile">
          <code>{{ item.token }}</code>
          <strong>{{ item.value }}</strong>
          <span>{{ item.use }}</span>
        </li>
      </ul>
    </section>

    <section class="demo-section" aria-labelledby="typography-flow">
      <h2 id="typography-flow">Flow</h2>
      <p class="demo-hint">
        The space between a piece of text and what belongs to it: a label and
        its field, a heading and its paragraph, one block and the next. The
        steps are in em, so they follow the font size of the element that uses
        them: a margin of --flow-lg under a large heading is wider than under a
        small legend, and every gap grows when someone enlarges the text. Layout
        space between whole components is a step of the space scale below, in
        rem: it follows the page, not one piece of text. Prose reads the same
        steps for its rhythm.
      </p>

      <ul role="list" class="demo-grid">
        <li v-for="item in flow" :key="item.token" class="demo-tile">
          <code>{{ item.token }}</code>
          <strong>{{ item.value }}</strong>
          <span>{{ item.use }}</span>
        </li>
      </ul>
    </section>

    <section class="demo-section" aria-labelledby="typography-space">
      <h2 id="typography-space">Space</h2>
      <p class="demo-hint">
        The space between whole components: a gap, a margin or a padding. The
        steps are in rem, so they follow the page and not one piece of text. A
        gap, margin or padding whose value is one of these steps is written as
        the token, also as the default of a component's own property:
        <code>gap: var(--button-group-gap, var(--space-sm))</code>. A value
        between two steps, such as the padding that fits a control around its
        text, stays a plain value. Divider and Spacer take a step by its name:
        <code>size="md"</code> is <code>--space-md</code>. Skeleton's
        <code>size</code> is a height with names of its own, not a step of this
        scale.
      </p>

      <ul role="list" class="demo-grid">
        <li v-for="item in space" :key="item.token" class="demo-tile">
          <code>{{ item.token }}</code>
          <strong>{{ item.value }}</strong>
          <span>{{ item.use }}</span>
        </li>
      </ul>
    </section>

    <section class="demo-section" aria-labelledby="typography-elements">
      <h2 id="typography-elements">Text elements</h2>
      <p class="demo-hint">
        Styled by the tokens file, without a class. A list with
        <code>role="list"</code> loses its markers and indent. A quote is
        upright in Medium (<code>--font-weight-medium</code>), never italic: a
        longer stretch of italic text is harder to read, most of all for readers
        with dyslexia or low vision. The weight and the border at its start set
        a quote apart instead.
      </p>

      <Card class="typography-elements">
        <div>
          <h3>Unordered list</h3>
          <ul>
            <li v-for="n in 4" :key="n">This is a list item</li>
          </ul>
        </div>

        <div>
          <h3>Numbered list</h3>
          <ol>
            <li v-for="n in 4" :key="n">This is a list item</li>
          </ol>
        </div>

        <div>
          <h3>Details list</h3>
          <DetailsList>
            <DetailsItem v-for="n in 3" :key="n" term="Definition term">
              Definition description
            </DetailsItem>
          </DetailsList>
        </div>

        <div>
          <h3>Quote</h3>
          <blockquote>
            <p>Cardan showed us exactly where we stood.</p>
          </blockquote>
        </div>

        <div>
          <h3>Inline</h3>
          <p>
            A <a href="#typography-scale">link</a>, <strong>bold text</strong>,
            <code>code</code> and a key: <kbd>Esc</kbd>.
          </p>
        </div>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="typography-ellipsis">
      <SectionHeader
        id="typography-ellipsis"
        :level="2"
        font-size="xxl"
        title="Ellipsis"
      >
        <template #actions>
          <Popover icon="material-symbols:settings-rounded" :max-width="480">
            <div class="popover-settings-content">
              <h2>Props</h2>

              <div class="props-wrapper">
                <Input v-model.number="lines" type="number" label="lines" />
                <Textarea v-model="text" label="text" />
                <code>{{ `<Ellipsis :lines="${lines}"></Ellipsis>` }}</code>
              </div>
            </div>
          </Popover>
        </template>
      </SectionHeader>

      <p class="demo-hint">Cuts a text off after a number of lines.</p>

      <Card>
        <Ellipsis :lines="lines">
          {{ text }}
        </Ellipsis>
      </Card>
    </section>
  </div>
</template>

<style>
.typography-page {
  .typography-specimen {
    display: grid;
    gap: var(--space-xl) 3rem;
    align-items: center;
    margin-block-end: var(--space-md);
    padding: 1.75rem;
    border: 1px solid var(--card-border-color);
    border-radius: var(--radius-xl);
    background-color: var(--color-card-bg);

    @container (min-width: 720px) {
      grid-template-columns: auto 1fr;
      padding: var(--space-xxxl);
    }

    p {
      margin-block: 0 var(--space-xl);
      font-size: var(--font-size-lg);
      overflow-wrap: anywhere;
    }

    .typography-aa {
      font-size: 7.5rem;
      font-weight: var(--font-weight-bold);
      line-height: 1;
    }
  }

  .typography-weight-uses > li > strong {
    font-weight: var(--weight);
  }

  .typography-grade {
    display: grid;
    gap: var(--space-xs);
    font-size: var(--font-size-sm);

    p {
      margin-block: 0;
    }

    > span {
      display: flex;
      align-items: center;
      gap: var(--space-xs);
      color: var(--color-text);
      font-size: var(--font-size-lg);
      font-weight: var(--font-weight-bold);
    }

    .chip {
      font-weight: var(--font-weight-extrabold);
    }
  }

  .typography-weights {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-md) var(--space-xxl);

    li {
      display: grid;
      gap: var(--space-xxs);
    }

    span {
      font-size: var(--font-size-lg);
      font-weight: var(--weight);
    }

    code {
      justify-self: start;
      font-size: var(--font-size-xs);
    }
  }

  .typography-scale {
    li {
      display: grid;
      gap: var(--space-xs) var(--space-xxl);
      align-items: baseline;
      padding-block: var(--space-lg);
      border-block-start: 1px solid var(--color-grey-light);

      @container (min-width: 720px) {
        grid-template-columns: 13rem 1fr;
      }
    }

    p {
      margin-block: 0;
      font-size: var(--sample-size);
      font-weight: var(--sample-weight);
      line-height: var(--line-height-heading);
      overflow-wrap: anywhere;
    }

    .typography-scale-meta {
      display: grid;
      justify-items: start;
      gap: var(--space-xxs);
      font-size: var(--font-size-sm);

      code {
        font-size: var(--font-size-xs);
      }
    }
  }

  .demo-tile code {
    justify-self: start;
    font-size: var(--font-size-xs);
  }

  .typography-elements {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
    gap: var(--space-xl) var(--space-xxl);

    h3 {
      margin-block-end: var(--space-sm);
      font-size: var(--font-size-md);
    }

    ul,
    ol,
    p {
      margin-block: 0;
    }
  }
}
</style>
