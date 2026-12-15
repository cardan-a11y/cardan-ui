---
paths:
  - "app/components/{AppShell,AppHeader,AppSidebar,AppMain,SidebarLayout,SkipLink,SkipTarget,Breadcrumbs,Tabs,NavTabs}.vue"
  - "app/assets/css/tabs.css"
  - "app/composables/{useAppSidebar,useRouteFocus,useSkipPast,useSkipTarget,useScreenSize}.ts"
  - "app/utils/sidebar.ts"
  - "app/plugins/html-lang.ts"
  - "modules/html-lang.ts"
  - ".playground/pages/{layout,tabs}.vue"
  - ".playground/pages/nav-tabs/**"
  - ".playground/components/DemoNavTabs.vue"
  - ".playground/layouts/**"
  - "test/components/{AppMain,AppShell,AppSidebar,SidebarLayout,Breadcrumbs,Tabs,NavTabs}.test.ts"
  - "test/browser/{shell,layout,header,html-lang,tabs,nav-tabs}.spec.ts"
---

# The app shell

- **The app shell**: **AppShell**, **AppHeader**, **AppSidebar**, **AppMain** and **SidebarLayout** hold the layout rules the apps share (what sticks where, what scrolls on its own, where focus goes after a navigation) and leave the look to each app's CSS variables, which their docblocks list. `/layout` in the playground shows them, and the playground uses all five. AppMain is the named `<main>` and the skip link's target until an element in it claims that, a **SkipTarget** or `useSkipTarget()` (from its mount, so a server-rendered page has one target; a claimed element still leaving in a transition gives it back at once): the page's content after what repeats inside `<main>`, which Breadcrumbs, NavTabs and Tabs with `page-navigation` warn about in development and tests when the skip link does not pass them (`useSkipPast()`, for a project's own navigation too); AppShell gives that target, and itself, focus without a ring. `useRouteFocus()` also focuses when the shell mounts after the app has started (around the error page), and leaves focus that the new page moves itself (the second factor's code field, AuthPage's frame); everything sticky shares AppHeader's condition, 360px wide and 480px high. A page's spacing above and below belongs inside the columns of a SidebarLayout, never on a wrapper: a sticky panel cannot enter its container's padding and is cut off above it. A project's own component with one of these names shadows the layer's.
- **Tabs** and **NavTabs** look the same from one stylesheet, `app/assets/css/tabs.css`, which each `@import`s (as Prose's): a project changes its custom properties, never adds a third look, and without them Tabs renders as before 2.9. NavTabs' links are `Button variant="link"`, and the stylesheet overrides what Button's `.button` and `.button-variant--link` set by specificity (`.tablist .tab` beats `.button`). NavTabs always calls `useSkipPast()`: in the playground it sits on its own pages, `/nav-tabs`, `/nav-tabs/findings` and `/nav-tabs/findings/contrast` (`DemoNavTabs` holds the frame), never mid-page, where the skip-link sweep of `pages.spec.ts` would fail. In vitest, `mountSuspended`'s own RouterLink stub renders no `aria-current`: `test/components/NavTabs.test.ts` mounts with `global: { stubs: { RouterLink } }` from `vue-router`. Button's `tab` variant stays until 3.0.
- `useScreenSize()` exposes the breakpoints and the pointer type as refs.
- `<html lang>` and `dir` follow the i18n locale, set by the layer's plugin `app/plugins/html-lang.ts`, and its module `modules/html-lang.ts` gives the shell of an `ssr: false` route the default locale's language; a project sets neither.
