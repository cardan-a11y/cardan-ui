/**
 * `pnpm test:browser`: Playwright over test/browser, with its arguments.
 * A full run that passes (no arguments, the suite's own build and server)
 * notes the code it passed on in the git folder. `--if-changed` then skips
 * the run while that code is the same, as the release does after a fix whose
 * round already ran the suite.
 *
 * The same code: every file as it is now, committed or not, but for what a
 * release writes and what no page loads: the version in package.json, the
 * entries of the changelog page (so new ones are not swept), Markdown outside
 * the playground other than README.md, and the Claude Code and CI setup.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const IF_CHANGED = '--if-changed';
const UNSEEN =
  /^(plugins|\.claude|\.claude-plugin|\.github)\/|^(?!\.playground\/).*(?<!(^|\/)README)\.md$/;

const WITHOUT_RELEASE = {
  'package.json': (text) =>
    JSON.stringify({ ...JSON.parse(text), version: undefined }),
  '.playground/pages/changelog.vue': (text) =>
    text.replace(/<ChangelogEntry\b[\s\S]*?<\/ChangelogEntry>\s*/g, ''),
};

const root = resolve(import.meta.dirname, '../..');
const args = process.argv.slice(2);
const ifChanged = args.includes(IF_CHANGED);
const rest = args.filter((arg) => arg !== IF_CHANGED);

function git(gitArgs, options = {}) {
  return execFileSync('git', gitArgs, {
    cwd: root,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'ignore'],
    ...options,
  }).trim();
}

/** Undefined outside a git checkout */
function codeTree() {
  const index = join(tmpdir(), `cardan-browser-${process.pid}`);
  const env = { ...process.env, GIT_INDEX_FILE: index };
  try {
    const own = resolve(root, git(['rev-parse', '--git-path', 'index']));
    if (existsSync(own)) copyFileSync(own, index);
    git(['add', '-A'], { env });

    const unseen = git(['ls-files', '-z'], { env })
      .split('\0')
      .filter((file) => UNSEEN.test(file));
    if (unseen.length) {
      git(['update-index', '--force-remove', '-z', '--stdin'], {
        env,
        input: unseen.join('\0'),
      });
    }

    for (const [file, withoutRelease] of Object.entries(WITHOUT_RELEASE)) {
      if (!existsSync(join(root, file))) continue;
      const blob = git(['hash-object', '-w', '--stdin'], {
        input: withoutRelease(readFileSync(join(root, file), 'utf8')),
      });
      git(['update-index', '--cacheinfo', `100644,${blob},${file}`], { env });
    }

    return git(['write-tree'], { env });
  } catch {
    return undefined;
  } finally {
    rmSync(index, { force: true });
  }
}

function stampPath() {
  return resolve(
    root,
    git(['rev-parse', '--git-path', 'cardan-browser-passed']),
  );
}

const tree = codeTree();

if (ifChanged && tree) {
  let passed;
  try {
    passed = JSON.parse(readFileSync(stampPath(), 'utf8'));
  } catch {
    passed = undefined;
  }
  if (passed?.tree === tree) {
    console.log(
      `test:browser: skipped (${IF_CHANGED}), the full suite passed on this code at ${passed.at}`,
    );
    process.exit(0);
  }
}

const { status, signal } = spawnSync(
  join(root, 'node_modules/.bin/playwright'),
  ['test', '-c', 'test/browser', ...rest],
  { cwd: root, stdio: 'inherit' },
);

const maybeStaleServer =
  process.env.REUSE_SERVER || process.env.PLAYGROUND_OUTPUT;
const full = rest.length === 0 && !maybeStaleServer;
if (status === 0 && full && tree && tree === codeTree()) {
  writeFileSync(
    stampPath(),
    JSON.stringify({ tree, at: new Date().toISOString() }) + '\n',
  );
}

process.exit(signal ? 1 : (status ?? 1));
