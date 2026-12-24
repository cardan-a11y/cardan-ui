<script setup lang="ts">
/** A Callout in a markdown text, for MarkdownPreview and MarkdownEditor */
import type { CalloutColor } from './extensions';

defineProps<{ color: CalloutColor; icon?: string }>();

// The size of the text around it, where a Callout has one of its own
const SIZES = {
  '--callout-font-size': '1em',
  '--callout-icon-size': '1.25em',
};
</script>

<template>
  <Callout :color="color" :icon="icon" class="markdown-callout" :style="SIZES">
    <div class="markdown-callout-text">
      <slot />
    </div>
  </Callout>
</template>

<style>
.callout-wrapper.markdown-callout {
  display: block;
}

.markdown-callout-text {
  /* Grey and accent text have too little contrast on a tint */
  --color-grey-text: currentcolor;
  --color-accent-text: currentcolor;
}
</style>
