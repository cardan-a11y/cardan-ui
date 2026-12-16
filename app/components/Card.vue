<script setup lang="ts">
const {
  is = 'div',
  borderRadius = undefined,
  borderColor = undefined,
  backgroundColor = undefined,
  borderWidth = undefined,
  paddingBlock = undefined,
  paddingInline = undefined,
} = defineProps<{
  is?: string;
  borderWidth?: number;
  borderRadius?: BorderRadius;
  borderColor?: string;
  backgroundColor?: string;
  /**
   * Space above and below the content, any CSS length (`0`, `1rem`,
   * `0.5rem 1.5rem`). Without it 1.25rem; given, it holds at every width
   */
  paddingBlock?: string;
  /**
   * Space at the sides. Without it 1.5rem, and 1rem under 480px; given, it
   * holds at every width, so a Card with `0` keeps an edge-to-edge image at
   * 320px. A Divider's `bleed` follows the padding that applies
   */
  paddingInline?: string;
}>();

const computedStyle = computed(() => ({
  '--card-radius': borderRadius && `var(--radius-${borderRadius})`,
  '--card-border-color': borderColor && `var(--color-${borderColor})`,
  '--card-border-width': borderWidth && `${borderWidth}px`,
  '--card-padding-block-prop': paddingBlock || undefined,
  '--card-padding-inline-prop': paddingInline || undefined,
  '--card-background': backgroundColor && `var(--color-${backgroundColor})`,
}));
</script>

<template>
  <component :is="is" class="card" :style="computedStyle">
    <slot />
  </component>
</template>

<style>
:where(.card) {
  /* A prop is set inline as -prop, which wins over this reset; without one the
     reset keeps a parent Card's from being inherited, and the default applies */
  --card-padding-block-prop: initial;
  --card-padding-inline-prop: initial;
  --card-padding-block: var(--card-padding-block-prop, 1.25rem);
  --card-padding-inline: var(--card-padding-inline-prop, 1.5rem);
  --divider-bleed: var(--card-padding-inline);

  position: relative;
  background-color: var(--card-background, var(--color-card-bg));
  border: var(--card-border-width, 1px) solid var(--card-border-color);
  border-radius: var(--card-radius, var(--radius-lg));
  padding-block: var(--card-padding-block);
  padding-inline: var(--card-padding-inline);

  /* Narrower sides only where no prop was given */
  @media (max-width: 479px) {
    --card-padding-inline: var(--card-padding-inline-prop, 1rem);
  }

  h1,
  h2,
  h3 {
    margin-block-start: 0;
  }
}

:where(.card:has(.button--stretched:not(:is(th, td) *))) {
  --button-stretched-inset: calc(-1 * var(--card-border-width, 1px));
  --button-stretched-radius: var(--card-radius, var(--radius-lg));
  --button-stretched-ring-offset: 2px;

  transition: background-color var(--duration-sm);

  &:hover {
    background-color: var(--color-white);
  }

  :where(
    :is(
      a[href],
      button,
      input,
      select,
      textarea,
      summary,
      label,
      [tabindex]
    ):not(.button--stretched)
  ) {
    position: relative;
    z-index: 1;
  }

  /* A mask-mode icon (@nuxt/icon's .iconify) after the link paints above its
     ::after and would take the click: test/browser/stretched.spec.ts */
  :where(
    .iconify:not(
      .card
        :is(
          a[href],
          button,
          input,
          select,
          textarea,
          summary,
          label,
          [tabindex]
        )
        *
    )
  ) {
    pointer-events: none;
  }
}

/* Deviation: the link is the card's title, underlined only on the card's hover
   (forced colors keep it); not in :where(), to outrank Button's link rules */
.card .button-variant--link.button--stretched:not(:is(th, td) *) {
  color: inherit;

  @media (forced-colors: none) {
    text-decoration-line: none;
  }
}

.card:hover .button-variant--link.button--stretched:not(:is(th, td) *) {
  text-decoration-line: underline;
}
</style>
