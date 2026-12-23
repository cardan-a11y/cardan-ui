---
name: release
description: Release in a Cardan repository. In cardan-ui, a new version: version, changelog, migration notes, the plugin, review and pull request. In a project that releases from develop (cardan-academy-nuxt, cardan-auditor-nuxt), uncommitted work first through its own reviewed PR into develop, then the pull request from develop into main with the merged PRs as its description, and main back into develop after a hotfix.
disable-model-invocation: true
---

Look at the repository first: `git remote get-url origin`. In cardan-ui,
follow "Release Cardan UI". In a project with a `develop` branch, follow
"Release a project". A project without one releases by merging into `main`
and needs no skill.

## Release Cardan UI

Release the changes on the current branch of cardan-ui as a new version.
The branch names what it holds, not a version, so pick the version here:
the next patch after `version` in `package.json` on `main` (2.3.x) is the
norm, a minor one (2.x.0) for a breaking change; ask the user before
making a minor one.

**Same day, same version**: when the newest `ChangelogEntry` on `main` (`git
show origin/main:.playground/pages/changelog.vue`) has today as its `date`,
small fixes that ask nothing of the projects fold into that version instead
of a new one: `package.json` keeps it, the `<li>`s join that entry, its
MIGRATION.md subsection stays as it is, and the Notion issues get that
version's `Release`. A fix that asks something of the projects still gets a
new version, as does a breaking change or one the user wants to tell apart:
a project that already took the version has nothing that sends it back to
MIGRATION.md. So does a fix a project's branch or pull request waits for
("Merge after Cardan UI <version> is on `main`", the `cardan:pr-body`
skill): the version it names has to ship. Ask when in doubt. The steps below
then add to the existing version rather than make one.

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
   - `pnpm run lint`, `pnpm run typecheck` and `pnpm test`.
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
   Then the look, for each project with a `test/browser/look.spec.ts`:
   `pnpm look <project>` (after `pnpm test:projects`, one at a time) writes
   a before/after report of the project's pages, `origin/main` of both
   against the checkouts, and prints its path and per page how much there
   is to look at. It fails nothing. Read the rows it lists (a screenshot
   only for a row you cannot place): a change the branch's commits or
   MIGRATION.md name is intended; one nobody named is a finding, fixed or
   put to the user with the report's path, and the PR description lists
   what was left as intended. A new layout fault is 🔴 Important.
7. **Cross-browser check**: the only time a change runs in Firefox and
   WebKit, after `pnpm test:projects` finished, on this machine only: in a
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
   merge, the next work starts on a new branch named for what it holds,
   cut from `main`.
10. **Notion**: after the merge, the issues on the release PR's `Notion:`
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
   CLAUDE.md describes, then `gh pr create --base main --head develop`.
   The title is `Release <version>` when `package.json` has a `version`
   that the user wants to raise (set it on `develop` first, through its own
   PR), otherwise `Release <today>`. The description is a list with one
   bullet per merged PR, as `#<number> <title>`, in the order they were
   merged, then a line that says what to check on production, a `Notion:`
   line with the issues on those PRs' `Notion:` lines, and the attribution
   line the session was given. Merge only when the user says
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
   with `develop`, merge `origin/main` into a branch
   `chore/main-into-develop` cut from `origin/develop`, resolve it there,
   run a review round on it and open the pull request from that branch.
   Merge only when the user says so, with a merge commit.
5. **Cardan UI**: the production build takes the latest `main` of
   cardan-ui. When cardan-ui's `MIGRATION.md` gained a section since the
   last release, say in the release PR what it asks of this project, and
   check that `develop` already did it. Notes of older cardan-ui releases
   are removed from the file over time; find them with
   `git log -p MIGRATION.md` in cardan-ui.
6. **Notion**: after the merge, the issues on the `Notion:` lines of the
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
   `git pull --ff-only origin develop`, and go on with step 2; step 3
   then opens only the release PR.
