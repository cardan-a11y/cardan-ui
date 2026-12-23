/**
 * `pnpm test:projects`: the suites of the projects that extend the layer,
 * each against this checkout, before a release. Per project it tests the
 * checkout on the branch it is on, and each worktree beside it whose branch
 * is not yet in the project's `develop` (or `main`), after a `git fetch` of
 * its origin (a failed fetch is reported, not fatal). One at a time, it runs
 * `test:layer` and, once that passes, `test:browser` (Playwright, on the
 * project's own port), prints each result per suite with its branch and how
 * far that branch is behind its upstream, names the unmerged local branches
 * it did not test, and exits non-zero when a suite failed, or a project is
 * not checked out or has no `test:layer`. It leaves the browser suites out by
 * itself when nothing a project loads differs from `origin/main` here: only
 * the playground, Markdown, the Claude Code and CI setup, or the version.
 * It also fails on a project whose `layer-selectors.json` has more entries
 * than its `layerSelectors` in test/projects.json, the ceiling.
 *
 *   node test/projects.mjs [--skip-browser | --browser] [--branch <name>] [--skip <project>]… [folder, default ..]
 *
 * --skip-browser     runs only the `test:layer` suites, for a quick run
 * --browser          runs the browser suites whatever changed
 * --branch <name>    tests that branch in each project that has it: in the
 *                    worktree that holds it, wherever that is (also under
 *                    .claude/worktrees/), or checked out in the checkout and switched
 *                    back afterwards; a checkout with uncommitted changes is left
 * --skip <project>   leaves out a project of test/projects.json on purpose
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { countLayerSelectors } from './tokens.ts';

const LISTED = JSON.parse(
  readFileSync(new URL('./projects.json', import.meta.url), 'utf8'),
);
const PROJECTS = LISTED.map(({ folder }) => folder);
const CEILINGS = new Map(
  LISTED.map(({ folder, layerSelectors = 0 }) => [folder, layerSelectors]),
);

const SKIP_BROWSER = '--skip-browser';
const BROWSER = '--browser';
const BRANCH = '--branch';
const SKIP = '--skip';

const args = process.argv.slice(2);

/** The values of every `option <value>`, taken out of `args` */
function valuesOf(option, what) {
  const values = [];
  for (let at; (at = args.indexOf(option)) !== -1;) {
    const value = args[at + 1];
    if (!value || value.startsWith('--')) {
      console.error(`${option} needs ${what}`);
      process.exit(2);
    }
    values.push(value);
    args.splice(at, 2);
  }
  return values;
}

const branches = valuesOf(BRANCH, 'a branch name');
if (branches.length > 1) {
  console.error(`${BRANCH} takes one branch name`);
  process.exit(2);
}
const [wanted] = branches;
const skipped = valuesOf(SKIP, 'a project folder');
const strange = skipped.filter((project) => !PROJECTS.includes(project));
if (strange.length) {
  console.error(
    `${SKIP} ${strange.join(', ')}: not in test/projects.json (${PROJECTS.join(', ')})`,
  );
  process.exit(2);
}
const unknown = args.filter(
  (arg) => arg.startsWith('--') && arg !== SKIP_BROWSER && arg !== BROWSER,
);
if (unknown.length) {
  console.error(
    `Unknown option ${unknown.join(', ')}; the options are ${SKIP_BROWSER}, ${BROWSER}, ${BRANCH} <name> and ${SKIP} <project>`,
  );
  process.exit(2);
}
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const folder = resolve(
  args.find((arg) => !arg.startsWith('--')) ?? join(root, '..'),
);

function scriptsOf(dir) {
  try {
    const { scripts } = JSON.parse(
      readFileSync(join(dir, 'package.json'), 'utf8'),
    );
    return scripts ?? {};
  } catch {
    return {};
  }
}

function git(dir, ...gitArgs) {
  const { status, stdout } = spawnSync('git', ['-C', dir, ...gitArgs], {
    encoding: 'utf8',
  });
  return status === 0 ? stdout.trim() : undefined;
}

const NOT_LOADED =
  /^(plugins|\.claude|\.claude-plugin|\.github|\.playground)\/|\.md$/;

function onlyUnloadedFilesDiffer() {
  const changed = git(
    root,
    'diff',
    '--name-only',
    '--no-renames',
    'origin/main',
  );
  const added = git(root, 'ls-files', '--others', '--exclude-standard');
  if (changed === undefined || added === undefined) return false;

  const files = `${changed}\n${added}`.split('\n').filter(Boolean);
  return (
    files.length > 0 &&
    files.every((file) =>
      file === 'package.json' ? versionOnly() : NOT_LOADED.test(file),
    )
  );
}

function versionOnly() {
  const rest = (text) =>
    JSON.stringify({ ...JSON.parse(text), version: undefined });
  try {
    return (
      rest(git(root, 'show', 'origin/main:package.json')) ===
      rest(readFileSync(join(root, 'package.json'), 'utf8'))
    );
  } catch {
    return false;
  }
}

const UNCHANGED = 'skipped (layer unchanged)';
let skipBrowser;
if (args.includes(SKIP_BROWSER)) skipBrowser = `skipped (${SKIP_BROWSER})`;
else if (!args.includes(BROWSER) && onlyUnloadedFilesDiffer())
  skipBrowser = UNCHANGED;

const baseOf = (dir) =>
  ['origin/develop', 'origin/main'].find((ref) =>
    git(dir, 'rev-parse', '--verify', '--quiet', ref),
  );

/** Also true after a squash merge: merging `ref` into `base` would change nothing */
function isIn(dir, ref, base) {
  if (git(dir, 'merge-base', '--is-ancestor', ref, base) !== undefined) {
    return true;
  }
  const merged = git(dir, 'merge-tree', '--write-tree', base, ref);
  return merged?.split('\n')[0] === git(dir, 'rev-parse', `${base}^{tree}`);
}

function worktreesOf(dir) {
  const list = git(dir, 'worktree', 'list', '--porcelain') ?? '';
  return list.split('\n\n').map((entry) => ({
    dir: entry.match(/^worktree (.+)$/m)?.[1],
    branch: entry.match(/^branch refs\/heads\/(.+)$/m)?.[1],
  }));
}

/** Local branches not yet merged, newest first */
function unmergedBranches(dir, base) {
  const refs = git(
    dir,
    'for-each-ref',
    '--sort=-committerdate',
    '--format=%(refname:short)',
    'refs/heads',
  );
  return (refs ? refs.split('\n') : []).filter(
    (branch) => !isIn(dir, branch, base),
  );
}

const hasBranch = (dir, branch) =>
  git(dir, 'rev-parse', '--verify', '--quiet', `refs/heads/${branch}`) !==
    undefined ||
  git(
    dir,
    'rev-parse',
    '--verify',
    '--quiet',
    `refs/remotes/origin/${branch}`,
  ) !== undefined;

function fetchOrigin(dir) {
  console.log(`\n⇣ ${dir}: git fetch origin\n`);
  const { status, stderr } = spawnSync('git', ['-C', dir, 'fetch', 'origin'], {
    encoding: 'utf8',
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
  if (status === 0) return true;
  console.log(`⚠ ${dir}: git fetch failed, testing what was last fetched`);
  console.log(stderr.trim());
  return false;
}

function upstreamOf(dir, fetched) {
  const upstream = git(dir, 'rev-parse', '--abbrev-ref', 'HEAD@{upstream}');
  if (!upstream) return 'no upstream';
  const behind = git(dir, 'rev-list', '--count', 'HEAD..HEAD@{upstream}');
  return `${behind} behind ${upstream}${fetched ? '' : ' (fetch failed)'}`;
}

const hasTrackedChanges = (dir) =>
  Boolean(git(dir, 'status', '--porcelain', '--untracked-files=no'));

/** Keeps node alive on Ctrl+C, so `run()` sees the suite stop and switches back */
process.on('SIGINT', () => {});

/** The checkout to switch back, also after Ctrl+C stops a suite */
let switched;
function switchBack() {
  if (!switched) return;
  const { dir, from, install } = switched;
  switched = undefined;
  console.log(`\n↩ ${dir}: back to ${from}\n`);
  git(dir, 'switch', from);
  if (install)
    spawnSync('pnpm', ['install', '--frozen-lockfile'], {
      cwd: dir,
      stdio: 'inherit',
    });
}

/** Checks out `branch` in the checkout and tests it, then switches back */
function testSwitched(project, dir, from, branch, fetched) {
  if (hasTrackedChanges(dir)) {
    return {
      name: `${project} (${branch})`,
      layer: `not tested: uncommitted changes on ${from}`,
      browser: '-',
      upstream: '-',
    };
  }
  console.log(`\n↪ ${dir}: ${from} → ${branch}\n`);
  if (git(dir, 'switch', branch) === undefined) {
    return {
      name: `${project} (${branch})`,
      layer: 'switch failed',
      browser: '-',
      upstream: '-',
    };
  }
  const install =
    git(dir, 'diff', '--quiet', from, branch, '--', 'pnpm-lock.yaml') ===
    undefined;
  switched = { dir, from, install };
  if (install)
    spawnSync('pnpm', ['install', '--frozen-lockfile'], {
      cwd: dir,
      stdio: 'inherit',
    });
  try {
    return test(project, branch, dir, fetched);
  } finally {
    switchBack();
  }
}

function run(name, dir, script) {
  console.log(`\n▶ ${name}: pnpm run ${script}\n`);
  const { status, signal } = spawnSync('pnpm', ['run', script], {
    cwd: dir,
    stdio: 'inherit',
  });
  if (signal === 'SIGINT') {
    switchBack();
    process.exit(130);
  }
  return status === 0 ? 'passed' : 'failed';
}

/** The project's `layer-selectors.json` against its ceiling */
const ceilings = [];

function test(project, branch, dir, fetched) {
  const name = `${project} (${branch})`;
  ceilings.push({
    project,
    name,
    entries: countLayerSelectors(dir),
    ceiling: CEILINGS.get(project),
  });

  const scripts = scriptsOf(dir);
  const has = (script) => typeof scripts[script] === 'string';

  const layer = has('test:layer') ? run(name, dir, 'test:layer') : 'no suite';

  let browser;
  if (!has('test:browser')) browser = 'no suite';
  else if (skipBrowser) browser = skipBrowser;
  else if (layer === 'failed') browser = 'skipped (test:layer failed)';
  else browser = run(name, dir, 'test:browser');

  return { name, layer, browser, upstream: upstreamOf(dir, fetched) };
}

const untested = [];
const results = PROJECTS.flatMap((project) => {
  const dir = join(folder, project);
  if (skipped.includes(project)) {
    const skip = `skipped (${SKIP})`;
    return [{ name: project, layer: skip, browser: skip, upstream: '-' }];
  }
  if (!existsSync(dir)) {
    return [
      {
        name: project,
        layer: 'not checked out',
        browser: 'not checked out',
        upstream: '-',
      },
    ];
  }
  const fetched = fetchOrigin(dir);
  const base = baseOf(dir);
  const [checkout, ...others] = worktreesOf(dir);

  const switchTo =
    wanted &&
    checkout.branch &&
    checkout.branch !== wanted &&
    hasBranch(dir, wanted) &&
    !others.some(({ branch }) => branch === wanted)
      ? wanted
      : undefined;

  const waiting = others.filter(
    (worktree) =>
      worktree.branch &&
      (worktree.branch === wanted ||
        (dirname(resolve(worktree.dir)) === folder &&
          base &&
          !isIn(worktree.dir, 'HEAD', base))),
  );
  const tested = [switchTo ?? checkout.branch, ...waiting.map((w) => w.branch)];
  const left = base
    ? unmergedBranches(dir, base).filter((branch) => !tested.includes(branch))
    : [];
  if (left.length) untested.push(`${project}: ${left.join(', ')}`);

  return [
    switchTo
      ? testSwitched(project, dir, checkout.branch, switchTo, fetched)
      : test(project, checkout.branch ?? 'detached', dir, fetched),
    ...waiting.map((worktree) =>
      test(project, `${worktree.branch}, worktree`, worktree.dir, fetched),
    ),
  ];
});

const width = Math.max(...results.map(({ name }) => name.length));
console.log('');
for (const { name, layer, browser, upstream } of results) {
  console.log(
    `${name.padEnd(width)}  test:layer: ${layer.padEnd(15)}  test:browser: ${browser.padEnd(15)}  ${upstream}`,
  );
}

if (skipBrowser === UNCHANGED) {
  console.log(
    `\nBrowser suites left out: nothing a project loads differs from origin/main (${BROWSER} runs them).`,
  );
}

const missing = results.filter(
  (r) => r.layer === 'not checked out' || r.layer === 'no suite',
);
if (missing.length) {
  console.log(
    '\nNot tested, so the run fails (leave one out with --skip <project>):',
  );
  for (const { name, layer } of missing) console.log(`  ${name}: ${layer}`);
}

const over = ceilings.filter(({ entries, ceiling }) => entries > ceiling);
if (over.length) {
  console.log(
    '\nMore entries in layer-selectors.json than the ceiling in test/projects.json, so the run fails:',
  );
  for (const { name, entries, ceiling } of over)
    console.log(`  ${name}: ${entries}, the ceiling is ${ceiling}`);
}

/** By the branch with the most entries, of those that have a baseline */
const under = PROJECTS.flatMap((project) => {
  const counts = ceilings.filter(
    (counted) => counted.project === project && counted.entries !== undefined,
  );
  const most = Math.max(...counts.map(({ entries }) => entries));
  return counts.length && most < CEILINGS.get(project)
    ? [`${project}: ${most}, the ceiling is ${CEILINGS.get(project)}`]
    : [];
});
if (under.length) {
  console.log(
    '\nFewer entries in layer-selectors.json than the ceiling in test/projects.json, which a release lowers:',
  );
  for (const line of under) console.log(`  ${line}`);
}

if (untested.length) {
  console.log(
    '\nUnmerged local branches not tested (check one out to test it):',
  );
  for (const line of untested) console.log(`  ${line}`);
}

const failed = results.some(
  (r) =>
    r.layer === 'failed' ||
    r.browser === 'failed' ||
    r.layer.startsWith('not tested') ||
    r.layer === 'switch failed' ||
    missing.includes(r),
);
process.exit(failed || over.length ? 1 : 0);
