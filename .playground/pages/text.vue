<script setup lang="ts">
useHead({ title: 'Chip, Callout & Toast' });

const chipSize = ref<ChipSize>('md');
const chipFontSize = ref<FontSize>('sm');
const chipIconSize = ref<FontSize>('sm');
const chipColors: BaseColor[] = [
  'default',
  'accent',
  'red',
  'orange',
  'yellow',
  'green',
  'blue',
  'purple',
  'pink',
];
const chipVariants: ChipVariant[] = ['flat', 'outline', 'soft'];
const textTransforms: TextTransform[] = [
  'uppercase',
  'lowercase',
  'capitalize',
];

const meanings = [
  {
    title: 'Green',
    text: 'Positive only: passed, solved, improved.',
  },
  {
    title: 'Orange',
    text: 'Findings and what needs attention.',
  },
  {
    title: 'Red',
    text: 'Errors, in forms and system messages only.',
  },
  {
    title: 'Blue, yellow, pink',
    text: 'Not brand colors. Blue is information or a category, yellow and pink a category only.',
  },
];

const calloutFontSize = ref<FontSize>('sm');
const calloutIconSize = ref<FontSize>('lg');
const calloutVariant = ref<CalloutVariant>('solid');
const calloutVariantOptions = [
  { value: 'solid', label: 'solid' },
  { value: 'outline', label: 'outline' },
];

const sizeOptions: { value: FontSize; label: string }[] = [
  {
    value: 'xl',
    label: 'xl (20px)',
  },
  {
    value: 'lg',
    label: 'lg (18px)',
  },
  {
    value: 'md',
    label: 'md (16px)',
  },
  {
    value: 'sm',
    label: 'sm (14px)',
  },
  {
    value: 'xs',
    label: 'xs (12px)',
  },
];

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Hides after 5 seconds, unless it stays until it is closed */
function makeToast({ stays = false } = {}) {
  const { createToast } = useToast();

  createToast({
    color: 'green',
    label: 'Lorem ipsum dolor sit amet consectetur adipisicing elit',
    timeout: stays ? undefined : 5000,
  });
}
</script>

<template>
  <div class="demo-page text-components-page">
    <p class="demo-eyebrow">Feedback</p>
    <h1>Chip, Callout & Toast</h1>
    <p class="demo-lead">
      A Chip labels a status or a category, a Callout is a message in the page
      and a Toast a short message on top of it. All three take a
      <code>color</code>, and every color means one thing: see
      <Button to="/colors" label="Colors" variant="link" />.
    </p>

    <ul role="list" class="demo-grid demo-tips">
      <li v-for="meaning in meanings" :key="meaning.title" class="demo-tile">
        <strong>{{ meaning.title }}</strong>
        <span>{{ meaning.text }}</span>
      </li>
    </ul>

    <section class="demo-section" aria-labelledby="text-chip">
      <SectionHeader id="text-chip" :level="2" font-size="xxl" title="Chip">
        <template #actions>
          <Popover icon="material-symbols:settings-rounded">
            <div class="popover-settings-content">
              <h2 class="mbe-1">Props</h2>

              <div class="props-wrapper">
                <Select
                  v-model="chipSize"
                  :options="sizeOptions"
                  label="size"
                  size="sm"
                />
                <Select
                  v-model="chipFontSize"
                  :options="sizeOptions"
                  label="fontSize"
                  size="sm"
                />
                <Select
                  v-model="chipIconSize"
                  :options="sizeOptions"
                  label="iconSize"
                  size="sm"
                />

                <code
                  >{{`<Chip
                    :size="${chipSize}"
                    :font-size="${chipFontSize}"
                    :icon-size="${chipIconSize}"
                  />`}}</code
                >
              </div>
            </div>
          </Popover>
        </template>
      </SectionHeader>
      <p class="demo-hint">
        A label, not a control. <code>variant</code> is <code>flat</code> by
        default; a number as <code>label</code> is formatted in the language of
        the page. The icon is decorative, so the label says it all.
      </p>

      <Card>
        <template v-for="variant in chipVariants" :key="variant">
          <h3>{{ variant }}</h3>
          <div class="chips-grid">
            <Chip
              v-for="color in chipColors"
              :key="color"
              :size="chipSize"
              :font-size="chipFontSize"
              :icon-size="chipIconSize"
              icon="material-symbols:check-rounded"
              :variant="variant"
              :label="capitalize(color)"
              :color="color === 'default' ? undefined : color"
            />
          </div>
        </template>

        <h3>solid</h3>
        <div class="chips-grid">
          <Chip
            v-for="color in chipColors"
            :key="color"
            :size="chipSize"
            :font-size="chipFontSize"
            :icon-size="chipIconSize"
            icon="material-symbols:check-rounded"
            variant="solid"
            :label="color"
            :color="color"
            text-transform="capitalize"
          />
        </div>

        <h3>text-transform</h3>
        <div class="chips-grid">
          <Chip
            v-for="textTransform in textTransforms"
            :key="textTransform"
            :size="chipSize"
            :font-size="chipFontSize"
            :icon-size="chipIconSize"
            :label="`text-transform ${textTransform}`"
            :text-transform="textTransform"
          />
        </div>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="text-callout">
      <SectionHeader
        id="text-callout"
        :level="2"
        font-size="xxl"
        title="Callout"
      >
        <template #actions>
          <Popover icon="material-symbols:settings-rounded">
            <div class="popover-settings-content">
              <h2 class="mbe-1">Props</h2>

              <div class="props-wrapper">
                <Select
                  v-model="calloutFontSize"
                  :options="sizeOptions"
                  label="fontSize"
                  size="sm"
                />

                <Select
                  v-model="calloutIconSize"
                  :options="sizeOptions"
                  label="iconSize"
                  size="sm"
                />

                <Select
                  v-model="calloutVariant"
                  :options="calloutVariantOptions"
                  label="variant"
                  size="sm"
                />

                <code
                  >{{`<Callout
                    :font-size="${calloutFontSize}"
                    :icon-size="${calloutIconSize}"
                    variant="${calloutVariant}"
                  />`}}</code
                >
              </div>
            </div>
          </Popover>
        </template>
      </SectionHeader>
      <p class="demo-hint">
        Green, red, orange and default bring their own icon and a hidden word
        for it (Success, Error, Warning, Notice), so the color is never the only
        signal. <code>default</code> is the grey notice, which a Callout is
        without a <code>color</code>, and <code>blue</code> is its older name,
        which keeps working. <code>accent</code> has a lamp as its icon and no
        hidden word, since it has no severity to tell.
        <code>icon</code> replaces the icon of any color with another decorative
        one, and <code>:icon="false"</code> removes it. Callout sets no role:
        the red example adds <code>role="alert"</code> itself.
      </p>

      <Card>
        <div class="callouts-grid">
          <Callout
            :font-size="calloutFontSize"
            :icon-size="calloutIconSize"
            :variant="calloutVariant"
            color="green"
          >
            Lorem ipsum dolor sit amet consectetur adipisicing elit.
          </Callout>

          <Callout
            :font-size="calloutFontSize"
            :icon-size="calloutIconSize"
            :variant="calloutVariant"
            color="red"
            role="alert"
          >
            Lorem ipsum dolor sit amet consectetur adipisicing elit.
          </Callout>

          <Callout
            :font-size="calloutFontSize"
            :icon-size="calloutIconSize"
            :variant="calloutVariant"
            color="orange"
          >
            Lorem ipsum dolor sit amet consectetur adipisicing elit.
          </Callout>

          <Callout
            :font-size="calloutFontSize"
            :icon-size="calloutIconSize"
            :variant="calloutVariant"
            color="default"
          >
            Lorem ipsum dolor sit amet consectetur adipisicing elit.
          </Callout>

          <Callout
            :font-size="calloutFontSize"
            :icon-size="calloutIconSize"
            :variant="calloutVariant"
            color="accent"
          >
            Lorem ipsum dolor sit amet consectetur adipisicing elit.
          </Callout>
        </div>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="text-toast">
      <h2 id="text-toast">Toast</h2>
      <p class="demo-hint">
        <code>useToast().createToast({ color, label, timeout })</code> queues a
        toast, which ToastManager shows in a polite live region. With a
        <code>timeout</code> in milliseconds it hides by itself, and waits while
        the pointer or focus is on it.
      </p>

      <Card>
        <ul class="text-notes">
          <li>
            Not for a message from an open modal Dialog or MobileMenu: the toast
            is under its backdrop, out of reach and unannounced. Show that
            message in the dialog, with ErrorMessage.
          </li>
          <li>
            <code>createToast()</code> returns the id of the toast, and
            <code>hideToast(id)</code> hides it.
          </li>
        </ul>

        <ButtonGroup class="text-toast-actions">
          <Button
            icon="material-symbols:timer-outline-rounded"
            variant="outline"
            label="Add Toast with a 5s timeout"
            @click="makeToast()"
          />
          <Button
            icon="material-symbols:add-circle-rounded"
            variant="outline"
            label="Add Toast that stays"
            @click="makeToast({ stays: true })"
          />
        </ButtonGroup>

        <Toast label="Success message in a toast notification" color="green" />
        <Toast label="Error message in a toast notification" color="red" />
        <Toast label="Warning message in a toast notification" color="orange" />
        <Toast
          label="Information message in a toast notification"
          color="blue"
        />
        <Toast
          label="Brand message in a toast notification"
          color="accent"
          icon="material-symbols:lightbulb-outline-rounded"
        />
      </Card>
    </section>
  </div>
</template>

<style>
.demo-page.text-components-page {
  .card {
    margin-block-end: 0;

    h3 {
      margin-block: var(--space-xl) var(--space-sm);
      font-size: var(--font-size-md);

      &:first-child {
        margin-block-start: 0;
      }
    }
  }

  .chips-grid {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-xs);

    > * {
      max-inline-size: max-content;
    }
  }

  .callouts-grid {
    display: grid;
    gap: var(--space-md);
    justify-content: start;
  }

  .text-notes {
    margin-block: 0 var(--space-xl);
  }

  .text-toast-actions {
    margin-block-end: var(--space-xl);
  }
}
</style>
