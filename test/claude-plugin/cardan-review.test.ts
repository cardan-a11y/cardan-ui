// @vitest-environment node
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/**
 * The review gate of the cardan Claude Code plugin
 * (plugins/cardan/hooks/cardan-review.mjs) lets through a push that sends
 * only commits already on origin/main or origin/develop, also with a
 * redirection after it, and blocks one that sends a new commit. A review the
 * reviewer names for a worktree of the session's repository counts, also one
 * under `.claude/worktrees/`, and every repository one review names.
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
    expect(marked.stderr.trim().split('\n')).toEqual([expect.stringContaining('changed while the review ran')]);
  });

  it.each(['git push origin main', 'git push origin main 2>&1 | tail -2', 'git push origin main>/dev/null'])(
    'blocks a push of a commit that is not on origin/main: %s',
    (command) => {
      writeFileSync(join(repo, 'app.ts'), 'export const changed = true;\n');
      git('commit', '-q', '-am', 'Change');
      expect(gate(command)).toBe(2);
    },
  );
});

describe('cardan-review delta', () => {
  /** What a re-review's diff command prints for the repository */
  function delta() {
    return spawnSync('node', [HOOK, 'delta', repo], { env, encoding: 'utf8' }).stdout;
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

    expect(delta()).toMatch(/^No delta: the last reviewed state of .+ is committed/);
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

  // Claude Code 2.1: a session gets a hook's output of 10,000 characters or more as a file and
  // its first 2 KB. Goes when the hook's output reaches a session whole at any length.
  it('prints guidelines short enough to reach a session whole', () => {
    const text = guidelines();
    expect(text).toMatch(/^# Cardan frontend guidelines/);
    expect(text.length).toBeLessThan(9000);
  });

  it('names only skills and agents the plugin has', () => {
    const names = [...guidelines().matchAll(/`cardan:([a-z-]+)`/g)].map(([, name]) => name!);
    expect(names).toContain('review');
    for (const name of new Set(names)) {
      const paths = [join(PLUGIN, 'skills', name, 'SKILL.md'), join(PLUGIN, 'agents', `${name}.md`)];
      expect(paths.some((path) => existsSync(path)), name).toBe(true);
    }
  });
});
