// @vitest-environment node
import { execFileSync, spawnSync } from 'node:child_process';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/**
 * The review gate of the cardan Claude Code plugin
 * (plugins/cardan/hooks/cardan-review.mjs) lets through a push that sends
 * only commits already on origin/main or origin/develop, also with a
 * redirection after it, and blocks one that sends a new commit. A release
 * (the version, changelog entries, documentation) on top of reviewed files, or of
 * origin/develop or origin/main, needs no review of its own. A review the
 * reviewer names for a worktree of the session's repository counts, also one
 * under `.claude/worktrees/`, and every repository one review names. A
 * project worktree under `.claude/worktrees/` that git ignores gets
 * `../cardan-ui` linked to the layer beside the project.
 */
const PLUGIN = resolve('plugins/cardan');
const HOOK = join(PLUGIN, 'hooks/cardan-review.mjs');

// Without the developer's git config (signing, hooks), for git and the hook
const env = {
  ...process.env,
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
};

let dir: string;
let repo: string;

function git(...args: string[]) {
  execFileSync('git', args, { cwd: repo, env, stdio: 'ignore' });
}

/** The hook's exit code for this step and input */
function hook(step: string, input: object) {
  return spawnSync('node', [HOOK, step], {
    input: JSON.stringify(input),
    env: { ...env, CLAUDE_PROJECT_DIR: repo },
  }).status;
}

/** The gate's exit code for this command: 0 lets it through, 2 blocks it */
function gate(command: string) {
  return hook('gate', { tool_input: { command }, cwd: repo });
}

// A fresh clone per case, level with its origin
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'cardan-review-test-'));
  const origin = join(dir, 'origin.git');
  repo = join(dir, 'repo');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', origin], { env });
  execFileSync('git', ['clone', '-q', origin, repo], { env, stdio: 'ignore' });
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  writeFileSync(join(repo, 'REVIEW.md'), '# Review\n');
  writeFileSync(join(repo, 'app.ts'), 'export {};\n');
  git('add', '-A');
  git('commit', '-q', '-m', 'Start');
  git('push', '-q', 'origin', 'main');
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('cardan-review gate', () => {
  it.each([
    'git push origin main',
    'git push origin main 2>&1 | tail -2',
    'git push origin origin/main:develop 2>&1',
    'git push origin main &>/dev/null',
    'git push origin main > push.log 2>&1',
    'git push origin main>/dev/null',
    'git push origin main >| push.log',
    'git push origin main >& push.log',
    'git push origin main < /dev/null',
    'git push origin main 2>&-',
  ])('lets through a push of commits on origin/main: %s', (command) => {
    expect(gate(command)).toBe(0);
  });

  it('lets through a commit in a worktree under .claude/worktrees/ that a reviewer named', () => {
    const worktree = join(repo, '.claude', 'worktrees', 'fix');
    git('worktree', 'add', '-q', '-b', 'fix', worktree);
    writeFileSync(join(worktree, 'app.ts'), 'export const changed = true;\n');
    const command = `cd ${worktree} && git commit -qam Change`;
    expect(gate(command)).toBe(2);

    // The session started in the main checkout, as EnterWorktree leaves it
    const reviewer = { agent_type: 'cardan:cardan-reviewer', cwd: repo };
    hook('start', reviewer);
    hook('mark', {
      ...reviewer,
      last_assistant_message: `0 important\n\nReviewed repository: ${realpathSync(worktree)}`,
    });
    expect(gate(command)).toBe(0);
  });

  it('lets through a commit in each repository that one review named', () => {
    const sibling = join(dir, 'sibling');
    execFileSync('git', ['init', '-q', '-b', 'main', sibling], { env });
    writeFileSync(join(sibling, 'REVIEW.md'), '# Review\n');
    writeFileSync(join(repo, 'app.ts'), 'export const changed = true;\n');
    const inRepo = `cd ${repo} && git commit -qam Change`;
    const inSibling = `cd ${sibling} && git commit -qm Start`;
    expect(gate(inRepo)).toBe(2);
    expect(gate(inSibling)).toBe(2);

    const reviewer = { agent_type: 'cardan:cardan-reviewer', cwd: repo };
    hook('start', reviewer);
    hook('mark', {
      ...reviewer,
      last_assistant_message: [
        '0 important',
        `Reviewed repository: ${realpathSync(repo)}`,
        `Reviewed repository: ${realpathSync(sibling)}`,
      ].join('\n'),
    });
    expect(gate(inRepo)).toBe(0);
    expect(gate(inSibling)).toBe(0);
  });

  it('records a named repository whose files held still when another one changed during the review', () => {
    const sibling = join(dir, 'sibling');
    execFileSync('git', ['init', '-q', '-b', 'main', sibling], { env });
    writeFileSync(join(sibling, 'REVIEW.md'), '# Review\n');
    writeFileSync(join(repo, 'app.ts'), 'export const changed = true;\n');
    const inRepo = `cd ${repo} && git commit -qam Change`;
    const inSibling = `cd ${sibling} && git commit -qm Start`;

    const reviewer = { agent_type: 'cardan:cardan-reviewer', cwd: repo };
    hook('start', reviewer);
    writeFileSync(join(repo, 'app.ts'), 'export const changedAgain = true;\n');
    const marked = spawnSync('node', [HOOK, 'mark'], {
      input: JSON.stringify({
        ...reviewer,
        last_assistant_message: [
          '0 important',
          `Reviewed repository: ${realpathSync(repo)}`,
          `Reviewed repository: ${realpathSync(sibling)}/`,
          `Reviewed repository: ${realpathSync(sibling)}`,
        ].join('\n'),
      }),
      env: { ...env, CLAUDE_PROJECT_DIR: repo },
      encoding: 'utf8',
    });
    expect(gate(inRepo)).toBe(2);
    expect(gate(inSibling)).toBe(0);
    // One warning, for the repository that changed; none for the sibling's second spelling
    expect(marked.stderr.trim().split('\n')).toEqual([
      expect.stringContaining('changed while the review ran'),
    ]);
  });

  describe('a release on top of reviewed files', () => {
    const CHANGELOG = '.playground/pages/changelog.vue';
    const RELEASE = 'git commit -qam "Release 1.0.1"';
    const page = (entries: string, lead = 'Release notes.') =>
      `<template>\n  <p>${lead}</p>\n${entries}</template>\n`;
    const entry = (version: string) =>
      `  <ChangelogEntry v="${version}">\n    <li>Fix</li>\n  </ChangelogEntry>\n`;
    const manifest = (version: string, scripts = {}) =>
      JSON.stringify({ name: 'ui', version, scripts });

    /** A reviewed fix, committed, with the files of release 1.0.0 */
    beforeEach(() => {
      mkdirSync(join(repo, '.playground/pages'), { recursive: true });
      writeFileSync(join(repo, 'package.json'), manifest('1.0.0'));
      writeFileSync(join(repo, CHANGELOG), page(entry('1.0.0')));
      writeFileSync(join(repo, 'MIGRATION.md'), '# Upgrading\n');
      writeFileSync(join(repo, 'app.ts'), 'export const fixed = true;\n');
      const reviewer = { agent_type: 'cardan:cardan-reviewer', cwd: repo };
      hook('start', reviewer);
      hook('mark', {
        ...reviewer,
        last_assistant_message: `0 important\nReviewed repository: ${realpathSync(repo)}`,
      });
      git('add', '-A');
      git('commit', '-qm', 'Fix');
    });

    function release() {
      writeFileSync(join(repo, 'package.json'), manifest('1.0.1'));
      writeFileSync(
        join(repo, CHANGELOG),
        page(entry('1.0.1') + entry('1.0.0')),
      );
      writeFileSync(
        join(repo, 'MIGRATION.md'),
        '# Upgrading\n\n1.0.1 needs nothing from projects.\n',
      );
    }

    it('lets its commit and its push through without a review', () => {
      release();
      expect(gate(RELEASE)).toBe(0);
      git('commit', '-qam', 'Release 1.0.1');
      expect(gate('git push origin main')).toBe(0);
    });

    it.each([
      [
        'a file of the code',
        () =>
          writeFileSync(join(repo, 'app.ts'), 'export const more = true;\n'),
      ],
      [
        'package.json beyond its version',
        () =>
          writeFileSync(
            join(repo, 'package.json'),
            manifest('1.0.1', { test: 'x' }),
          ),
      ],
      [
        'the changelog page outside its entries',
        () =>
          writeFileSync(
            join(repo, CHANGELOG),
            page(entry('1.0.1') + entry('1.0.0'), 'Other.'),
          ),
      ],
      [
        'an instruction file',
        () => writeFileSync(join(repo, 'CLAUDE.md'), '# Rules\n'),
      ],
    ])('blocks it when it also changes %s', (_, change) => {
      release();
      change();
      expect(gate(RELEASE)).toBe(2);
    });

    it('blocks it in a chain with another commit', () => {
      release();
      expect(gate(`${RELEASE} && git commit -qam More`)).toBe(2);
    });

    it('blocks it where no review is recorded', () => {
      rmSync(join(repo, '.git/cardan-review'));
      release();
      expect(gate(RELEASE)).toBe(2);
    });

    it('lets through the push of a release branch with the files of origin/develop', () => {
      rmSync(join(repo, '.git/cardan-review'));
      git('push', '-q', 'origin', 'HEAD:develop');
      git('switch', '-qc', 'chore/release-1.0.0');
      git('commit', '-q', '--allow-empty', '-m', 'Merge main');
      expect(gate('git push -u origin chore/release-1.0.0')).toBe(0);
    });

    it.each([
      'git push -u origin feat/x',
      'git push origin feat/x:main',
      'git push origin main feat/x',
      'git push --all origin',
    ])(
      'blocks a push of another branch from a clean integration branch: %s',
      (command) => {
        rmSync(join(repo, '.git/cardan-review'));
        git('push', '-q', 'origin', 'main');
        git('switch', '-qc', 'feat/x');
        writeFileSync(join(repo, 'app.ts'), 'export const more = true;\n');
        git('commit', '-qam', 'More');
        git('switch', '-q', 'main');
        expect(gate(command)).toBe(2);
      },
    );

    it('blocks a push of a commit whose change is only undone in the working tree', () => {
      rmSync(join(repo, '.git/cardan-review'));
      git('push', '-q', 'origin', 'main');
      git('switch', '-qc', 'feat/x');
      writeFileSync(join(repo, 'app.ts'), 'export const more = true;\n');
      git('commit', '-qam', 'More');
      writeFileSync(join(repo, 'app.ts'), 'export const fixed = true;\n');
      expect(gate('git push -u origin feat/x')).toBe(2);
    });

    it.each(['main', 'develop'])(
      'lets it through on top of origin/%s where no review is recorded',
      (branch) => {
        rmSync(join(repo, '.git/cardan-review'));
        git('push', '-q', 'origin', `HEAD:${branch}`);
        git('switch', '-qc', 'chore/release-1.0.1');
        release();
        expect(gate(RELEASE)).toBe(0);
        git('commit', '-qam', 'Release 1.0.1');
        expect(gate('git push -u origin chore/release-1.0.1')).toBe(0);

        writeFileSync(join(repo, 'app.ts'), 'export const more = true;\n');
        expect(gate(RELEASE)).toBe(2);
      },
    );
  });

  it.each([
    'git push origin main',
    'git push origin main 2>&1 | tail -2',
    'git push origin main>/dev/null',
  ])('blocks a push of a commit that is not on origin/main: %s', (command) => {
    writeFileSync(join(repo, 'app.ts'), 'export const changed = true;\n');
    git('commit', '-q', '-am', 'Change');
    expect(gate(command)).toBe(2);
  });
});

describe('cardan-review delta', () => {
  /** What a re-review's diff command prints for the repository */
  function delta() {
    return spawnSync('node', [HOOK, 'delta', repo], { env, encoding: 'utf8' })
      .stdout;
  }

  /** A reviewer's round on the files as they are */
  function review() {
    const reviewer = { agent_type: 'cardan:cardan-reviewer', cwd: repo };
    hook('start', reviewer);
    hook('mark', {
      ...reviewer,
      last_assistant_message: `1 important\nReviewed repository: ${realpathSync(repo)}`,
    });
  }

  it('prints only what changed since the recorded review, a new file included', () => {
    writeFileSync(join(repo, 'app.ts'), 'export const changed = true;\n');
    review();
    writeFileSync(join(repo, 'fix.ts'), 'export const fixed = true;\n');

    expect(delta()).toContain('fix.ts');
    expect(delta()).not.toContain('app.ts');
  });

  it('sends the reviewer to a first review when no review is recorded', () => {
    writeFileSync(join(repo, 'app.ts'), 'export const changed = true;\n');
    expect(delta()).toMatch(/^No delta: no review is recorded/);
  });

  it('sends the reviewer to a first review of work added after a reviewed commit', () => {
    writeFileSync(join(repo, 'app.ts'), 'export const changed = true;\n');
    review();
    git('commit', '-qam', 'Change');
    writeFileSync(join(repo, 'next.ts'), 'export const next = true;\n');

    expect(delta()).toMatch(
      /^No delta: the last reviewed state of .+ is committed/,
    );
  });

  it('prints the fixes after a review of a branch with nothing uncommitted', () => {
    review();
    writeFileSync(join(repo, 'fix.ts'), 'export const fixed = true;\n');
    expect(delta()).toContain('fix.ts');
  });

  it('says so when nothing changed since the review', () => {
    writeFileSync(join(repo, 'app.ts'), 'export const changed = true;\n');
    review();
    expect(delta()).toMatch(/^No delta: nothing in .+ changed/);
  });
});

describe('cardan-review guidelines', () => {
  /** What the hook prints into a session that starts in the repository */
  function guidelines() {
    return spawnSync('node', [HOOK, 'guidelines'], {
      input: JSON.stringify({ cwd: repo }),
      env: { ...env, CLAUDE_PROJECT_DIR: repo },
      encoding: 'utf8',
    }).stdout;
  }

  // Claude Code 2.1 cuts a hook's output of 10,000 characters or more to its first 2 KB; the
  // limit is lower because every session reads the guidelines (plugins/CLAUDE.md).
  it('prints guidelines short enough for every session', () => {
    const text = guidelines();
    expect(text).toMatch(/^# Cardan frontend guidelines/);
    expect(text.length).toBeLessThan(6500);
  });

  it('names only skills and agents the plugin has', () => {
    const names = [...guidelines().matchAll(/`cardan:([a-z-]+)`/g)].map(
      ([, name]) => name!,
    );
    expect(names).toContain('review');
    for (const name of new Set(names)) {
      const paths = [
        join(PLUGIN, 'skills', name, 'SKILL.md'),
        join(PLUGIN, 'agents', `${name}.md`),
      ];
      expect(
        paths.some((path) => existsSync(path)),
        name,
      ).toBe(true);
    }
  });
});

describe('cardan-review link', () => {
  let layer: string;

  /** The checkout of the layer beside the project, as `../cardan-ui` finds it */
  beforeEach(() => {
    layer = join(dir, 'cardan-ui');
    mkdirSync(layer);
    writeFileSync(join(layer, 'nuxt.config.ts'), 'export default {};\n');
    writeFileSync(join(repo, '.gitignore'), '.claude/worktrees/\n');
    git('add', '-A');
    git('commit', '-q', '-m', 'Ignore worktrees');
  });

  function worktreeOf(checkout: string, name = 'fix') {
    const worktree = join(checkout, '.claude', 'worktrees', name);
    execFileSync('git', ['worktree', 'add', '-q', '-b', name, worktree], {
      cwd: checkout,
      env,
      stdio: 'ignore',
    });
    return worktree;
  }

  function link(input: object) {
    return spawnSync('node', [HOOK, 'link'], {
      input: JSON.stringify(input),
      env,
    }).status;
  }

  const linked = (worktree: string) => join(worktree, '..', 'cardan-ui');

  it('links ../cardan-ui of a project worktree at session start to the layer beside the project', () => {
    const worktree = worktreeOf(repo);
    expect(link({ cwd: worktree })).toBe(0);
    expect(realpathSync(linked(worktree))).toBe(realpathSync(layer));
  });

  it('links it for a Bash command that changes into the worktree', () => {
    const worktree = worktreeOf(repo);
    expect(
      link({
        cwd: repo,
        tool_input: { command: `cd ${worktree} && pnpm test` },
      }),
    ).toBe(0);
    expect(realpathSync(linked(worktree))).toBe(realpathSync(layer));
  });

  it('links nothing in a main checkout', () => {
    expect(link({ cwd: repo })).toBe(0);
    expect(lstatSync(layer).isSymbolicLink()).toBe(false);
    expect(existsSync(join(repo, '.claude'))).toBe(false);
  });

  it('links nothing in a worktree of the layer itself', () => {
    writeFileSync(join(layer, '.gitignore'), '.claude/worktrees/\n');
    execFileSync('git', ['init', '-q', '-b', 'main', layer], { env });
    execFileSync('git', ['add', '-A'], { cwd: layer, env });
    execFileSync(
      'git',
      [
        '-c',
        'user.email=t@example.com',
        '-c',
        'user.name=T',
        'commit',
        '-q',
        '-m',
        'Start',
      ],
      { cwd: layer, env },
    );
    const worktree = worktreeOf(layer);
    expect(link({ cwd: worktree })).toBe(0);
    expect(existsSync(linked(worktree))).toBe(false);
  });

  it('links nothing where git does not ignore the worktrees, so it is never committed', () => {
    git('rm', '-q', '.gitignore');
    git('commit', '-q', '-m', 'Unignore');
    const worktree = worktreeOf(repo);
    expect(link({ cwd: worktree })).toBe(0);
    expect(existsSync(linked(worktree))).toBe(false);
  });

  it('leaves what is already at ../cardan-ui', () => {
    const worktree = worktreeOf(repo);
    mkdirSync(linked(worktree));
    expect(link({ cwd: worktree })).toBe(0);
    expect(lstatSync(linked(worktree)).isSymbolicLink()).toBe(false);
  });
});
