---
name: release
description: Release in a Cardan repository. In cardan-ui, a new version: version, changelog, migration notes, the plugin, review and pull request, and after the merge the tag, the GitHub Release with its scan report and a pull request per project that moves its pin. In a project that releases from develop (cardan-academy-nuxt, cardan-auditor-nuxt), uncommitted work first through its own reviewed PR into develop, then the pull request from develop into main with the merged PRs as its description, main back into develop after a hotfix, and the GitHub Release. In a project without develop (cardan-cms-nuxt, cardan-support-nuxt, cardan-all-access-nuxt), a GitHub Release per version merged into main.
disable-model-invocation: true
---

Look at the repository first: `git remote get-url origin`. In cardan-ui,
follow "Release Cardan UI". In a project with a `develop` branch, follow
"Release a project". In a project without one, follow "Release a project
without `develop`". Each ends with "The GitHub Release and its scan".

## Release Cardan UI

Release the changes on the current branch of cardan-ui as a new version.
The branch names what it holds, not a version, so pick the version here:
the next patch after `version` in `package.json` on `main` (2.3.x) is the
norm, a minor one (2.x.0) for a breaking change; ask the user before
making a minor one.

Every merge into `main` that changes the layer is a version of its own with
its own tag, also on the same day: a project pinned to a tag never gets a
fix that joins that version later. The layer is what a project loads or its
tests import: `app`, `auth`, `i18n`, `modules`, `server`, `test`,
`nuxt.config.ts` and the dependencies. A merge of only the plugin, CI,
documentation or the playground needs no version.

When the `version` on `origin/main` is 2.10.0 or higher and `gh release view
<version>` does not find it, that release was merged but not finished: go on
at step 10 for it before anything else.

1. **Version**: set `version` in `package.json`.
2. **Changelog**: add a `<ChangelogEntry v="<version>" date="<today>">`
   above the previous one in `.playground/pages/changelog.vue`, one `<li>`
   per change, in the voice of the entries there.
3. **Migration notes**: in `MIGRATION.md`, describe only what a project
   that extends the layer must do, or a change that can break it; the
   changelog lists every change, so the notes leave the rest out. That is: new tokens for `main.css`, renamed
   props or classes, behaviour that changes for stored content, modules or
   CSP hosts a project needs. A plugin change is not a migration note: the
   projects pick it up by themselves (step 5). A patch release is
   a `### <version>` subsection in the current minor's section: below the
   minor's own notes, which are everything before its first patch
   subsection, and above the previous patch. A minor release is a new
   section, `## Upgrading to <version>`, above the previous minor. So the
   newest release is at the top of the file, and within a minor the minor's
   own notes come first. A release
   that asks nothing of the projects gets only the line `<version> needs nothing from
projects. See changelog for details.`, without details: the changelog says what it
   changed. Then keep the five most recent releases that ask something, the
   one you are writing included, with the one-line sections between them,
   and remove everything older, so the file stays short for the projects
   and for the AI sessions that read it. A one-line release removes
   nothing. A release is a `### <version>` subsection, or a minor's own
   notes: everything in its section before its first `### <version>`
   subsection, with their topical `###` subsections. Remove from the oldest
   up, and a `## Upgrading to` section itself when nothing is left in it.
   The projects are kept up to date, and older notes stay in the history of
   the file (`git log -p MIGRATION.md`).
4. **CLAUDE.md**: update the sections, or the component family's file in
   `.claude/rules/`, that describe what changed, so they stay true.
5. **Plugin**: if anything under `plugins/cardan` changed, say so in the PR
   description. The projects receive it by themselves after the merge: the
   `cardan-ui` marketplace auto-updates (`autoUpdate` in their
   `.claude/settings.json`), within minutes of a session's start, and
   applies from the next launch or `/reload-plugins`. A machine that added
   the marketplace from a local cardan-ui checkout runs that checkout as it
   is, without updates. The Playwright MCP server in `.mcp.json` is pinned, and the
   cross-browser script uses the same version; bump it there, and in
   `plugins/cardan-browsers/.mcp.json`, when a newer `@playwright/mcp` is
   wanted.
6. **Checks**, after steps 1 to 5, so they run on the files the release
   commits. In this order, since the two browser steps are the long ones
   and never run side by side:
   - `pnpm run lint`, `pnpm run typecheck`, `pnpm test` and
     `pnpm test:tooling`.
   - `node .github/scripts/semgrep-pins.mjs`: `.github/semgrep`, which the
     `static` job in `ci.yml` runs, must equal the same files of
     `cardan-a11y/ci` at `v1`, the version the projects run. When they
     differ, run it with `--write` and review the diff as part of this
     release: a changed option of `run-semgrep.sh` or `sast_filter.py` can
     also need a change in `ci.yml`.
     When it cannot read them (exit 2: `gh` signed out or no
     access to the private repository), stop and ask the user.
   - `pnpm test:browser --if-changed`: it skips the suite when a full run
     already passed on this code, as in the round of the fix just before,
     and says so; the PR description repeats that line. What a release
     writes does not count as a change (the version, the entries of the
     changelog page, Markdown outside the playground), nor does the plugin,
     so the sweep does not see the new changelog entries.
     Only the script notes a pass: never write that note yourself.
     When this run or `pnpm test` is over the time budget in
     `.claude/rules/tests.md`, the final report names the slowest spec files.
   - `pnpm test:projects` in the background, and while it runs the review
     of step 8 when one is needed.

   `pnpm test:projects` runs the suites of each sibling
   project against this checkout, one project at a time, each on the branch
   it is on after a `git fetch` (a failed fetch is reported, not fatal; the
   summary says how far each tested branch is behind); `--branch <name>` checks out the project branch that waits for
   this release where it exists, and switches back afterwards: its `test:layer`
   and, once that passes, its `test:browser` (Playwright, on the project's
   own port). It leaves the browser suites out by itself, and says so, when
   nothing a project loads differs from `origin/main` (only the playground,
   Markdown, the plugin and CI setup, or the version); `--browser` runs
   them anyway, `--skip-browser` leaves them out for a quick run. A project that is not checked out or has no
   `test:layer`, a failed suite, or a branch it could not switch to, stops
   the release; `--skip <name>` leaves a project out on purpose, only when
   the user says so, and the PR description names it. It lists the unmerged local branches it did not
   test; one that waits for this release is tested with `--branch` before
   going on. A checkout with uncommitted changes is not switched: ask the
   user to commit or stash them.
   A project with more entries in its `layer-selectors.json` than its
   `layerSelectors` in `test/projects.json` fails the run: take the entries
   out, never raise the number. Where the run says a project has fewer,
   lower the number to it.
   Then the look, for each project with a `test/browser/look.spec.ts`:
   `pnpm look <project>` (after `pnpm test:projects`, one at a time) writes
   a before/after report of the project's pages, `origin/main` of both
   against the checkouts, and prints its path and per page how much there
   is to look at. It fails nothing. Read the rows it lists (a screenshot
   only for a row you cannot place): a change the branch's commits or
   MIGRATION.md name is intended; one nobody named is a finding, fixed or
   put to the user with the report's path, and the PR description lists
   what was left as intended. A new layout fault is 🔴 Important.
7. **Cross-browser check**: the only time a change to the layer runs in
   Firefox and WebKit, after `pnpm test:projects` finished, on this machine only: in a
   cloud session, stop here and ask the user to run the release locally.
   On the playground's dev server, run the review skill's script with
   `--browsers all` (its step 4 has the options and what a ≠ row means)
   on the playground page of each component, composable or style the
   branch changed (`git diff --name-only origin/main -- app auth`), with
   `--focus` on the changed element where the page shows several. A ≠ row
   is a finding: 🔴 Important when the change does not work in a browser
   (a control that cannot be reached or used, focus lost or trapped, a
   console error, content cut off), 🟡 Nit when it works but looks or sits
   differently. Focus that differs after a click in WebKit is Safari's own
   behaviour, which the script explains. A fix goes through a review round
   before the release commit; the PR description lists the ≠ rows and
   their fate. A branch that changes nothing a page loads skips it, and the
   PR says so.
8. **Review**: none when the fixes on the
   branch were reviewed in this checkout and the release changes only the
   version in `package.json`, entries of the changelog page and
   documentation: the hook lets that commit and its push through (the
   `cardan:review` skill's exceptions). When it blocks, something else
   changed since the last review, such as a CLAUDE.md or a rule file from
   step 4, or the fix was reviewed elsewhere: run the round of the
   `cardan:review` skill, without running the suites of step 6 again.
9. **Pull request**: commit, push and open the PR against `main` with the
   `cardan:pr-body` skill, whose "Local review" names the release commit as
   not reviewed, by that exception. Merge only when the user says so. After the
   merge, go on with step 10; the next work starts on a new branch named
   for what it holds, cut from `main`.
10. **Tag and GitHub Release**, right after the merge, as "The GitHub
   Release and its scan" describes, with the tag `<version>`, without a
   `v`. The notes are the version's changelog entry as a Markdown list and
   then its section of `MIGRATION.md` (for a minor, its own notes: up to
   the first patch subsection), with relative links rewritten to
   `https://github.com/cardan-a11y/cardan-ui/blob/<version>/…`.
11. **The projects' pins**, once the tag exists; a failed scan does not hold
   them up unless the user says so. One pull request per project in
   `test/projects.json`, one project at a time, with this checkout on the
   merged `main`:
   - **Branch**: the project branch that waits for this release, else
     `chore/cardan-ui-<version>` cut from `origin/develop`, or from
     `origin/main` where there is no `develop`. When a pull request that
     moves the pin to an earlier version is still open, raise the pin on its
     branch instead. A checkout with uncommitted changes that are not for
     this release: leave it and name it to the user.
   - **Pin**: in the production `extends` of `nuxt.config.ts`,
     `github:cardan-a11y/cardan-ui#<version>`, and
     `github:cardan-a11y/cardan-ui/auth#<version>` where it extends the auth
     layer, always the same version: CI fails on two. Development and tests
     keep `../cardan-ui`.
   - **Changes**: what `MIGRATION.md` asks of this project in every version
     after its old pin (without a pin yet, in this one), and nothing else besides the work that waited on the
     branch. A `layer-ref` in its `ci.yml` goes.
   - **Version**: in a project without `develop`, the pull request raises
     the project's own version, as "A project's version" says.
   - **Review, push and pull request** as the `cardan:review` and
     `cardan:pr-body` skills describe. Merge only when the user says so.
12. **Notion**: after the tag, the issues on the release PR's `Notion:`
   line go live as the `cardan:notion-issue` skill's "The Notion issue
   follows the work" describes. A commit without a `Notion:` line leaves its issue off that
   line, so also query the Cardan UI Issues database
   (`collection://251012ed-b3a1-41c1-8fb2-a93c9f62fbef`) for the issues
   whose `Release` is `Cardan UI <version>` and whose `Status` is not
   `Done`, and treat each the same way. Its work is in the release when its
   commits are on `origin/main` or the changelog entry names it; an issue
   whose work is not gets no Live line, keeps its status and is named to
   the user. What the release itself checked meets the boxes that wait
   for it: a box that waits for `pnpm test:projects` or the cross-browser
   check is ticked when step 6 or 7 passed it, one that waits for the look
   when its rows were read and each change was named or accepted, with the
   PR as its link, so that box does not keep the issue from Done. That
   skill's sweep runs the same query for a release merged in GitHub.

## Release a project

`main` is production, `develop` is staging. Every change reaches `develop`
through a reviewed pull request, so a release is one pull request from
`develop` into `main` with no code of its own, and it needs no review: the
review hook lets a PR from a branch with nothing uncommitted or unpushed
through, and a push that sends only commits already on `origin/main` or
`origin/develop`, each as a command of its own. Work that has not reached
`develop` yet goes there first, as part of the release (step 1).

1. **Stand on develop**: `git fetch origin`, then look at `git status`:
   - On `develop` with uncommitted changes: they are the last work of this
     release. `git switch -c <branch>`, named after what the changes do in
     the style of the repository's branches (`git branch -a`), and follow
     "Work for the release" below.
   - On another branch with uncommitted changes, or with commits on
     neither `origin/develop` nor `origin/main` (`git log
     origin/develop..HEAD --not origin/main` lists them): git cannot tell
     a branch cut from `develop` from a hotfix cut from `main`, so its pull
     request does (`gh pr view --json baseRefName,state`). An open PR into
     `develop`, or none when the user confirms the branch belongs to this
     release: follow "Work for the release". An open PR into `main` is a
     hotfix, not part of the release: ask the user whether to wait for it
     and bring `main` into `develop` (step 4) first. A merged PR, also a
     squash merge whose commits are on neither branch, is done: go on as
     in the next bullet. Ask too when the work looks unfinished, such as
     failing checks or a TODO in the diff.
   - Otherwise (a clean `develop`, `main` after a hotfix, a branch that is
     already merged): `git switch develop` and
     `git pull --ff-only origin develop`. A hotfix on `main` reaches
     `develop` through step 4, not as work of its own.
2. **Collect the release**: `git log --first-parent --format=%s
origin/main..origin/develop` lists one line per pull request merged into
   `develop` since the last release (a squash commit's subject, or a merge
   commit). Take each PR's title from `gh pr view <number> --json title`
   where the subject only names its number. Leave out a "Bring main into
   develop" merge (step 4). Nothing to release when the list is empty.
3. **Open the release PR**: first do the steps of its own that the
   project's CLAUDE.md lists for a release, such as a version bump or
   release notes elsewhere, each through its own pull request as that
   CLAUDE.md describes. Run "A project's cross-browser check". Check that
   the version on `origin/develop` is
   higher than on `origin/main` ("A project's version"), then
   `gh pr create --base main --head develop`, titled `Release <version>`.
   The description is a list with one bullet per merged PR, as
   `#<number> <title>`, in the order they were merged, then a line that says
   what to check on production, one with the result of the cross-browser
   check, a `Notion:` line with the issues on those
   PRs' `Notion:` lines, and the attribution line the session was given. Merge only when the user says
   so, with a merge commit, never a squash: a squash makes `main` and
   `develop` diverge and the next release shows the old commits again.
4. **Bring main back into develop only after a hotfix** merged into
   `main`, so staging and the next release have it too. Not after a
   release: `main` then differs from `develop` by a merge commit alone.
   After `git fetch origin`, `git log --no-merges --oneline
origin/develop..origin/main` lists the commits `develop` lacks; when it
   is empty there is nothing to bring back. Otherwise stand on an
   up-to-date `develop` (`git switch develop`, `git pull --ff-only origin
develop`), so the review hook lets the pull request through, and open it:
   `gh pr create --base develop --head main --title "Bring main into
develop" --body "Hotfix #<number>, back into develop."`, with the
   attribution line the session was given under it. When `main` conflicts
   with `develop`, such as on the version both raised (keep the higher),
   merge `origin/main` into a branch
   `chore/main-into-develop` cut from `origin/develop`, resolve it there,
   run a review round on it and open the pull request from that branch.
   Merge only when the user says so, with a merge commit.
5. **Cardan UI**: production builds with the version that `nuxt.config.ts`
   pins. When the pin on `origin/develop` is newer than on `origin/main`,
   name both versions in the release PR and check that `develop` did what
   cardan-ui's `MIGRATION.md` asks for the versions in between. Notes of
   older cardan-ui releases are removed from the file over time; find them
   with `git log -p MIGRATION.md` in cardan-ui. A release does not move the
   pin itself: when cardan-ui has a newer release, say so.
6. **GitHub Release**: after the merge, also of a hotfix that deploys, as
   "The GitHub Release and its scan" describes. The notes are the release
   PR's list of merged PRs, or the hotfix's own `#<number> <title>`.
7. **Notion**: after the merge, the issues on the `Notion:` lines of the
   merged PRs go live as the `cardan:notion-issue` skill's "The Notion
   issue follows the work" describes.

### Work for the release

The work's own pull request into `develop`, and the release's own pull
requests, before step 2. The user is asked once, in step 5, apart from the
questions step 1 and the review round may raise.

1. **Bring the branch up to date** before the review, so the reviewer
   sees the tree that is pushed: `git stash --include-untracked`,
   `git rebase origin/develop`
   (a fast-forward for a branch without commits of its own), then
   `git stash pop`, and resolve a conflict before going on.
2. **Checks, review and browser check** as the `cardan:review` skill
   describes, against `origin/develop`, with
   the fixes and the re-review they lead to. A finding outside the
   change, such as one in Cardan UI or a third-party component, is
   reported to the user, who decides whether and where it is fixed.
3. **Commit, push and open the PR** into `develop` with the
   `cardan:pr-body` skill, after the report of that skill's step 6.
   When `develop` moves on during the review, leave the branch as it is: a
   rebase now changes the reviewed tree and needs another review round.
4. **The release's own pull requests**: the ones the project's CLAUDE.md
   lists for a release (see step 3 of "Release a project"), such as the
   version bump and the release notes. Write them from the PRs that
   step 2 lists plus this one, which is not merged yet. Neither needs a
   review round when the work was reviewed in this checkout: the hook lets
   through a change of only the `version` in `package.json` and
   documentation since the last review (the `cardan:review` skill's
   exceptions). When it blocks, run the round as in step 2.
5. **Merge into develop**: ask the user once whether to merge the PRs into
   `develop`, this one and the version bump (a staging deploy, not
   production), and merge them the way the repository's history does (a
   merge commit when `git log` shows "Merge pull request"). Release notes
   that are published when they merge wait for production, as the
   project's CLAUDE.md says. Then `git switch develop`,
   `git pull --ff-only origin develop`, and go on with step 2; in step 3
   the project's own steps are then done, the cross-browser check is not.

## Release a project without `develop`

Every merge into `main` that deploys is a release; its pull request went
through review like any other. Run this after the merge. While the pull
request is still open, first see to its version ("A project's version") and,
when its description does not mention it, to "A project's cross-browser
check"; merge only when the user says so.

1. **Collect the release**: `git fetch origin --tags`, then
   `git log --first-parent --format='%H %s' <tag>..origin/main` with the tag
   of the newest GitHub Release (`gh release list --limit 1`). When there is
   none yet, take the newest merge that raised the version alone. There is
   nothing to release when nothing on the list deploys. A merge that deploys
   after the last one that raised the version forgot it: see "A project's
   version".
2. **GitHub Release** on each merge of that list that raised the version,
   the oldest first, as "The GitHub Release and its scan" describes. The
   notes are one bullet per PR merged since the version before it, as
   `#<number> <title>`, in the order they were merged.
3. **Notion**: the issues on the `Notion:` lines of those PRs go live as the
   `cardan:notion-issue` skill's "The Notion issue follows the work"
   describes.

## A project's cross-browser check

The only time a project's own pages run in Firefox and WebKit: before a
pull request into the project's `main` is opened, be it a release from
`develop`, a hotfix, or any pull request in a project without `develop`. It
runs on this machine only: a cloud session writes in the pull request that
the check is still open, and it is run locally before the merge.

On the project's dev server (the `cardan:dev-stack` skill), with the code
that will be merged checked out, run the review skill's script with
`--browsers all` (its step 4 has the options and what a ≠ row means) on each
page that shows a component, page, composable or style the pull request
changes (`git diff --name-only origin/main...HEAD -- app`), with `--focus` on
the changed element. A pull request that changes none of these, such as one
that only moves the Cardan UI pin, skips it.

A ≠ row is judged as in step 7 of the Cardan UI release. A 🔴 Important one
is fixed before the merge, through a review round and, in a release from
`develop`, a pull request of its own into it; one that comes from a layer
component is reported to the user, not worked around. The description says
which browsers ran, or why it was skipped, and lists the ≠ rows and their
fate: under "Local review", or in a release PR on a line below its list.

## A project's version

Every merge into a project's `main` that deploys raises `version` in
`package.json`, so each has its own tag, GitHub Release and scan report. A
merge that Netlify skips (only documentation, AI or CI setup) needs no
version and no release. The `ignore` command in the project's `netlify.toml`
lists those paths: `CLAUDE.md`, `REVIEW.md`, `AGENTS.md`, `README.md`,
`MIGRATION.md`, `docs/`, `.claude/`, `.cursor/`, `.mcp.json`, `.github/`,
`.semgrepignore`, `.semgrep-exceptions.toml` and, where the project has one,
`.env.example`. They count for cardan-all-access-nuxt too, which has another
host. Cardan UI's own list also has `plugins/` and `.claude-plugin/`, but not
its `README.md`, which the playground shows.

- **How much**: a patch above the version on `origin/main`, unless the user
  says otherwise. When `origin/main` has none yet, the branch keeps the one
  it brings: cardan-cms-nuxt and cardan-support-nuxt start at 1.0.0, in the
  pull request that pins Cardan UI 2.10.0.
- **Where**: a release from `develop` raises it on `develop`, through a pull
  request of its own before the release PR. A hotfix, and every pull request
  in a project without `develop`, raises it itself.
- **Who**: the session that opens the pull request, in the last commit before
  it does, with the changelog entry where the project keeps a changelog (its
  own `release` skill or CLAUDE.md says how). On a Dependabot pull request
  into `main`, the session that merges it does this first.
- **Before the merge**, after a `git fetch`: the pull request's version must
  be higher than `git show origin/main:package.json` has. When another one
  took the number first, git merges the two without a conflict: merge
  `origin/main` into the branch, raise the version again and run a review
  round, since the branch now holds other code.
- **After a merge that forgot it**: a pull request into `main` from
  `chore/release-<version>`, cut from `origin/main`, with only the version
  and its changelog entry. Its release covers the forgotten merge too, and
  names both in its notes. In a project with `develop`, `main` then goes
  back into `develop`, as after a hotfix.

## The GitHub Release and its scan

The release is already deployed or merged: the pull request was the gate,
this is the record. Publishing the GitHub Release starts a scan of the whole
released commit, which attaches its report to the release.

1. **Tag name**: cardan-ui `<version>`, a project `release-<version>`. When
   that tag exists on another commit, the merge forgot its version: see "A
   project's version".
2. **Commit**: the merge commit on `main`, by its full SHA
   (`gh pr view <number> --json mergeCommit --jq .mergeCommit.oid`), never a
   branch name. Check that `git show <sha>:package.json` has the tag's
   version.
3. **Publish**, with the notes in a file outside the repository:
   `gh release create <tag> --target <sha> --title <tag> --notes-file
<file>`. It creates the tag too, which a ruleset allows a repository admin
   only. When GitHub refuses it, give the user the command and stop. Never
   move or delete a published tag; a wrong one is the user's to decide.
4. **Wait for the scan**: `gh run list --workflow <file> --event release
--commit <sha> --json databaseId,status,conclusion`, with `ci.yml` in
   cardan-ui and `cardan-ci.yml` in a project. The run shows up after some
   seconds; then `gh run watch <id> --exit-status` in the background.
5. **Report the result** with the links to the release and the run. Passed:
   check that `gh release view <tag> --json assets` lists `sast-<tag>.tgz`.
   Failed: the workflow has marked the release (prerelease, a title with
   "failed" or "mislukt", a caution above the notes). `gh run view <id>
--log-failed` says which step failed:
   - **A finding**: `gh run download <id>` has the report. Name each finding
     with `blocking: true` in its `result.json` by rule, file, line and
     message. No rollback: the scan covers the whole commit, so the previous
     deploy holds the same code. The user decides between a fix and an entry in
     `.semgrep-exceptions.toml`, which ship in a next release. Add the
     outcome to this release's notes, under the caution; its mark stays.
   - **Anything else**, such as an image that did not download:
     `gh run rerun <id>`, the whole run, without `--failed`.
6. **Clear the mark by hand after a rerun that passed**: neither workflow
   does. Take the notes (`gh release view <tag> --json body --jq .body`)
   without the caution blocks at the top, then `gh release edit <tag>
--prerelease=false --title <tag> --notes-file <file>`, with `--latest` when
   it is the newest release.
