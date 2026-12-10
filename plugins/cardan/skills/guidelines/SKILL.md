---
name: guidelines
description: The shared frontend guidelines of the Cardan Nuxt projects (the review before every commit, CSS, dependencies, comments, browser checks, WCAG 2.2). Claude Code adds them to every session in a Cardan repository; the review round, Notion issues, the projects' tests and third-party workarounds each have a skill of their own.
---

# Cardan frontend guidelines

These guidelines apply in every Cardan Nuxt repository. They come from the
`cardan` plugin (`plugins/cardan` in cardan-ui); edit them there only. They
are printed into every session, so they hold what every change needs and
stay under 9,000 characters: from 10,000 on, a session gets only their
first 2 KB. What only some work needs is in a skill of the plugin. Load it
with the Skill tool when that work starts:

- `cardan:review` before the first `git commit`, `git push` or `gh pr create` of a session.
- `cardan:notion-issue` when the work is for a Notion issue, when you write or update one, and once before the first task of a session that has the Notion connector on.
- `cardan:project-tests` before you add or change a test, or the test setup, in a project that extends Cardan UI.
- `cardan:workaround` before code reads a third-party dependency's private field or relies on behaviour it does not document.
- `cardan:dev-stack` before you start a dev server or an API, or open a project on localhost.

## Branches and releases

- Each repository's CLAUDE.md says which branch work starts from and which branch a pull request targets; `/cardan:release` makes a release. A release, and `main` brought back into `develop`, needs no review: see the exceptions in `cardan:review`.
- **Netlify skips a build** when a push changes only documentation, AI or CI setup: the `ignore` command in each project's `netlify.toml` lists those paths (`CLAUDE.md`, `REVIEW.md`, `AGENTS.md`, `README.md`, `MIGRATION.md`, `docs/`, `.claude/`, `.cursor/`, `.mcp.json`, `.github/`, `.env.example` where the project has one, and in cardan-ui `plugins/` and `.claude-plugin/`, but not its `README.md`, which the playground shows). A merge of only those does not deploy, and does not pick up a newer Cardan UI either. A new file or folder of that kind goes on the list in every project.
- **The Notion issue follows the work**: a commit for a Notion issue has a line `Notion: <url>`, and the issue is updated after each commit or push. A session with the Notion connector on also sweeps, once before its first task, the issues of PRs merged into `main` in the last two weeks that are not Done. `cardan:notion-issue` says how, and how an issue is written.

## Review Before Commit, Push and PR

Run a review **before every `git commit`, `git push` and `gh pr create`** in a Cardan repository. There is no review in GitHub Actions, so this local review is the only one. The plugin's hook blocks those commands until the `cardan:cardan-reviewer` agent, or the `cardan:plugin-reviewer` for a change to the Claude Code setup alone, has reviewed the files exactly as they are now; any change after that, a fix included, needs a new review. `cardan:review` has the round: the three cases that need no review, the checks to run first, the reviewer's brief, the check in Chrome, Firefox and WebKit, what to do with the findings and the report to the user. Never review your own changes in your own context, never record the reviewed state yourself, and skip the review only when the user explicitly says to skip it for this change. Every commit is a review round, so commit a finished piece of work, not each step of it.

## CSS

- Nested classes, not classes on the root element; mobile-first; logical properties and values.
- A class of its own for every element you style, never its tag under a parent class: `.products-page ul` also styles the list of a ComboBox, a dialog or any other component rendered inside the page, and wins from that component's own `:where()` defaults. Write `.products-list`. Only markup that cannot carry a class is styled by tag: rendered Markdown, or what a consumer passes into a slot.
- The CSS variables of Cardan UI for colors, spacing, typography and the rest.
- An element only script focuses (`tabindex="-1"`) gets `outline: 1px solid transparent` on its own class: no ring, one in forced colors.
- Think through class placement, order, priority and defaults: remove redundant classes, put a class on the parent or the child so it repeats least, group elements logically. Offer to extract a repeated pattern into a utility class or a Vue component, depending on the project's conventions.

## Dependencies

Avoid a new external dependency unless it is necessary. A dependency that Cardan UI already lists is not a new one: reusing it in a project is fine, especially a Nuxt module, and better than writing your own version.

Look up a Nuxt API, config key or official module in the plugin's `nuxt` MCP server (the documentation at `https://nuxt.com/mcp`) rather than from memory.

## Comments

Code explains itself; a comment is the exception. Before writing one, give a better name, extract a function or a constant, or pin the behaviour with a test whose name says it: a test fails when the behaviour changes, a comment goes stale. Only three kinds of comment stay:

1. **A workaround**: what is wrong or missing (the library and its version, the browser, the API) and when it can go. It uses a third-party dependency's public API: its documented options, events, hooks and types, or a check of our own before a call. A private field or behaviour such a dependency does not document is a last resort with rules of its own: load `cardan:workaround` first.
2. **A deliberate deviation** from a standard or from the obvious approach (the APG pattern, WCAG, the platform default) that the code cannot show.
3. **A public docblock** on a component, prop, emit or exported function: what a consumer needs to use it, not how it works inside.

A comment is at most two lines; a public docblock as short as its consumer needs. Reasoning and history go in the commit message or the pull request, conventions in CLAUDE.md, usage in the README or the playground. Commented-out code is deleted; git keeps it. When code changes, the comments on it are checked against the new code and rewritten or deleted.

**A project never works around Cardan UI.** A flaw or gap in a layer component, composable or token is fixed in cardan-ui, or reported to the user and left. A project does not style the layer's internal class names, provide its internal injection keys or copy its behaviour. When the user accepts a stopgap until a layer release, its comment says so and names that release or the Notion issue that plans it.

## Tests in the projects

A project that extends Cardan UI tests against the sibling checkout `../cardan-ui`, and its production build extends the layer's `main` on GitHub, so a change that needs a newer layer merges once that release is on `main`. That order is the standard way of working, not a question for the user: the final summary and the project's PR name the release it waits for. Always run `pnpm run typecheck`: a bare `nuxt typecheck` checks against the layer's `main` on GitHub. A defect a test finds is fixed, or left as a named `it.todo` or `test.fixme` with its cause, never tested around. The setup, the layer's helpers and its harness are in `cardan:project-tests`.

## Browser checks while you work

- Check a change in the browser while you work on it: the plugin's `playwright` MCP server (Chrome) loads the dev server, walks a page with the keyboard, reads the console and screenshots at 320px. Firefox and WebKit join in the review round (`cardan:review`, step 4).
- A browser check reads what it needs, not the whole page: `browser_snapshot` with `target` or `depth` for the element under test, `browser_evaluate` for a value, a screenshot only for layout.

---

## 🚨 Accessibility first: WCAG 2.2 A and AA

Cardan is an accessibility-first company: every frontend change must meet all 55 WCAG 2.2 level A and AA success criteria. In particular:

- Semantic HTML, full keyboard access, visible focus and a logical focus order.
- Labels, roles and descriptions for screen readers, and labelled forms with announced errors.
- Contrast of 4.5:1 for normal text and 3:1 for large text and graphical UI elements.
- Empty alt text for decorative images, descriptive alt text for the rest.
- Reflow from 320px wide, in every orientation.

Test with the keyboard alone and with a screen reader, and run the automated accessibility tests where the project has them (`pnpm test`, with vitest-axe).
