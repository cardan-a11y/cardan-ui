---
paths:
  - "app/components/{ButtonGroup,PageHeader,SectionHeader}.vue"
  - ".playground/pages/button-group.vue"
  - ".playground/pages/page-header/**"
  - "test/components/{ButtonGroup,PageHeader,SectionHeader}.test.ts"
  - "test/browser/{button-group,page-header}.spec.ts"
---

# Page patterns

The patterns every project used to build from a helper class, as layer components with their own CSS (the root CLAUDE.md, "Helper classes"). Their classes start with `cardan-`, so a project's global class of the old name (`.page-header`, `.section-topbar`) does not reach them.

- **ButtonGroup**: PageHeader and SectionHeader put their `actions` slot in one, so `--button-group-gap` sets their gap too.
- **PageHeader** and **SectionHeader** own the space under them: the heading has `margin-block: 0`, the header a `margin-block-end` of `--page-header-gap` (`--flow-xl`) or `--section-header-gap` (`--flow-lg`), in `:where()` so a project's class on the component wins, and `:where(.cardan-page-header + *)` takes the top margin off what follows, so a list's browser margin adds nothing in a flex or grid column either. The actions sit on the heading's top edge (`align-items: flex-start`), not centred on it: a heading that wraps keeps its buttons at its first line. The title block's `flex-basis` (20rem, a section's 15rem) is what sends the actions under it at 320px. Attributes go to the heading (`useControlAttrs()`), `class` and `style` to the wrapper. A heading here is interface, never part of Prose's rhythm. `test/browser/page-header.spec.ts` measures the top edges, the space above and under, and 320px; `/page-header/example` is a page with a PageHeader as its only `h1`, `?follows=markdown|empty|list` picks what comes after it.
- A project with its own `PageHeader.vue` (All-Access, the Academy) shadows the layer's until it deletes its copy (MIGRATION.md, 2.9).
