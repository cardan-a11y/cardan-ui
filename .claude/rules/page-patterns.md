---
paths:
  - "app/components/{ButtonGroup,PageHeader,SectionHeader,DetailsList,DetailsItem}.vue"
  - ".playground/pages/{button-group,details-list}.vue"
  - ".playground/pages/page-header/**"
  - "test/components/{ButtonGroup,PageHeader,SectionHeader,DetailsList}.test.ts"
  - "test/browser/{button-group,page-header,details-list}.spec.ts"
---

# Page patterns

The patterns every project used to build from a helper class, as layer components with their own CSS (the root CLAUDE.md, "Helper classes"). Their classes start with `cardan-`, so a project's global class of the old name (`.page-header`, `.section-topbar`) does not reach them.

- **ButtonGroup**: PageHeader and SectionHeader put their `actions` slot in one, so `--button-group-gap` sets their gap too.
- **PageHeader** and **SectionHeader** own the space under them: the heading has `margin-block: 0`, the header a `margin-block-end` of `--page-header-gap` (`--flow-xl`) or `--section-header-gap` (`--flow-lg`), in `:where()` so a project's class on the component wins, and `:where(.cardan-page-header + *)` takes the top margin off what follows, so a list's browser margin adds nothing in a flex or grid column either. The actions sit on the heading's top edge (`align-items: flex-start`), not centred on it: a heading that wraps keeps its buttons at its first line. The title block's `flex-basis` (20rem, a section's 15rem) is what sends the actions under it at 320px. Attributes go to the heading (`useControlAttrs()`), `class` and `style` to the wrapper. A heading here is interface, never part of Prose's rhythm. `test/browser/page-header.spec.ts` measures the top edges, the space above and under, and 320px; `/page-header/example` is a page with a PageHeader as its only `h1`, `?follows=markdown|empty|list` picks what comes after it.
- **DetailsList** is its own size container (`container: cardan-details-list / inline-size`), so it takes `inline-size: 100%`: as a size container in a flex row or a grid with `justify-items: start` it would shrink to nothing. Its grid is always `fit-content(40%) minmax(0, 1fr)`; each DetailsItem spans both columns, stacked, and from 20em becomes a `subgrid` of them, which lines the terms up. The breakpoint is in em on purpose: a container query's em is the list's own font size, so a list of small figures turns into columns sooner. A hidden term without an icon puts `.visuallyhidden` on the `dt` (out of the grid), so the `dd` is placed in column 2 explicitly. The list passes the term's size to its items as `--details-list-term-font-size`; outside a DetailsList (a project's own grid of pairs, as All-Access's `ProductCard`) a DetailsItem stays stacked with an `sm` term. There is no layout prop: a list that must stay stacked at any width is that project's own `dl` of DetailsItems. `test/browser/details-list.spec.ts` measures the narrow and wide boxes of `/details-list` and 320px at every `font-size`.
- A project with its own `PageHeader.vue` (All-Access, the Academy) shadows the layer's until it deletes its copy (MIGRATION.md, 2.9).
