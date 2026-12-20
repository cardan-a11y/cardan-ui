---
name: css
description: The CSS and design rules of the Cardan Nuxt projects and Cardan UI: class placement, the layer's tokens, contrast, motion, layout shifts and loading flashes, reflow, forced colors, focus outlines, running text in Prose, and which layer components, buttons and links a template uses. Load it before you write or change CSS, a component's style block, a class used for styling or a CSS variable, and before you add a button, link, number field, date field or other control to a template.
---

# CSS and design in a Cardan repository

## Classes

- Nested classes, not classes on the root element; mobile-first; logical properties and values.
- The space a project puts between two blocks is the parent's `gap`, or `margin-block-start` on the block that follows, not `margin-block-end` on the block before it (NavTabs and the content after it). What spaces itself keeps its own: PageHeader and SectionHeader, Breadcrumbs at the top of a page (`--breadcrumbs-gap`), a field's label, Prose.
- A class of its own for every element you style, never its tag under a parent class: `.products-page ul` also styles the list of a ComboBox, a dialog or any other component rendered inside the page, and wins from that component's own `:where()` defaults. Write `.products-list`. The same for a layer component a project styles or spaces: a class of the project's own on that instance (`<Button class="articles-block-button">`) carries the rule, never the layer's class: not under a parent (`.articles-block .button`), which also hits every other instance inside (a card's stretched title is a `.button` too) and has to fight specificity, and not in a global rule (`.empty-message { margin… }`), which `checkClasses()` in Cardan UI's `test/tokens.ts` fails on in a `main.css`. Only markup that cannot carry a class is styled by tag: rendered Markdown, or what a consumer passes into a slot.
- Think through class placement, order, priority and defaults: remove redundant classes, put a class on the parent or the child so it repeats least, group elements logically. Offer to extract a repeated pattern: into a Vue component when it has markup or behaviour, into a class when it is a style on one element (the next line). A class of the element's own beside a shared one sets only what differs, such as its margin.
- Helper classes: a pattern with markup or behaviour (a row of buttons, a title row, a details list) is a component, whose CSS ships with it (`<ButtonGroup>`, not `.button-group`); a class in `main.css` is only for a style on one element. A Cardan UI component styles what it renders and relies on no class of the template but `.visuallyhidden` and the base reset, with classes named after itself. A project's own look goes through the tokens and a component's custom properties (`--button-group-gap`), the space around it through a class of the project's own on it (the class-of-its-own line above).

## Tokens

- The CSS variables of Cardan UI for colors, radii, typography, durations and space: the semantic tokens (`--color-*`, `--font-size-*`, `--radius-*`, `--duration-*`, `--space-*`, `--flow-*`), never a hardcoded value or a `--cardan-*` primitive, which only the semantic tokens use.
- Space between text and what belongs to it (a label and its field, a heading and its text, block to block) is a `--flow-*` token, in em; space between whole components (a gap, a margin, a padding) is a `--space-*` token, in rem: `xxs` 0.25rem, `xs` 0.5rem, `sm` 0.75rem, `md` 1rem, `lg` 1.25rem, `xl` 1.5rem, `xxl` 2rem, `xxxl` 2.5rem, `xxxxl` 4rem. A gap, margin or padding whose rem value equals a step is the token, a default in `var()` included (`var(--button-group-gap, var(--space-sm))`); a value off the scale, such as the padding inside a control, stays a plain value. `checkSpace()` in Cardan UI's `test/tokens.ts` fails on a plain value that equals a step, and `node ../cardan-ui/test/space-tokens.mjs app app/assets/css/main.css` rewrites them.
- A project's `main.css` is its own copy of Cardan UI's template, and the layer does not load the template: a token a component reads must be in that copy, or the styling silently breaks. When a Cardan UI release adds tokens or rules, its section in `MIGRATION.md` says what to copy.

## Contrast

- Text reaches 4.5:1 (large text 3:1) and graphics and UI boundaries 3:1, in light **and** dark mode: the tokens have separate values under `.light-mode` and `.dark-mode`, and a `color-mix()` value is worked out, not guessed. Never fix a failure with a color of your own; use another token.
- Text and icons on a tinted (`-bg`) surface are `--color-text`; a `--color-*-text` token only where the color is the message (a status, a link). Grey text (`--color-grey-text`) sits on a neutral surface (the page, a card, a dialog, an input, `--color-grey-bg`, `--color-grey-light`), never on a colored tint.

## Motion, reflow and forced colors

- A transition or animation takes its time from a `--duration-*` token, which drops to `0s` under `prefers-reduced-motion`; one that repeats endlessly (a spinner) is switched off there.
- Nothing scrolls horizontally or loses content at 320px wide: no fixed widths or rows that cannot wrap. Text from a user or the API (a name, an address, a URL) gets `overflow-wrap: anywhere`.
- Nothing on the page moves or flashes when data comes in, a request starts or ends, or a step changes. Text that shows only during a request (a live region's "Searching…", a note) stands under what the user works in or in space that is always kept, never above it: an empty region that gets text there pushes the content down and back. A line that waits for data keeps its place, or sits where its arrival moves nothing in view. A loading text that shows for a few frames is a flash: show it only when the answer is slow (after about 400 ms). Check it in the browser on a direct load and on every submit: the top of each element before, during and after the request.
- A line, border or outline you hide is `transparent`, not `none`, so forced colors still draw it. An element only script focuses (`tabindex="-1"`) gets `outline: 1px solid transparent` on its own class: no ring, one in forced colors.

## Running text

Running text (a CMS field, an article, Markdown outside a MarkdownPreview, which has the same rhythm) goes in `<Prose>`, which spaces it; a project sets no margins of its own on that text or its headings, and no global margins on `h1` to `h6` other than a reset to 0. The space between a text block and what follows it goes on the block, not on its last element: Prose takes the margin off its last child. The space between text and the button after it is flow space too: a button under a paragraph, a list or a form stands `--flow-xxl` from it (not the `link` variant, which is text; under a heading, the heading's gap). Prose does this itself (`--prose-gap-control`); outside Prose the button or its row of actions takes it as `margin-block-start`.

## Components and buttons

- A layer component (`Button`, `Chip`, `Card`, `Dialog`, `EmptyMessage`, `ErrorMessage`, …) before a raw equivalent; a gap in it is fixed in Cardan UI, not styled around.
- In a project, a link is a `<Button variant="link">` or a `Button` with `to`, never a raw `<a>` or `<NuxtLink>` (the layer's own link components, such as Button, Breadcrumbs, MenuList and SkipLink, render one); a whole number is a `SpinButton`, never `type="number"`; a date is a `DatePicker`, never `type="date"` (the project adds `@vuepic/vue-datepicker` and `date-fns`, as Cardan UI's README lists under DatePicker). A card or a table cell that is one link is a Button with `stretched` in its heading, not a `NuxtLink` with an `::after`. An exception says why in a comment.
- A form's submit and a page's main action are `primary`; a help action beside it is `secondary`.
- An action that is not available now stays in view: `aria-disabled` with `disabled-tooltip-text`, which says why. A link or tab that is not there yet only dims (`disabled`), without a tooltip.
- A target is at least 24×24px, or has that much space around it.
