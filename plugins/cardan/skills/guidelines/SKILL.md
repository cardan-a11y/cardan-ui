---
name: guidelines
description: The shared frontend guidelines of the Cardan Nuxt projects (the review before every commit, CSS, dependencies, the projects' tests, browser checks, WCAG 2.2). Claude Code adds them to every session in a Cardan repository.
---

# Cardan frontend guidelines

These guidelines apply in every Cardan Nuxt repository. They come from the
`cardan` plugin (`plugins/cardan` in cardan-ui); edit them there only.

## Branches and releases

- Each repository's CLAUDE.md says which branch work starts from and which branch a pull request targets; `/cardan:release` makes a release. A release, and `main` brought back into `develop`, needs no review: see the exceptions under "Review Before Commit, Push and PR".
- **Netlify skips a build** when a push changes only documentation, AI or CI setup: the `ignore` command in each project's `netlify.toml` lists those paths (`CLAUDE.md`, `REVIEW.md`, `AGENTS.md`, `README.md`, `MIGRATION.md`, `docs/`, `.claude/`, `.cursor/`, `.mcp.json`, `.github/`, and in cardan-ui `plugins/` and `.claude-plugin/`, but not its `README.md`, which the playground shows). A merge of only those does not deploy, and does not pick up a newer Cardan UI either. A new file or folder of that kind goes on the list in every project.
- **The Notion issue follows the work**: a commit for a Notion issue has a line `Notion: <url>` (after its `Review:` block when it has one), also with the Notion connector off (the reply then says the issue was not updated; `/mcp` turns Notion on). With the connector on, after each commit or push the session ticks the "Done when" boxes that change meets, links the commit or PR, and rewrites what the work made untrue (such as "not committed" or a list of open checks), without asking; the reply says so in one line. Status: In progress from the first commit, In review once its PR is open. Once the change is on production (merged into `main`, not `develop`; in a project also Netlify's production deploy of that merge succeeded, or was skipped for a docs-only merge; a deploy still running is not waited for: the reply says the issue waits for the sweep below), the issue gets "Live in Cardan UI <version>, <link to the PR merged into `main`>, <date>" or "Live on production, <link to the PR merged into `main`>, <date>", and Done when no box is left open; otherwise the reply names the box that blocks it. The session that merges into `main` does this; `/cardan:release`, and any session with the connector on once before its first task, does it for the issues on the `Notion:` lines of PRs merged into `main` in the last two weeks (`gh pr list --base main --state merged --search "Notion merged:>=<date>"`) that are not Done and have no Live line for that PR yet, such as after a merge in GitHub. For a Cardan UI release PR among them, it also takes the issues of the Cardan UI Issues database whose `Release` is that version and that are not Done, as the release skill's step 8 does.
- **A Notion issue is written to last**: it says what is true now and what to build, for whoever picks it up weeks later. It names files, components, functions, props, config keys and routes, never line numbers, commit hashes or branches that will be gone, and no count that drifts unless the number is the point. No history: no "split off on", analysis dates, "decided on <date>" or assignment notes; a decision reads as a decision, an issue it depends on is a mention. When work makes part of it untrue, that part is rewritten, not struck through. The commit or PR links and the Live line of the bullet above stay: they point to work, not to a state of the code.

---

## Review Before Commit, Push and PR

### 🚨 MANDATORY: a fresh reviewer checks every change before it leaves the machine

Run a review **before every `git commit`, `git push` and `gh pr create`** in a Cardan repository. There is no review in GitHub Actions, so this local review is the only one. Three cases need no review, each run as a command of its own (not chained with another commit, push or PR):

- A change that touches only documentation (Markdown files outside `plugins/` and `.claude/`). The plugin's own prompts and skills, CLAUDE.md and REVIEW.md are Markdown too, but they instruct Claude, so they are reviewed like code.
- A PR from a branch with nothing uncommitted and nothing unpushed: its commits are already on the remote, through the push gate or a push the user made outside it.
- A push that sends only commits already on `origin/main` or `origin/develop`, which arrived through reviewed pull requests. This covers bringing `main` back into `develop`; the release PR is the case above.

The `cardan` plugin's hook enforces it: it blocks those commands until the `cardan:cardan-reviewer` agent, or the `cardan:plugin-reviewer` for a change to the Claude Code setup alone, has reviewed the files exactly as they are now. When that agent finishes, the hook records the state of the working tree; any change after that, a fix included, needs a new review. Never record that state yourself. A review counts for each repository the reviewer names on its last lines (`Reviewed repository: <path>`, one per repository): the session's own, or a Cardan repository (one with a REVIEW.md) in the same parent folder, or a worktree of one of them (also one in `.claude/worktrees/`), so one session can work across the checkouts that sit side by side. Skip the review only when the user explicitly says to skip it for this change, by putting `SKIP_REVIEW=1` in front of the command; "commit this" or "push" is not a skip. The hook only sees the commands Claude runs: a push from the user's own terminal is not gated. Every commit is a review round, so commit a finished piece of work, not each step of it.

1. **Run the checks first**: `pnpm run lint`, plus `pnpm run typecheck` and `pnpm test` where the project has those scripts. REVIEW.md leaves out what ESLint enforces, so lint must pass on its own. Run each test suite the change concerns (`pnpm test`, and `pnpm test:browser` for what only a browser shows) once for a change that does not touch timing, twice when the change touches timing or adds or changes a test, and about five times only for a new browser spec around focus, transitions or observers. A change only to Markdown that no page renders (a CLAUDE.md, REVIEW.md, the plugin's prompts and skills) runs no test suite; Markdown a page shows, such as a project's `content/` or the README.md of Cardan UI's playground, is tested like code. A few repeats catch a flaky test; 15 to 35 cost more than they find.
2. **Start the reviewer**: launch the `cardan:cardan-reviewer` agent with the Agent tool (`subagent_type: "cardan:cardan-reviewer"`). When every uncommitted change is to the Claude Code setup (`plugins/`, `.claude-plugin/`, `.claude/`, a CLAUDE.md or REVIEW.md) or documentation, launch `cardan:plugin-reviewer` instead: it checks the hook, the instructions and their references rather than components, and skips the browser check. One reviewer may cover changes in several Cardan repositories side by side when the brief names each. Never review your own changes in your own context, and never use a `fork` (it inherits your context).
3. **Brief it** (except in the three cases above) with only the repository's absolute path, the diff command and the target branch, never your own reasoning or what you think is fine:
   - Before a commit: every uncommitted change (`git diff HEAD`, plus untracked files). The hook records the whole working tree as reviewed, so review all of it, not only what is staged.
   - Before a push or PR: the whole branch against the branch it will merge into (`git diff origin/<base>`, which includes uncommitted changes), the one the repository's CLAUDE.md names. If every commit on the branch was already reviewed this way and nothing changed since, the commit review covers it and the hook lets the push through.
4. **Test in Chrome, Firefox and WebKit** while the reviewer runs, when the change alters what a page shows or how it behaves (a component, page, style or composable; not documentation, tests, configuration or the plugin). The reviewer reads code only: this is the review round's browser check, and the only time a change runs in all three browsers. On the project's dev server (`pnpm dev` when it is not running), run for each page that shows the changed code:

   `node "${CLAUDE_PLUGIN_ROOT}/scripts/cross-browser.mjs" <url> [--focus <css>] [--steps Tab,Enter,click:<css>,hover:<css>,…] [--snapshot <css>] [--login <email>:<password>] [--browsers firefox,…]`

   It opens the page in the three browsers at once, runs the steps (ten Tabs by default; `--focus` starts at the changed element) and prints one table: console errors, horizontal scroll at 320px and 1280px, and after each step where focus is and what is open, with the side of its trigger a popover sits on. `--snapshot` adds the accessibility tree of the changed element. A row marked ≠ differs between browsers, and is a finding handled like the reviewer's in the next step: 🔴 Important when the change does not work in a browser (a control that cannot be reached or used, focus lost or trapped, a console error, content cut off), 🟡 Nit when it works but looks or sits differently. A page behind sign-in takes `--login` with the project's local development account (ask the user for it once; never a real one): it signs in once and shares the session with the three browsers. `--browsers` reruns only the browser that failed. Focus that differs after a click in WebKit is Safari's own behaviour, which the script explains when it happens. Read a screenshot it saved only to see a layout difference. After a fix, run it again. When it says a browser is not installed, run the install command it prints once.

   When a difference needs a closer look than the table and screenshots give, ask the user to switch on the `cardan-browsers` plugin with `/plugin` (installing it there first from the `cardan-ui` marketplace when it is not listed): it adds the `playwright-firefox` and `playwright-webkit` MCP servers. Ask them to switch it off again afterwards, so it costs nothing in other sessions.
5. **Act on the findings**:
   - 🔴 Important: fix it. If after checking the code you think the finding is wrong, tell the user why instead of fixing it. After fixes, run the reviewer again on the changes since, saying in the brief that it is a re-review (Important findings only). Never commit or push with an open Important finding unless the user decides to.
   - 🟡 Nit: fix the clear ones before the re-review and list the rest for the user.
6. **Report**: before the re-review, and before you commit, push or open the PR, show the user the tally, the browser check (the browsers it ran in, or why it was skipped) and every finding with what you did with it and why: fixed (and how), not fixed (and the reason), or left for the user to decide. The user can veto a decision only when they see the reasoning. Put the same in the commit message body, below a `Review:` line: the tally of every round, then one line per finding with its fate (the cross-browser check's ≠ rows included). A later session's PR collects them from `git log` into its description (the `cardan:pr-body` skill has the format).

The reviewer's report arrives a moment before the hook records it: when a commit right after the report is blocked as "not reviewed", wait a few seconds and try once more before anything else.

---

## CSS

- Nested classes, not classes on the root element; mobile-first; logical properties and values.
- The CSS variables of Cardan UI for colors, spacing, typography and the rest.
- Think through class placement, order, priority and defaults: remove redundant classes, put a class on the parent or the child so it repeats least, group elements logically. Offer to extract a repeated pattern into a utility class or a Vue component, depending on the project's conventions.

## Dependencies

Avoid a new external dependency unless it is necessary. A dependency that Cardan UI already lists is not a new one: reusing it in a project is fine, especially a Nuxt module, and better than writing your own version.

Look up a Nuxt API, config key or official module in the plugin's `nuxt` MCP server (the documentation at `https://nuxt.com/mcp`) rather than from memory.

## Comments

Code explains itself; a comment is the exception. Before writing one, give a better name, extract a function or a constant, or pin the behaviour with a test whose name says it: a test fails when the behaviour changes, a comment goes stale. Only three kinds of comment stay:

1. **A workaround**: what is wrong or missing (the library and its version, the browser, the API) and when it can go. It uses a third-party dependency's public API: its documented options, events, hooks and types, or a check of our own before a call. A private field (`_name`, an internal key or plugin name) or behaviour such a dependency does not document is a last resort, for when no public way exists; its comment names the public ways that were tried, and it gets an entry in the repository's tripwire test, `tripwires.test.ts` in its test folder (on Cardan UI's runner, `test/tripwires.ts`), which fails once that dependency moves to another minor version, unless a test that runs on the real dependency fails once it breaks: the comment then names that test. Nothing else gets an entry: not a workaround on public APIs, which the tests cover, and not a wait for a Cardan UI release, whose comment names that release or the Notion issue that plans it. A project's stopgap for Cardan UI follows the rule below, also when it uses the layer's internals.
2. **A deliberate deviation** from a standard or from the obvious approach (the APG pattern, WCAG, the platform default) that the code cannot show.
3. **A public docblock** on a component, prop, emit or exported function: what a consumer needs to use it, not how it works inside.

A comment is at most two lines; a public docblock as short as its consumer needs. Reasoning and history go in the commit message or the pull request, conventions in CLAUDE.md, usage in the README or the playground. Commented-out code is deleted; git keeps it. When code changes, the comments on it are checked against the new code and rewritten or deleted.

**A project never works around Cardan UI.** A flaw or gap in a layer component, composable or token is fixed in cardan-ui, or reported to the user and left. A project does not style the layer's internal class names, provide its internal injection keys or copy its behaviour. When the user accepts a stopgap until a layer release, its comment says so and names that release or the Notion issue that plans it.

## Tests in the projects

- **One setup**: a project that extends Cardan UI tests against the sibling checkout `../cardan-ui`: its `$test` block in `nuxt.config.ts` extends the local layer, so `pnpm test` and `pnpm test:layer` (the same single `vitest run`; `test:layer` is what Cardan UI's `pnpm test:projects` calls, `test:watch` watches) and the build of `pnpm test:browser` (`envName: 'test'`) use it, and `pnpm run typecheck` (`NODE_ENV=development`) does through `$development`: a bare `nuxt typecheck` checks against the layer's `main` on GitHub, so always run `pnpm run typecheck`. Production builds extend `github:cardan-a11y/cardan-ui` (`main`); CI checks that `main` out as `../cardan-ui`, so a change that needs a newer layer merges once that release is on `main`. That order is the standard way of working, not a question for the user: the final summary and the project's PR name the release it waits for. Cardan UI's `pnpm test:projects --branch <name>` checks out the branch that waits for the release in each project that has it, tests it and switches back; without it, each checkout is tested on the branch it is on, and the unmerged branches it skipped are named.
- **The layer's helpers** come from the checkout, never copied: `#layer-test/…` in vitest, `../cardan-ui/test/browser/helpers.ts` in Playwright with `test` and `expect` from the project's own `@playwright/test`. happy-dom has no CSS, layout, Popover API or top layer (`../cardan-ui/test/a11y.ts` and `dom.ts`), so Dialog, Popover and top-layer behaviour belong in `test:browser`. A defect a test finds is fixed, or left as a named `it.todo` or `test.fixme` with its cause, never tested around.
- **The layer's harness** replaces a project's own copies once it adopts it: `vitest.config.ts`, `test/browser/serve.mjs` and `playwright.config.ts` call the functions of `../cardan-ui/test/config/` by a relative path (config files load before any alias). `cardanVitestConfig()` and `cardanPlaywrightConfig()` return plain objects the project passes to its own `defineVitestConfig` and `defineConfig` (with its own `devices`), and `serve()` takes the project's `nuxt/kit` as `kit`, so no package resolves from the checkout. In tests, `#layer-test/tripwires` runs the tripwire entries, `#layer-test/api` is the API fake (with `sanctumClient: true` the Sanctum client is mocked for every test), `withApi()` from `../cardan-ui/test/browser/api.ts` the browser's, and `await expectNoViolations()` replaces `toHaveNoViolations()` and its type shim. CI calls `cardan-a11y/cardan-ui/.github/workflows/project.yml@main`. Cardan UI's CLAUDE.md, under Tests, lists them.

## Browser checks while you work

- Check a change in the browser while you work on it: the plugin's `playwright` MCP server (Chrome) loads the dev server, walks a page with the keyboard, reads the console and screenshots at 320px. Firefox and WebKit join in the review round (step 4 above).
- A browser check reads what it needs, not the whole page: `browser_snapshot` with `target` or `depth` for the element under test, `browser_evaluate` for a value, a screenshot only for layout. A snapshot or screenshot of the whole page at every step is what makes these checks expensive.

---

## 🚨 Accessibility first: WCAG 2.2 A and AA

Cardan is an accessibility-first company: every frontend change must meet all 55 WCAG 2.2 level A and AA success criteria. In particular:

- Semantic HTML, full keyboard access, visible focus and a logical focus order.
- Labels, roles and descriptions for screen readers, and labelled forms with announced errors.
- Contrast of 4.5:1 for normal text and 3:1 for large text and graphical UI elements.
- Empty alt text for decorative images, descriptive alt text for the rest.
- Reflow from 320px wide, in every orientation.

Test with the keyboard alone and with a screen reader, and run the automated accessibility tests where the project has them (`pnpm test`, with vitest-axe).
