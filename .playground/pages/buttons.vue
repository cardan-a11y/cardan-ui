<script setup lang="ts">
useHead({ title: 'Buttons & Links' });

const rules = [
  {
    title: 'Button or link',
    text: 'A button does something here, a link goes somewhere. With to or href, Button renders a NuxtLink.',
  },
  {
    title: 'One primary',
    text: 'One primary button per view. Never two side by side: the rest is secondary, outline or a link.',
  },
  {
    title: 'Verb first',
    text: 'Start, Plan, Download, View. Two to four words that say what you get.',
  },
  {
    title: 'Say where it goes',
    text: 'No “Click here” or “Read more”. A link reads like the page it opens.',
  },
];

const variants: { variant: ButtonVariant; use: string; onAccent?: boolean }[] =
  [
    { variant: 'primary', use: 'The main action. One per view.' },
    { variant: 'secondary', use: 'The action next to the primary.' },
    { variant: 'outline', use: 'A quieter action, such as Cancel.' },
    { variant: 'ghost', use: 'Toolbars and rows of small actions.' },
    { variant: 'black', use: 'In a card or on a tint.' },
    { variant: 'white', use: 'On the accent or on green.', onAccent: true },
    { variant: 'green', use: 'A positive confirmation.' },
    { variant: 'danger', use: 'Destroys something: delete, remove.' },
    { variant: '3d', use: 'Raised, for one standout action.' },
    { variant: 'link', use: 'A next step or another page.' },
  ];

const colored: ButtonVariant[] = [
  'ghost-green',
  'ghost-red',
  'outline-green',
  'outline-red',
];

const sizes: { size: ButtonSize; label: string }[] = [
  { size: 'xl', label: 'Extra Large' },
  { size: 'lg', label: 'Large' },
  { size: 'md', label: 'Medium' },
  { size: 'sm', label: 'Small' },
  { size: 'xs', label: 'Extra Small' },
];

const fontSizes: FontSize[] = ['lg', 'md', 'sm', 'xs', 'xxs'];
const fontWeights: FontWeight[] = ['regular', 'medium', 'semibold', 'bold'];

const agreed = ref(false);
const message = ref('');
const sendStatus = ref('');
const sent = ref(false);

// A press while unavailable says why; emptied first, so a second press is
// read out again
async function onSend() {
  if (agreed.value) return;
  sendStatus.value = '';
  await nextTick();
  sendStatus.value = 'Not sent: tick “I agree to the terms” first.';
}
</script>

<template>
  <div class="demo-page buttons-page">
    <p class="demo-eyebrow">Actions</p>
    <h1>Buttons & Links</h1>
    <p class="demo-lead">
      A button says what happens. The patterns are the APG
      <Button
        label="button"
        to="https://www.w3.org/WAI/ARIA/apg/patterns/button"
        variant="link"
      />
      and
      <Button
        label="link"
        to="https://www.w3.org/WAI/ARIA/apg/patterns/link"
        variant="link"
      />.
    </p>

    <ul role="list" class="demo-grid demo-tips">
      <li v-for="rule in rules" :key="rule.title" class="demo-tile">
        <strong>{{ rule.title }}</strong>
        <span>{{ rule.text }}</span>
      </li>
    </ul>

    <section class="demo-section" aria-labelledby="buttons-variants">
      <h2 id="buttons-variants">Variants</h2>
      <p class="demo-hint">
        Pick by what the action means, not by its look.
        <code>variant="primary"</code> is not the default: a plain
        <code>&lt;Button&gt;</code> is <code>secondary</code>.
      </p>

      <ul role="list" class="demo-grid buttons-variants">
        <li
          v-for="item in variants"
          :key="item.variant"
          :class="['demo-tile', item.onAccent && 'buttons-on-accent']"
        >
          <div class="buttons-sample">
            <Button :variant="item.variant" :label="item.variant" />
          </div>
          <span>{{ item.use }}</span>
        </li>
      </ul>

      <h3>With a meaning</h3>
      <ButtonGroup>
        <Button
          v-for="variant in colored"
          :key="variant"
          :variant="variant"
          :label="variant"
        />
      </ButtonGroup>
    </section>

    <section class="demo-section" aria-labelledby="buttons-sizes">
      <h2 id="buttons-sizes">Sizes</h2>
      <p class="demo-hint">
        <code>size</code> sets the height and padding, <code>font-size</code>,
        <code>font-weight</code> and <code>icon-size</code> only the text and
        the icon. A link in running text reads best at
        <code>font-weight="regular"</code>.
      </p>

      <Card>
        <h3>size</h3>
        <ButtonGroup>
          <Button
            v-for="item in sizes"
            :key="item.size"
            icon="material-symbols:accessibility-new-rounded"
            :size="item.size"
            :label="item.label"
          />
        </ButtonGroup>

        <h3>font-size</h3>
        <ButtonGroup>
          <Button
            v-for="size in fontSizes"
            :key="size"
            variant="link"
            :font-size="size"
            :label="`${size} link`"
          />
        </ButtonGroup>

        <h3>font-weight</h3>
        <ButtonGroup>
          <Button
            v-for="weight in fontWeights"
            :key="weight"
            variant="link"
            :font-weight="weight"
            :label="`${weight} link`"
          />
        </ButtonGroup>

        <h3>icon-size</h3>
        <ButtonGroup>
          <Button
            v-for="size in fontSizes"
            :key="size"
            icon="material-symbols:check-circle-rounded"
            icon-pos="end"
            :icon-size="size"
            :label="`${size} icon`"
          />
        </ButtonGroup>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="buttons-icons">
      <h2 id="buttons-icons">Icons and shape</h2>
      <p class="demo-hint">
        An icon supports the label, never replaces it: with
        <code>hide-label</code> the label stays the accessible name. A link to
        another origin opens in a new window by itself, with its icon and the
        words "open in new window" in its name; <code>target="_self"</code>
        keeps it in this window.
      </p>

      <Card>
        <h3>icon, icon-pos, hide-label</h3>
        <ButtonGroup>
          <Button
            icon="material-symbols:download-rounded"
            icon-size="xxl"
            label="Download"
            variant="primary"
            hide-label
          />
          <Button
            icon="material-symbols:chevron-left-rounded"
            label="Previous"
          />
          <Button
            icon="material-symbols:chevron-right-rounded"
            icon-pos="end"
            label="Next"
          />
          <Button
            variant="ghost"
            icon="material-symbols:arrow-left-alt-rounded"
            label="Back"
          />
          <Button
            variant="link"
            to="https://www.cardan.com"
            label="Cardan.com"
          />
        </ButtonGroup>

        <h3>radius</h3>
        <ButtonGroup>
          <Button
            radius="full"
            size="xl"
            icon="material-symbols:download-rounded"
            label="Download"
          />
          <Button
            radius="full"
            size="xl"
            icon-size="xxl"
            icon="material-symbols:download-rounded"
            hide-label
            label="Download"
          />
          <Button
            radius="md"
            size="xl"
            icon-size="xxxl"
            icon="material-symbols:download-rounded"
            hide-label
            label="Download"
          />
          <Button
            radius="sm"
            size="lg"
            icon-size="xxl"
            icon="material-symbols:download-rounded"
            hide-label
            label="Download"
          />
          <Button
            radius="xs"
            size="sm"
            icon-size="lg"
            icon="material-symbols:download-rounded"
            hide-label
            label="Download"
          />
        </ButtonGroup>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="buttons-states">
      <h2 id="buttons-states">States</h2>
      <p class="demo-hint">
        <code>loading</code> and <code>aria-disabled</code> keep the button in
        the Tab order; <code>disabled</code> takes it out.
      </p>

      <Card>
        <ButtonGroup>
          <Button size="lg" loading label="Loading" />
          <Button size="lg" loading label="Loading link" to="/" />
          <Button size="lg" disabled label="Disabled button" />
          <Button size="lg" aria-disabled label="Unavailable button" />
          <Button size="lg" aria-disabled label="Unavailable link" to="/" />
          <Button
            size="lg"
            disabled
            label="Disabled link"
            to="https://www.cardan.com"
            icon-pos="end"
            icon="material-symbols:open-in-new-rounded"
          />
          <CopyButton size="lg" text="Demo Text" />
        </ButtonGroup>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="buttons-tooltip">
      <h2 id="buttons-tooltip">Unavailable, with the reason in a tooltip</h2>
      <p class="demo-hint">
        <code>disabled-tooltip-text</code> says why a button with
        <code>disabled</code> or <code>aria-disabled</code> is unavailable. The
        tooltip shows on hover, on focus and on a press, and closes on Escape; a
        screen reader reads the text as the button's description. The button
        stays in the Tab order with either prop, since a natively disabled
        button takes no focus and no hover, so nobody could reach its tooltip.
        With <code>disabled</code> a press emits no <code>click</code>, with
        <code>aria-disabled</code> it does. Use text next to the button instead
        when everyone must see the reason without asking for it.
      </p>

      <Card>
        <ButtonGroup>
          <Button
            variant="primary"
            label="Check now"
            disabled
            disabled-tooltip-text="You already started a check this month. You can start one a month."
          />
          <Button
            label="See the results"
            to="/"
            disabled
            disabled-tooltip-text="No check has finished yet."
          />
        </ButtonGroup>
      </Card>

      <p class="demo-hint">
        <code>tooltip-text</code> puts a short text in the same tooltip while
        the button is available, on hover and on focus, and a screen reader
        reads it as the button's description. It is for an extra such as the
        shortcut of a toolbar button, as MarkdownEditor's toolbar shows; what a
        user needs to understand the button belongs in its label. An icon-only
        button shows no label, so its tooltip starts with its name:
        <code>tooltip-is-name</code> then keeps the tooltip out of the
        description, where a screen reader would hear the name twice, and the
        shortcut goes in <code>aria-keyshortcuts</code>.
      </p>

      <Card>
        <ButtonGroup>
          <Button
            variant="ghost"
            icon="material-symbols:format-bold-rounded"
            label="Bold"
            hide-label
            tooltip-text="Bold (Ctrl+B)"
            tooltip-is-name
            aria-keyshortcuts="Control+B"
          />
          <Button label="Save" tooltip-text="Ctrl+S" />
        </ButtonGroup>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="buttons-unavailable">
      <h2 id="buttons-unavailable">Unavailable, but focusable</h2>
      <p class="demo-hint">
        Prefer <code>aria-disabled</code>: a keyboard or screen reader user
        still finds the button and learns why it does nothing. Say why in its
        description (<code>aria-describedby</code>) or in text next to it.
      </p>

      <Card>
        <ul class="buttons-notes">
          <li>
            A submit button does not submit, also not on Enter in a field.
          </li>
          <li>An unavailable link keeps its href, but is not followed.</li>
          <li>
            A click, Enter or Space still emits <code>click</code>, so a press
            can say why nothing happens.
          </li>
        </ul>

        <Form @submit="sent = true">
          <Input v-model="message" label="Message" />
          <Checkbox v-model="agreed" label="I agree to the terms" />
          <div class="flex-wrapper">
            <Button
              type="submit"
              variant="primary"
              label="Send"
              :aria-disabled="!agreed"
              aria-describedby="send-reason"
              @click="onSend"
            />
            <p id="send-reason">
              {{ agreed ? '' : 'Tick “I agree to the terms” to send.' }}
            </p>
          </div>
          <p role="status">{{ sent ? 'Sent.' : sendStatus }}</p>
        </Form>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="buttons-current">
      <h2 id="buttons-current">The current page, disabled</h2>
      <p class="demo-hint">
        A disabled link has no href: it cannot be followed or reached with Tab.
        One to the current page keeps that look and
        <code>aria-current="page"</code>. With <code>:exact="false"</code> a
        link is also the current one on the pages under it, with
        <code>aria-current="true"</code>: the third link, to <code>/</code>, is
        current here.
      </p>

      <Card>
        <ButtonGroup>
          <Button
            variant="sidebar"
            to="/buttons"
            icon="material-symbols:smart-button-rounded"
            label="Buttons & Links"
          />
          <Button
            variant="sidebar"
            to="/buttons"
            icon="material-symbols:smart-button-rounded"
            label="Buttons & Links"
            disabled
          />
          <Button
            variant="sidebar"
            to="/"
            icon="material-symbols:home-outline-rounded"
            label="Cardan UI"
            :exact="false"
          />
        </ButtonGroup>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="buttons-stretched">
      <h2 id="buttons-stretched">A link that is a whole card or cell</h2>
      <p class="demo-hint">
        With <code>stretched</code> a link (<code>to</code> or
        <code>href</code>) gives up its own <code>position: relative</code>, and
        its target covers the nearest positioned ancestor: a Card or a table
        cell, which notice it and position themselves. Put it in the heading, so
        the heading's text is its name. The ring goes around what it covers.
        Elsewhere it warns in development. More on the
        <NuxtLink to="/cards">Cards</NuxtLink> and
        <NuxtLink to="/table">Table</NuxtLink> pages.
      </p>

      <Card class="buttons-stretched-card">
        <h3>
          <Button
            to="/tabs"
            label="Tabs"
            variant="link"
            font-weight="semibold"
            stretched
          />
        </h3>
        <p>Panels on one page, one at a time, with arrow keys between them.</p>
      </Card>

      <pre><code>&lt;Card&gt;
  &lt;h3&gt;&lt;Button to="/tabs" label="Tabs" variant="link" stretched /&gt;&lt;/h3&gt;
  &lt;p&gt;…&lt;/p&gt;
&lt;/Card&gt;</code></pre>
    </section>
  </div>
</template>

<style>
.buttons-page {
  .card {
    margin-block-end: 0;

    h3 {
      margin-block: var(--space-xxl) var(--space-sm);
      font-size: var(--font-size-md);

      &:first-child {
        margin-block-start: 0;
      }
    }
  }

  .buttons-variants {
    --demo-column: 11rem;

    .demo-tile {
      gap: var(--space-sm);
    }

    .buttons-sample {
      display: grid;
      place-items: center;
      min-block-size: 5rem;
      margin: -1.125rem -1.125rem 0;
      padding: var(--space-md);
      border-block-end: 1px solid var(--card-border-color);
      border-start-start-radius: inherit;
      border-start-end-radius: inherit;
      background-color: var(--color-bg);
      font-size: var(--font-size-md);
    }

    .buttons-on-accent .buttons-sample {
      background-color: var(--color-accent);
    }
  }

  .buttons-notes {
    margin-block: 0 var(--space-xl);
  }

  .buttons-stretched-card {
    max-inline-size: 24rem;

    h3 {
      margin-block-end: var(--space-xs);
    }

    p {
      margin-block: 0;
    }
  }

  pre {
    margin-block: var(--space-xl) 0;
  }
}
</style>
