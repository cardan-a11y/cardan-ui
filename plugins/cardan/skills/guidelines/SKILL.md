---
name: guidelines
description: The shared frontend guidelines of the Cardan Nuxt projects (the review before every commit, dependencies, comments, browser checks, WCAG 2.2). Claude Code adds them to every session in a Cardan repository; the review round, accessibility patterns, CSS, Notion issues, the projects' tests and third-party workarounds each have a skill of their own.
---

# Cardan frontend guidelines

These guidelines apply in every Cardan Nuxt repository. They come from the
`cardan` plugin (`plugins/cardan` in cardan-ui); edit them there only. They
are printed into every session, so they hold what every change needs and
stay under 9,000 characters: from 10,000 on, a session gets only their
first 2 KB. What only some work needs is in a skill of the plugin. Load it
with the Skill tool when that work starts:

- `cardan:review` before the first `git commit`, `git push` or `gh pr create` of a session.
- `cardan:accessibility` before you build or change an interactive component, a form, a page, a status message or anything that updates in place.
- `cardan:css` before you write or change CSS, a component's style block or a CSS variable, and before you add a button, link or other control to a template.
- `cardan:notion-issue` when the work is for a Notion issue, when you write or update one, and after this session merges into `main`.
- `cardan:project-tests` before you add or change a test, or the test setup, in a project that extends Cardan UI.
- `cardan:workaround` before code reads a third-party dependency's private field or relies on behaviour it does not document.
- `cardan:dev-stack` before you start a dev server or an API, or open a project on localhost.

**Existing code is not the standard.** Where it conflicts with these guidelines or a skill, follow the rule and don't copy the pattern. Leave old code outside the task as it is and name it to the user in your summary. A deviation recorded in a comment, a test or CLAUDE.md stands.

## Branches and releases

- Each repository's CLAUDE.md says which branch work starts from and which branch a pull request targets; `/cardan:release` makes a release, and ends with a tag and a GitHub Release whose scan report is kept as evidence. Only the user can start it: after a merge into `main` that deploys a project, or ships a Cardan UI version, name it as the next step. A release, and `main` brought back into `develop`, needs no review: see the exceptions in `cardan:review`.
- **Every merge into a project's `main` that deploys raises `version`** in `package.json`, a patch unless the user says otherwise, so each has its own release and scan report. A hotfix, and in a project without `develop` every pull request, raises it itself, in the last commit before it is opened; a release from `develop` raises it there first. "A project's version" in [the release skill](${CLAUDE_PLUGIN_ROOT}/skills/release/SKILL.md) has the rest.
- **Netlify skips a build** when a push changes only documentation, AI or CI setup: the `ignore` command in each project's `netlify.toml` lists those paths (`CLAUDE.md`, `REVIEW.md`, `AGENTS.md`, `README.md`, `MIGRATION.md`, `docs/`, `.claude/`, `.cursor/`, `.mcp.json`, `.github/`, `.semgrepignore`, `.semgrep-exceptions.toml`, `.env.example` where the project has one, and in cardan-ui `plugins/` and `.claude-plugin/`, but not its `README.md`, which the playground shows). A merge of only those does not deploy. A new file or folder of that kind goes on the list in every project.
- **The Notion issue follows the work**: a commit for a Notion issue has a line `Notion: <url>`, and the issue is updated after each commit or push. A session that merges into `main`, and `/cardan:release`, also sweeps the issues of PRs merged into `main` in the last two weeks that are not Done. `cardan:notion-issue` says how, and how an issue is written.

## Review Before Commit, Push and PR

Run a review **before every `git commit`, `git push` and `gh pr create`** in a Cardan repository. The plugin's hook blocks those commands until the `cardan:cardan-reviewer` agent, or the `cardan:plugin-reviewer` for a change to the Claude Code setup alone, has reviewed the files exactly as they are now; any change after that, a fix included, needs a new review. `cardan:review` has the round: the cases that need no review, the checks to run first, the reviewer's brief, the browser check in Chrome, what to do with the findings and the report to the user. Never review your own changes in your own context, never record the reviewed state yourself, and skip the review only when the user explicitly says to skip it for this change.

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

## Tests in the projects

A project that extends Cardan UI tests against the sibling checkout `../cardan-ui`, and its production build and CI use the version tag that `extends` in its `nuxt.config.ts` pins (`github:cardan-a11y/cardan-ui#<version>`). A layer release reaches a project only through a pull request that moves the pin, so a change that needs a newer layer goes in that pull request, which opens once the tag exists. That order is the standard way of working, not a question for the user: the final summary names the release the branch waits for. Always run `pnpm run typecheck`: a bare `nuxt typecheck` checks against the pinned version on GitHub. Run a browser spec with `pnpm test:browser <spec>` (in Cardan UI too), never a bare `playwright test`, which has no base URL. A defect a test finds is fixed, or left as a named `it.todo` or `test.fixme` with its cause, never tested around. The setup, the layer's helpers and its harness are in `cardan:project-tests`.

## Browser checks while you work

- Check a change in the browser while you work on it: the plugin's `playwright` MCP server (Chrome) loads the dev server, walks a page with the keyboard, reads the console and screenshots at 320px. The review round runs its Chrome check (`cardan:review`, step 4); Firefox and WebKit run once per release, locally: in `cardan:release`, and for a project before a pull request into its `main` is opened (`cardan:pr-body`).
- A browser check reads what it needs, not the whole page: `browser_snapshot` with `target` or `depth` for the element under test, `browser_evaluate` for a value, a screenshot only for layout.

---

## 🚨 Accessibility first: WCAG 2.2 A and AA

Cardan is an accessibility-first company: every frontend change must meet all 55 WCAG 2.2 level A and AA success criteria. In particular:

- Semantic HTML, full keyboard access, visible focus and a logical focus order.
- Labels, roles and descriptions for screen readers, and labelled forms with announced errors.
- Contrast of 4.5:1 for normal text and 3:1 for large text and graphical UI elements.
- Empty alt text for decorative images, descriptive alt text for the rest.
- Reflow from 320px wide, in every orientation.

`cardan:accessibility` has the rules tests do not catch. Test with the keyboard alone, leave the screen reader test to a person (that skill says how), and run the automated accessibility tests where the project has them (`pnpm test`, with axe-core).
