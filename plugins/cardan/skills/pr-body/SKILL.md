---
name: pr-body
description: The description of a pull request in a Cardan repository: summary, what was verified, the local review tally and findings, and the attribution line. Use it whenever you open a PR with gh pr create.
---

Before you open a pull request into a project's `main`, a hotfix included,
run "A project's cross-browser check" in
[the release skill](../release/SKILL.md): Firefox and WebKit run only then.

Before you open a pull request into a project's `main` that deploys, raise
`version` in `package.json` in its last commit, as "A project's version" in
the same skill says; a release from `develop` raises it on its release branch.

Before you open any pull request that changes what a page loads, run the full
browser suite once on its last commit, where the repository has one:
`pnpm test:browser` (`--if-changed` in Cardan UI). A commit ran only the specs
of what it changed, so a side effect on another page shows here.

Before you open any pull request, run the SAST scan of Cardan CI once on its
last commit: `cardan-sast --base <the branch it merges into>`, from the
`cardan-ci` plugin (its `sast` skill has the rules; it scans cardan-ui too,
whose own CI runs the same rules). Exit 1 is a finding the Gate blocks on: fix
it in the code, through a review round; an exception only with the user's
approval. Exit 2, or no such command, is no result: open the pull request, and
say under "Verification" that the scan did not run and why. Never call it green.
A release branch from `develop`, with only a version and a changelog of its own,
needs no scan.

Write the pull request description with these parts, in this order, and
nothing else. Be concise: short fragments over full sentences, only what a
reviewer who did not watch the work needs. The docs the PR changes carry
the detail; don't repeat it here.

## Summary

One short bullet per change, the component or area in bold first
(`**MarkdownPreview**: bare video links play inline`). What changed for
users of the code, not how the work went. Name the `MIGRATION.md` section or
version when there is one. In a Cardan UI release, a bullet lists the project
branches that wait for it. A project change that needs a Cardan UI release
without a tag yet gets no pull request until the tag exists.

A pull request that moves a project's Cardan UI pin starts with the bullet
`**Cardan UI**: <old version> → <new version>`, with a link to the GitHub
Release. The `MIGRATION.md` section of each version in between follows as it
is, with relative links made absolute; under each item that asks something,
what this pull request did for it, or that it does not apply. GitHub takes
65,536 characters: when the sections are longer, link each one at its tag and
keep only the items that ask something of this project. The project's other
changes are bullets below it.

The summary's last line,
`Notion: <links>`, names the Notion issues the PR closes or advances, from
this session and from the `Notion:` lines of its commits
(`git log origin/<base>..`), for whoever marks them live; leave it out when
there are none.

## Verification

Only the manual steps a reviewer can repeat, and checks that failed or leave
questions. Omit the section when there are none.

## Local review

A first line: reviewer rounds (`cardan:cardan-reviewer`, or
`cardan:plugin-reviewer` for a change to the Claude Code setup alone), the
tally of all findings across rounds and the browser check (browsers, or why
skipped). Then one bullet per finding, the cross-browser check's ≠ rows
included: severity, file, what it was, and its fate (fixed and how, or open
and why). For commits reviewed in an earlier session, such as on a release
branch, take the findings from the `Review:` part of their messages
(`git log origin/<base>..`, the branch the PR targets); a commit without one is named as such, never
filled in from guesswork.
Write "no findings" when there were none. Example:

```
2 rounds (cardan-reviewer): 1 Important, 1 nit; Chrome ok.

- Important, `app/components/Popover.vue`: Escape left focus on the body; returns it to the trigger now
- nit, `MIGRATION.md`: 2.5.2 section missing; added
```

End with the attribution line the session was given, such as
`🤖 Generated with [Claude Code](https://claude.com/claude-code)`.

Open the PR against the branch the work was cut from (`main`, or
`develop` where a repository releases from it), with a title that is the
commit subject.
