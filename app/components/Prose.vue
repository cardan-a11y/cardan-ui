<script setup lang="ts">
/**
 * Running text with one rhythm: list items, paragraphs, a heading to its text
 * and sections, each a step apart, in the em of the element that carries the
 * space. Only an element that follows another gets space above, so the first
 * and the last child never add to the padding around them. The rules apply to
 * its direct children, and to those of a `blockquote` and of a `section` that
 * starts with a heading; inside a component, its own spacing stays.
 * MarkdownPreview follows the same rhythm.
 *
 * ```vue
 * <Prose font-size="lg">
 *   <h2>Scope</h2>
 *   <p>…</p>
 *   <section>…</section>
 * </Prose>
 * ```
 *
 * The steps are custom properties: `--prose-gap-item` (`--flow-sm`),
 * `--prose-gap` (`--flow-xl`), `--prose-gap-heading` (`--flow-lg`),
 * `--prose-gap-section` (`--flow-xxl`) and `--prose-gap-control`
 * (`--flow-xxl`), the space around a Button between blocks of text.
 */
import type { Component } from 'vue';

const {
  as = 'div',
  fontSize = undefined,
  trustedHtml = undefined,
} = defineProps<{
  /**
   * The element or component it renders, `div` by default. A component that
   * renders the text with a root of its own (Nuxt Content's
   * `ContentRenderer`) goes here, so the rules see its children.
   */
  as?: string | Component;
  /** Without it the text takes the size around it. */
  fontSize?: FontSize;
  /**
   * The text as an HTML string, such as a CMS field, in place of the slot.
   * Rendered as it is, not sanitised: only for HTML the team wrote.
   */
  trustedHtml?: string;
}>();

// Raw HTML by the caller's choice, which the prop's name states; `v-html` on
// a component renders nothing on the server, `innerHTML` does.
const rawHtml = computed(() => ({ innerHTML: trustedHtml }));

const computedStyle = computed(() => ({
  '--prose-font-size': fontSize ? `var(--font-size-${fontSize})` : 'initial',
}));
</script>

<template>
  <component
    :is="as"
    v-if="trustedHtml !== undefined"
    class="cardan-prose cardan-prose-flow"
    :style="computedStyle"
    v-bind="rawHtml"
  />
  <component
    :is="as"
    v-else
    class="cardan-prose cardan-prose-flow"
    :style="computedStyle"
  >
    <slot />
  </component>
</template>

<style>
@import '../assets/css/prose.css';

.cardan-prose {
  font-size: var(--prose-font-size, inherit);

  /* `anywhere` lets a narrow column break a word of code in the middle */
  :is(td, th) code {
    overflow-wrap: break-word;
  }
}
</style>
