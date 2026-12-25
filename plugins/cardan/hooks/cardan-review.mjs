#!/usr/bin/env node
/**
 * The review gate of the review skill ("Review Before Commit, Push and PR"),
 * and the link that lets a project worktree find ../cardan-ui.
 *
 *   gate        PreToolUse on Bash: blocks commit, push and PR until a reviewer recorded the current files
 *   start       SubagentStart of a reviewer: notes the state of each candidate repository
 *   mark        SubagentStop of a reviewer: records each repository it names as reviewed
 *   guidelines  SessionStart: prints the guidelines into the session's context
 *   delta       for a re-review: prints what changed in a repository since its last recorded review
 *   link        SessionStart and PreToolUse on Bash: lets a project worktree nested in its checkout find ../cardan-ui
 */

import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  lstatSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const REVIEWER = /^(cardan:)?(cardan|plugin)-reviewer$/;
const PLUGIN_REVIEWER = /^(cardan:)?plugin-reviewer$/;

// `git commit`, `git push` (after git's global options) or `gh pr create` where a command
// starts, not as text inside an argument such as a commit message.
const REVIEW_COMMAND =
  /(?:^|[;&|(]|\bthen\b|\bdo\b)\s*(?:\w+=\S*\s+)*(?:git\s+(?:(?:-C\s+("[^"]*"|'[^']*'|\S+)|-c\s+\S+|--[\w-]+(?:=\S+)?)\s+)*(?:commit|push)(?![\w-])|gh\s+pr\s+create\b)/m;
const SKIP = /\bSKIP_REVIEW=1\b/;

const CD = /(?:^|[;&|(]|\bthen\b|\bdo\b)\s*cd\s+("[^"]*"|'[^']*'|[^\s;&|)]+)/gm;

function shellPath(argument) {
  return argument
    .replace(/^(["'])(.*)\1$/, '$2')
    .replace(/^~(?=\/|$)/, homedir());
}

function directoryAt(command, end, cwd) {
  let dir = cwd;
  for (const [, target] of command.slice(0, end).matchAll(CD)) {
    dir = resolve(dir, shellPath(target));
  }
  return dir;
}

function git(cwd, ...args) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
}

function repositoryName(dir) {
  try {
    const remote = git(dir, 'remote', 'get-url', 'origin');
    return remote.includes('cardan-a11y/')
      ? basename(remote, '.git')
      : undefined;
  } catch {
    return undefined;
  }
}

// The tree `git add -A` would write: changes with any file, not with a commit.
function workingTree(root) {
  const index = resolve(root, git(root, 'rev-parse', '--git-path', 'index'));
  const temporaryIndex = join(tmpdir(), `cardan-review-${process.pid}`);
  if (existsSync(index)) copyFileSync(index, temporaryIndex);
  const env = { ...process.env, GIT_INDEX_FILE: temporaryIndex };

  try {
    execFileSync('git', ['add', '-A'], { cwd: root, env, stdio: 'ignore' });
    return execFileSync('git', ['write-tree'], {
      cwd: root,
      env,
      encoding: 'utf8',
    }).trim();
  } finally {
    rmSync(temporaryIndex, { force: true });
  }
}

function markerPath(root) {
  return resolve(root, git(root, 'rev-parse', '--git-path', 'cardan-review'));
}

function nearestRemote(root) {
  let nearest;
  for (const ref of [
    '@{upstream}',
    'origin/develop',
    'origin/main',
    'origin/HEAD',
  ]) {
    let count;
    try {
      count = Number(git(root, 'rev-list', '--count', `${ref}..HEAD`));
    } catch {
      continue;
    }
    if (nearest === undefined || count < nearest.count)
      nearest = { ref, count };
  }
  return nearest?.ref;
}

function isInstructions(file) {
  return /(^|\/)(CLAUDE|REVIEW)\.md$/.test(file);
}

function isDocumentation(file) {
  return (
    /\.md$/i.test(file) &&
    !/^(plugins|\.claude)\//.test(file) &&
    !isInstructions(file)
  );
}

function markdownOnly(root) {
  try {
    const files = new Set();
    const add = (output) =>
      output
        .split('\n')
        .filter(Boolean)
        .forEach((file) => files.add(file));
    add(git(root, 'diff', '--name-only', '--no-renames', 'HEAD'));
    add(git(root, 'ls-files', '--others', '--exclude-standard'));
    const remote = nearestRemote(root);
    if (remote)
      add(git(root, 'diff', '--name-only', '--no-renames', `${remote}...HEAD`));
    return files.size > 0 && [...files].every(isDocumentation);
  } catch {
    return false;
  }
}

function versionOnly(before, after) {
  const rest = (text) =>
    JSON.stringify({ ...JSON.parse(text), version: undefined });
  return rest(before) === rest(after);
}

function entriesOnly(before, after) {
  const rest = (text) =>
    text.replace(/<ChangelogEntry\b[\s\S]*?<\/ChangelogEntry>\s*/g, '');
  return rest(before) === rest(after);
}

const RELEASE_FILES = {
  'package.json': versionOnly,
  '.playground/pages/changelog.vue': entriesOnly,
};

function releaseOnly(root, reviewed, tree) {
  try {
    const files = git(
      root,
      'diff',
      '--name-only',
      '--no-renames',
      reviewed,
      tree,
    )
      .split('\n')
      .filter(Boolean);
    return (
      files.length > 0 &&
      files.every(
        (file) =>
          isDocumentation(file) ||
          RELEASE_FILES[file]?.(
            git(root, 'show', `${reviewed}:${file}`),
            git(root, 'show', `${tree}:${file}`),
          ),
      )
    );
  } catch {
    return false;
  }
}

function sameTree(root, ref, tree) {
  try {
    return git(root, 'rev-parse', `${ref}^{tree}`) === tree;
  } catch {
    return false;
  }
}

// The tree a command sends or records; undefined for a push of anything but the checked-out commit
function outgoingTree(root, matched, argsAfter, tree) {
  if (!/\bpush$/.test(matched)) return tree;
  try {
    const head = git(root, 'rev-parse', 'HEAD');
    const sources = pushSources(argsAfter);
    return sources?.every((source) => git(root, 'rev-parse', source) === head)
      ? git(root, 'rev-parse', 'HEAD^{tree}')
      : undefined;
  } catch {
    return undefined;
  }
}

function isSetup(file) {
  return (
    /^(plugins|\.claude-plugin|\.claude)\//.test(file) || isInstructions(file)
  );
}

function setupOnly(root) {
  try {
    const files = [
      ...git(root, 'diff', '--name-only', '--no-renames', 'HEAD').split('\n'),
      ...git(root, 'ls-files', '--others', '--exclude-standard').split('\n'),
    ].filter(Boolean);
    return (
      files.length > 0 &&
      files.every((file) => isSetup(file) || isDocumentation(file))
    );
  } catch {
    return false;
  }
}

function pushedBranch(root) {
  try {
    const branch = git(root, 'symbolic-ref', '--short', 'HEAD');
    const pushed =
      git(root, 'rev-parse', 'HEAD') ===
        git(root, 'rev-parse', `origin/${branch}`) &&
      workingTree(root) === git(root, 'rev-parse', 'HEAD^{tree}');
    return pushed ? branch : undefined;
  } catch {
    return undefined;
  }
}

// Removed because, if kept, the `&` of `2>&1` would end the command and `2>` read as
// a refspec. Other forms (a here-document, `<(…)`) block or git refuses them.
function withoutRedirections(text) {
  return text.replace(
    /(?:(?<=\s)(?:\d+|&))?(?:>[>|&]?|<)\s*[^\s;&|)<>]+/g,
    ' ',
  );
}

const PUSH_OPTIONS = /^(-u|--set-upstream|-q|--quiet|-v|--verbose)$/;

function pushSources(args) {
  const words = args.trim().split(/\s+/).filter(Boolean);
  if (words.some((word) => /["'`$]/.test(word))) return undefined;
  if (words.some((word) => word.startsWith('-') && !PUSH_OPTIONS.test(word)))
    return undefined;

  const [remote, ...refspecs] = words.filter((word) => !word.startsWith('-'));
  if (remote !== undefined && remote !== 'origin') return undefined;
  if (refspecs.length === 0) return ['HEAD'];

  const sources = refspecs.map((refspec) => refspec.split(':')[0]);
  return sources.every(Boolean) ? sources : undefined;
}

function onIntegrationBranch(root, source) {
  return ['origin/main', 'origin/develop'].some((ref) => {
    try {
      git(root, 'merge-base', '--is-ancestor', source, ref);
      return true;
    } catch {
      return false;
    }
  });
}

function nothingNew(root, matched, argsAfter) {
  if (/\bgh\s+pr\s+create\b/.test(matched))
    return pushedBranch(root) !== undefined;
  if (!/\bpush$/.test(matched)) return false;

  const sources = pushSources(argsAfter);
  return (
    sources !== undefined &&
    sources.every((source) => onIntegrationBranch(root, source))
  );
}

function read(file) {
  return existsSync(file) ? readFileSync(file) : undefined;
}

function readInput() {
  try {
    return JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    return {};
  }
}

function block(message) {
  process.stderr.write(message + '\n');
  process.exit(2);
}

function gate() {
  const input = readInput();
  const command = input.tool_input?.command ?? '';
  const match = REVIEW_COMMAND.exec(command);
  if (!match || SKIP.test(command)) return;

  const cwd = directoryAt(
    command,
    match.index,
    input.cwd ?? process.env.CLAUDE_PROJECT_DIR ?? process.cwd(),
  );
  let root;
  try {
    root = git(
      resolve(cwd, shellPath(match[1] ?? '.')),
      'rev-parse',
      '--show-toplevel',
    );
  } catch {
    return;
  }
  if (!existsSync(join(root, 'REVIEW.md'))) return;

  // In a chain a later command could run in another state or repository than the one checked.
  const single =
    command.match(new RegExp(REVIEW_COMMAND.source, 'gm')).length === 1;
  const rest = withoutRedirections(
    command.slice(match.index + match[0].length),
  ).split(/[;&|)\n]/)[0];
  if (single && (markdownOnly(root) || nothingNew(root, match[0], rest)))
    return;

  const marker = read(markerPath(root))?.toString().trim();
  const tree = workingTree(root);
  if (marker === tree) return;
  if (single && marker && releaseOnly(root, marker, tree)) return;

  // What is on an integration branch was reviewed on its way there
  const outgoing = single && outgoingTree(root, match[0], rest, tree);
  if (
    outgoing &&
    ['origin/develop', 'origin/main'].some(
      (ref) =>
        sameTree(root, ref, outgoing) || releaseOnly(root, ref, outgoing),
    )
  )
    return;

  block(
    'Blocked: the files as they are now have not been reviewed. Run the ' +
      'cardan:cardan-reviewer agent as the cardan:review skill describes (load it with the Skill ' +
      'tool when it is not in this session yet), or the cardan:plugin-reviewer agent for a change to plugins/, ' +
      '.claude-plugin/, .claude/, CLAUDE.md or REVIEW.md alone; it records the reviewed state when it ' +
      'finishes, and any change after that needs a new review. Only a change to documentation alone ' +
      '(Markdown outside plugins/ and .claude/, other than CLAUDE.md and REVIEW.md), a release on top of reviewed files ' +
      '(only the version in package.json, entries of the changelog page and documentation differ from the last review, origin/develop or origin/main), ' +
      'a PR from a branch with nothing uncommitted or unpushed, and a ' +
      'push that sends only commits already on origin/main or origin/develop need none, each ' +
      'as a command of its own. ' +
      'Only when the user explicitly said to skip the review for this change, put ' +
      'SKIP_REVIEW=1 in front of the command.',
  );
}

function sessionRoot(input) {
  try {
    return git(
      process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd(),
      'rev-parse',
      '--show-toplevel',
    );
  } catch {
    return undefined;
  }
}

// The session's repository and the Cardan ones (with a REVIEW.md) next to it, with their worktrees:
// SubagentStart does not say which the reviewer reviews, so `start` notes each and `mark` records
// the ones it names.
function candidateRoots(input) {
  const session = sessionRoot(input);
  const roots = new Set(session ? [session] : []);
  const parent = dirname(session ?? resolve(input.cwd ?? process.cwd()));

  let entries = [];
  try {
    entries = readdirSync(parent, { withFileTypes: true });
  } catch {
    // Unreadable parent: the session's repository only.
  }
  for (const entry of entries) {
    const dir = join(parent, entry.name);
    if (!entry.isDirectory() || !existsSync(join(dir, 'REVIEW.md'))) continue;
    try {
      roots.add(git(dir, 'rev-parse', '--show-toplevel'));
    } catch {
      // Not a git repository.
    }
  }

  // Their worktrees too, wherever they are: EnterWorktree puts one in `.claude/worktrees/`
  for (const root of [...roots]) {
    for (const dir of worktrees(root)) {
      if (!existsSync(join(dir, 'REVIEW.md'))) continue;
      try {
        roots.add(git(dir, 'rev-parse', '--show-toplevel'));
      } catch {
        // Its link to the repository is broken, e.g. after the repository moved.
      }
    }
  }
  return [...roots];
}

function worktrees(root) {
  try {
    return git(root, 'worktree', 'list', '--porcelain')
      .split('\n')
      .filter((line) => line.startsWith('worktree '))
      .map((line) => line.slice('worktree '.length));
  } catch {
    return [];
  }
}

function start() {
  const input = readInput();
  if (!REVIEWER.test(input.agent_type ?? '')) return;

  for (const root of candidateRoots(input)) {
    try {
      writeFileSync(markerPath(root) + '-start', workingTree(root) + '\n');
    } catch {
      // Unreadable: never recorded as reviewed.
    }
  }
}

// Where the reviewer hands back with a tool call (VS Code extension), `last_assistant_message`
// lacks the report and the transcript may get it after the hook starts: wait up to 10s for it.
function report(input) {
  const given = input.last_assistant_message ?? '';
  if (/^Reviewed repository: /m.test(given)) return given;

  const path = input.agent_transcript_path ?? '';
  if (!path) return given;
  const deadline = Date.now() + 10_000;

  for (;;) {
    let text = '';
    for (const line of read(path)?.toString().split('\n').reverse() ?? []) {
      let entry;
      try {
        entry = JSON.parse(line);
      } catch {
        continue;
      }
      if (entry?.type !== 'assistant') continue;

      const content = entry.message?.content;
      const parts = Array.isArray(content) ? content : [];
      const handback = parts.find(
        (part) => part.type === 'tool_use' && part.name === 'SubagentHandback',
      );
      if (handback) return String(handback.input?.message ?? '');
      text ||= parts
        .filter((part) => part.type === 'text')
        .map((part) => part.text)
        .join('\n');
    }
    if (Date.now() >= deadline) return text;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250);
  }
}

function mark() {
  const input = readInput();
  if (!REVIEWER.test(input.agent_type ?? '')) return;

  const candidates = candidateRoots(input);
  const names = [
    ...report(input).matchAll(/^Reviewed repository: (.+)$/gm),
  ].map((match) => match[1].trim());
  if (!names.length) names.push(undefined);

  // Each repository once, however the reviewer spelled its path
  const roots = new Map();
  for (const named of names) {
    let root;
    try {
      root = named && git(shellPath(named), 'rev-parse', '--show-toplevel');
    } catch {
      root = undefined;
    }
    if (!roots.has(root ?? named)) roots.set(root ?? named, { named, root });
  }
  for (const { named, root } of roots.values())
    record(input, candidates, named, root);
}

// Records one repository the reviewer named, if its files are as they were when the review started
function record(input, candidates, named, root) {
  // Only the named repository's start state is used up: concurrent reviewers of others need theirs.
  const startFile =
    root && candidates.includes(root) ? markerPath(root) + '-start' : undefined;
  const started = startFile && read(startFile)?.toString().trim();
  if (startFile) rmSync(startFile, { force: true });

  if (!started) {
    process.stderr.write(
      `cardan-review: the reviewer named ${named ?? 'no repository'}, which is not the session's ` +
        'repository, a Cardan repository next to it or a worktree of one of them, so the review was ' +
        'not recorded.\n',
    );
    return;
  }

  if (PLUGIN_REVIEWER.test(input.agent_type ?? '') && !setupOnly(root)) {
    process.stderr.write(
      `cardan-review: the uncommitted change in ${root} is empty or touches more than plugins/, .claude-plugin/, ` +
        '.claude/, CLAUDE.md, REVIEW.md and other documentation, which the cardan:plugin-reviewer does not cover, so the review was not ' +
        'recorded; run the cardan:cardan-reviewer.\n',
    );
    return;
  }

  const tree = workingTree(root);
  if (started === tree) {
    writeFileSync(markerPath(root), tree + '\n');
    writeFileSync(markerPath(root) + '-head', head(root) + '\n');
  } else {
    process.stderr.write(
      `cardan-review: files in ${root} changed while the review ran, so it was not recorded; review again.\n`,
    );
  }
}

function guidelines() {
  const root = sessionRoot(readInput());
  if (!root || (!existsSync(join(root, 'REVIEW.md')) && !repositoryName(root)))
    return;

  const skill = readFileSync(
    join(PLUGIN_ROOT, 'skills', 'guidelines', 'SKILL.md'),
    'utf8',
  );
  const text = skill
    .replace(/^---\n[\s\S]*?\n---\n/, '')
    .replaceAll('${CLAUDE_PLUGIN_ROOT}', PLUGIN_ROOT);
  process.stdout.write(text.trim() + '\n');
}

function head(root) {
  try {
    return git(root, 'rev-parse', 'HEAD');
  } catch {
    return '';
  }
}

// What a re-review reads: the fixes since the last recorded review, untracked files included
function delta() {
  const root = git(
    resolve(process.argv[3] ?? '.'),
    'rev-parse',
    '--show-toplevel',
  );
  const reviewed = read(markerPath(root))?.toString().trim();
  const first =
    "review the whole change as a first review, with the first round's diff command from your brief " +
    '(without one: git diff HEAD, plus the untracked files).';

  if (!reviewed)
    return process.stdout.write(
      `No delta: no review is recorded for ${root}; ${first}\n`,
    );
  // Reviewed and then committed: not a review of a clean tree, whose fixes are still a delta
  const reviewedAt = read(markerPath(root) + '-head')
    ?.toString()
    .trim();
  if (
    reviewed === git(root, 'rev-parse', 'HEAD^{tree}') &&
    reviewedAt !== head(root)
  ) {
    return process.stdout.write(
      `No delta: the last reviewed state of ${root} is committed, so what changed since is new work; ${first}\n`,
    );
  }
  const tree = workingTree(root);
  if (reviewed === tree)
    return process.stdout.write(
      `No delta: nothing in ${root} changed since the last review, so there is nothing to re-review and the earlier findings stand.\n`,
    );

  process.stdout.write(
    execFileSync('git', ['diff', reviewed, tree], {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
    }),
  );
}

// A project extends `../cardan-ui`, which from `<project>/.claude/worktrees/<name>` (EnterWorktree,
// an agent's worktree) is `.claude/worktrees/cardan-ui`: link that to the checkout beside the project.
function link() {
  const input = readInput();
  const base = input.cwd ?? process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
  const command = input.tool_input?.command ?? '';
  let top, gitDir, commonDir;
  try {
    const cwd = directoryAt(command, command.length, base);
    top = git(cwd, 'rev-parse', '--show-toplevel');
    gitDir = git(cwd, 'rev-parse', '--absolute-git-dir');
    commonDir = git(
      cwd,
      'rev-parse',
      '--path-format=absolute',
      '--git-common-dir',
    );
  } catch {
    return;
  }
  if (gitDir === commonDir) return;

  const main = dirname(commonDir);
  const layer = join(dirname(main), 'cardan-ui');
  const parent = dirname(top);
  const target = join(parent, 'cardan-ui');
  if (
    main === layer ||
    !parent.startsWith(main + '/') ||
    !existsSync(join(layer, 'nuxt.config.ts'))
  )
    return;
  if (lstatExists(target)) return;
  try {
    git(main, 'check-ignore', '-q', target);
  } catch {
    return; // git does not ignore `.claude/worktrees/` (.gitignore, info/exclude, global excludes)
  }
  symlinkSync(layer, target, 'dir');
}

function lstatExists(path) {
  try {
    lstatSync(path);
    return true;
  } catch {
    return false;
  }
}

const command = process.argv[2];

try {
  if (command === 'gate') gate();
  else if (command === 'start') start();
  else if (command === 'mark') mark();
  else if (command === 'guidelines') guidelines();
  else if (command === 'delta') delta();
  else if (command === 'link') link();
  else {
    console.error(
      'Usage: cardan-review.mjs gate | start | mark | guidelines | link | delta [repository]',
    );
    process.exit(1);
  }
} catch (error) {
  // The gate fails closed (onFailure: block); the others never block a session or subagent.
  process.stderr.write(`cardan-review ${command}: ${error.message}\n`);
  if (command === 'gate') process.exit(1);
}
