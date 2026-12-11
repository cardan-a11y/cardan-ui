---
name: css
description: The CSS rules of the Cardan Nuxt projects and Cardan UI: class placement, the layer's CSS variables, focus outlines, and running text in Prose without margins of a project's own. Load it before you write or change CSS, a component's style block, a class used for styling or a CSS variable.
---

# CSS in a Cardan repository

- Nested classes, not classes on the root element; mobile-first; logical properties and values.
- A class of its own for every element you style, never its tag under a parent class: `.products-page ul` also styles the list of a ComboBox, a dialog or any other component rendered inside the page, and wins from that component's own `:where()` defaults. Write `.products-list`. Only markup that cannot carry a class is styled by tag: rendered Markdown, or what a consumer passes into a slot.
- The CSS variables of Cardan UI for colors, spacing, typography and the rest.
- An element only script focuses (`tabindex="-1"`) gets `outline: 1px solid transparent` on its own class: no ring, one in forced colors.
- Running text (a CMS field, an article, Markdown outside a MarkdownPreview, which has the same rhythm) goes in `<Prose>`, which spaces it; a project sets no margins of its own on that text or its headings, and no global margins on `h1` to `h6` other than a reset to 0. The space between a text block and what follows it goes on the block, not on its last element: Prose takes the margin off its last child.
- Think through class placement, order, priority and defaults: remove redundant classes, put a class on the parent or the child so it repeats least, group elements logically. Offer to extract a repeated pattern into a utility class or a Vue component, depending on the project's conventions.
