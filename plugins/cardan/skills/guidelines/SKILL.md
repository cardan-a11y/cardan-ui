---
name: guidelines
description: The shared frontend guidelines of the Cardan Nuxt projects (the review before every commit, dependencies, comments, browser checks, WCAG 2.2). Claude Code adds them to every session in a Cardan repository; the review round, accessibility patterns, CSS, Notion issues, the projects' tests and third-party workarounds each have a skill of their own.
---

# Cardan frontend guidelines

These guidelines apply in every Cardan Nuxt repository. They come from the
`cardan` plugin (`plugins/cardan` in cardan-ui); edit them there only. They
hold what every change needs. What only some work needs is in a skill of the
plugin. Load it with the Skill tool when that work starts:

- `cardan:review` before the first `git commit`, `git push` or `gh pr create` of a session.
- `cardan:accessibility` before you build or change an interactive component, a form, a page, a status message or anything that updates in place.
- `cardan:css` before you write or change CSS, a component's style block or a CSS variable, and before you add a button, link or other control to a template.
- `cardan:pr-body` before you open a pull request.
- `cardan:notion-issue` when the work is for a Notion issue, when you write or update one, and after this session merges into `main`.
- `cardan:project-tests` before you add or change a test, or the test setup, in a project that extends Cardan UI.
- `cardan:workaround` before code reads a third-party dependency's private field or relies on behaviour it does not document.
- `cardan:dev-stack` before you start a dev server or an API, or open a project on localhost.

**Existing code is not the standard.** Where it conflicts with these guidelines or a skill, follow the rule and don't copy the pattern. Leave old code outside the task as it is and name it to the user in your summary. A deviation recorded in a comment, a test or CLAUDE.md stands.

## Branches, releases and review

- Each repository's CLAUDE.md says which branch work starts from and which branch a pull request targets.
- Only the user can start `/cardan:release`: after a merge into `main` that deploys a project, or ships a Cardan UI version, name it as the next step.
- A new file or folder that holds only documentation, AI or CI setup goes on the `ignore` list in each project's `netlify.toml`, so a change to it does not deploy.
- The plugin's hook blocks `git commit`, `git push` and `gh pr create` until a reviewer agent has reviewed the files exactly as they are now: `cardan:review` has the round. Never review your own changes in your own context, never record the reviewed state yourself, and skip the review only when the user explicitly says to skip it for this change.

## Dependencies

Avoid a new external dependency unless it is necessary. A dependency that Cardan UI already lists is not a new one: reusing it in a project is fine, especially a Nuxt module, and better than writing your own version.

Look up a Nuxt API, config key or official module in the plugin's `nuxt` MCP server (the documentation at `https://nuxt.com/mcp`) rather than from memory.

## Comments

Code explains itself; a comment is the exception. Before writing one, give a better name, extract a function or a constant, or pin the behaviour with a test whose name says it. Only three kinds of comment stay:

1. **A workaround**: what is wrong or missing (the library and its version, the browser, the API) and when it can go. It uses a third-party dependency's public API: its documented options, events, hooks and types, or a check of our own before a call. A private field or behaviour such a dependency does not document is a last resort with rules of its own: load `cardan:workaround` first.
2. **A deliberate deviation** from a standard or from the obvious approach (the APG pattern, WCAG, the platform default) that the code cannot show.
3. **A public docblock** on a component, prop, emit or exported function: what a consumer needs to use it, not how it works inside.

A comment is at most two lines; a public docblock as short as its consumer needs. Reasoning and history go in the commit message or the pull request, conventions in CLAUDE.md, usage in the README or the playground. Commented-out code is deleted; git keeps it. When code changes, the comments on it are checked against the new code and rewritten or deleted.

**A project never works around Cardan UI.** A flaw or gap in a layer component, composable or token is fixed in cardan-ui, or reported to the user and left. A project does not style the layer's internal class names, provide its internal injection keys or copy its behaviour. When the user accepts a stopgap until a layer release, its comment says so and names that release or the Notion issue that plans it.

## Tests

- Run `pnpm run typecheck`, never a bare `nuxt typecheck`, which in a project checks against the pinned layer on GitHub, and a browser spec with `pnpm test:browser <spec>`, never a bare `playwright test`, which has no base URL.
- A defect a test finds is fixed, or left as a named `it.todo` or `test.fixme` with its cause, never tested around.
- A project develops and tests against `../cardan-ui`, but builds and runs CI on the version tag it pins. A change that needs a newer layer waits for that release: name it in the final summary, don't ask.

## Browser checks while you work

Check a change in the browser while you work on it, with the plugin's `playwright` MCP server (Chrome): with the keyboard, the console and at 320px. Read what the check needs, not the whole page: `browser_snapshot` with `target` or `depth`, `browser_evaluate` for a value, a screenshot only for layout.

---

## 🚨 Accessibility first: WCAG 2.2 A and AA

Cardan is an accessibility-first company: every frontend change must meet all 55 WCAG 2.2 level A and AA success criteria, in light and dark mode and from 320px wide. `cardan:accessibility` has the rules tests do not catch. Test with the keyboard alone, run the automated tests (`pnpm test`, with axe-core where the project has it), and leave the screen reader test to a person (that skill says how).
