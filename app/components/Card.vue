<script setup lang="ts">
const {
  is = 'div',
  borderRadius = undefined,
  borderColor = undefined,
  backgroundColor = undefined,
  borderWidth = undefined,
  paddingBlock = '1.25rem',
  paddingInline = '1.5rem',
} = defineProps<{
  is?: string;
  borderWidth?: number;
  borderRadius?: BorderRadius;
  borderColor?: string;
  backgroundColor?: string;
  paddingBlock?: string;
  paddingInline?: string;
}>();

const computedStyle = computed(() => ({
  '--card-radius': borderRadius && `var(--radius-${borderRadius})`,
  '--card-border-color': borderColor && `var(--color-${borderColor})`,
  '--card-border-width': borderWidth && `${borderWidth}px`,
  '--card-padding-block': paddingBlock,
  '--card-padding-inline': paddingInline,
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
  --divider-bleed: var(--card-padding-inline);

  position: relative;
  background-color: var(--card-background, var(--color-card-bg));
  border: var(--card-border-width, 1px) solid var(--card-border-color);
  border-radius: var(--card-radius, var(--radius-lg));
  padding-block: var(--card-padding-block);
  padding-inline: var(--card-padding-inline);

  /* Not the custom properties: the inline style would win over them */
  @media (max-width: 479px) {
    --divider-bleed: 1rem;

    padding-block: 1.25rem;
    padding-inline: 1rem;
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
}
</style>
