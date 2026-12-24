<script setup lang="ts">
/** HTML of a `trusted` text, unsanitised: the one place MarkdownPreview inserts a string */
defineProps<{
  trustedHtml: string;
  /** In a `<span>`, for a title or label. */
  inline?: boolean;
}>();

// Raw HTML by the caller's choice, which the `trusted` prop states
/* eslint-disable vue/no-v-html */
</script>

<template>
  <span v-if="inline" v-html="trustedHtml" />
  <div v-else class="cardan-prose-flow" v-html="trustedHtml" />
</template>
