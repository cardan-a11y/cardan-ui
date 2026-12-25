#!/usr/bin/env node
/**
 * Prints what Cardan UI and each project that extends it still have to release (release skill).
 *
 *   node release-status.mjs
 *
 * Fetches every checkout beside the current one and reads `origin` and GitHub, never the working tree.
 */

import { execFile } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';

/** In the order they are released: Support publishes the Auditor's release notes. */
const PROJECTS = [
  'cardan-cms-nuxt',
  'cardan-all-access-nuxt',
  'cardan-academy-nuxt',
  'cardan-auditor-nuxt',
  'cardan-support-nuxt',
];

const NOT_DEPLOYED = [
  /(^|\/)(CLAUDE|REVIEW|AGENTS|README)\.md$/,
  /^(MIGRATION|CHANGELOG)\.md$/,
  /^(docs|\.claude|\.cursor|\.github)\//,
  /^\.(mcp\.json|env\.example|semgrepignore|semgrep-exceptions\.toml)$/,
];
const LAYER = /^((app|auth|i18n|modules|server|test)\/|nuxt\.config\.ts$)/;

/** Whether a change to this file of a project deploys it */
export const deploys = (file) =>
  !NOT_DEPLOYED.some((pattern) => pattern.test(file));

/** Whether a change to this file of Cardan UI needs a version */
export const inLayer = (file) =>
  LAYER.test(file) && !file.startsWith('test/claude-plugin/');

/** The Cardan UI version a nuxt.config.ts pins */
export const pinOf = (config) =>
  /github:cardan-a11y\/cardan-ui(?:\/auth)?#(\d+\.\d+\.\d+)/.exec(config)?.[1];

/** What a repository still has to do, in the order to do it */
export function nextSteps(state, layerVersion) {
  const steps = [];
  if (state.versioned && !state.release)
    steps.push(`publish the GitHub Release ${state.tag}`);
  if (state.release?.failed)
    steps.push(`${state.tag} is marked as failed: see its scan`);
  if (state.changed)
    steps.push(`main changed after ${state.tag}: it needs a new version`);
  if (layerVersion && state.pin !== layerVersion)
    steps.push(`move the pin: ${state.pin ?? 'none'} → ${layerVersion}`);
  if (state.waiting)
    steps.push(`release develop: ${state.waiting} merges wait`);
  return steps;
}

/** The line on open high and critical Dependabot alerts, undefined when there are none */
export function alertLine(alerts, branch) {
  if (!alerts) return 'Dependabot alerts could not be read';
  if (!alerts.length) return undefined;
  const names = new Set(
    alerts.map(
      ({ dependency, security_advisory: { severity } }) =>
        `${dependency.package.name} (${severity})`,
    ),
  );
  const on = branch === 'develop' ? ' on develop' : '';
  const url = alerts[0].html_url.replace(/\/\d+$/, '');
  return `security alerts${on}: ${[...names].join(', ')} (${url})`;
}

const run = async (cwd, command, ...args) =>
  (
    await promisify(execFile)(command, args, {
      cwd,
      maxBuffer: 64 * 1024 * 1024,
    })
  ).stdout.trim();
const lines = (text) => text.split('\n').filter(Boolean);

async function readRepository(dir, { tagOf, counts, isProject }) {
  await run(dir, 'git', 'fetch', '--quiet', '--prune', '--tags', 'origin');
  const show = (ref, file) => run(dir, 'git', 'show', `${ref}:${file}`);

  const [manifest, config, develop, tags, releases, pulls, alerts] =
    await Promise.all([
      show('origin/main', 'package.json'),
      show('origin/main', 'nuxt.config.ts'),
      run(dir, 'git', 'branch', '-r', '--list', 'origin/develop'),
      run(dir, 'git', 'tag', '--list'),
      run(
        dir,
        'gh',
        'release',
        'list',
        '--limit',
        '100',
        '--json',
        'tagName,isPrerelease',
      ),
      run(
        dir,
        'gh',
        'pr',
        'list',
        '--limit',
        '100',
        '--json',
        'number,title,url,baseRefName,author',
      ),
      run(
        dir,
        'gh',
        'api',
        'repos/{owner}/{repo}/dependabot/alerts?state=open&severity=high,critical&per_page=100',
      ).then(JSON.parse, () => undefined),
    ]);

  const { version } = JSON.parse(manifest);
  const tag = version && tagOf(version);
  const release = JSON.parse(releases).find(({ tagName }) => tagName === tag);
  const changedFiles = async (range) =>
    lines(await run(dir, 'git', 'diff', '--name-only', range)).filter(counts);

  // The projects got versions and GitHub Releases with their first pin
  const mainPin = pinOf(config);
  const waits =
    develop && (await changedFiles('origin/main...origin/develop')).length > 0;

  return {
    version,
    tag,
    versioned: Boolean(version && (mainPin || !isProject)),
    release: release && { failed: release.isPrerelease },
    changed:
      lines(tags).includes(tag) &&
      (await changedFiles(`${tag}..origin/main`)).length > 0,
    mainPin,
    pin: develop
      ? pinOf(await show('origin/develop', 'nuxt.config.ts'))
      : mainPin,
    waiting: waits
      ? Number(
          await run(
            dir,
            'git',
            'rev-list',
            '--count',
            '--first-parent',
            'origin/main..origin/develop',
          ),
        )
      : 0,
    pulls: JSON.parse(pulls).filter(({ author }) => !author.is_bot),
    // GitHub reads the alerts from the default branch
    alerts: alertLine(alerts, develop ? 'develop' : 'main'),
  };
}

function print(name, state, steps) {
  const pin = state.mainPin ? `, Cardan UI ${state.mainPin}` : '';
  console.log(`${name}: ${state.version ?? 'no version'}${pin} on main`);
  for (const step of steps.length ? steps : ['up to date'])
    console.log(`  - ${step}`);
  if (state.alerts) console.log(`  - ${state.alerts}`);
  for (const { number, title, url, baseRefName } of state.pulls)
    console.log(`  - open: #${number} ${title} → ${baseRefName} (${url})`);
}

async function main() {
  const gitDir = await run('.', 'git', 'rev-parse', '--git-common-dir');
  const parent = dirname(dirname(resolve(gitDir)));
  const read = async (folder, options) => {
    const dir = join(parent, folder);
    if (!existsSync(dir)) return { missing: true };
    return readRepository(dir, options).catch((error) => ({ error }));
  };

  const [layer, ...projects] = await Promise.all([
    read('cardan-ui', { tagOf: (version) => version, counts: inLayer }),
    ...PROJECTS.map((folder) =>
      read(folder, {
        tagOf: (version) => `release-${version}`,
        counts: deploys,
        isProject: true,
      }),
    ),
  ]);

  // A version without its GitHub Release cannot be pinned yet
  const layerVersion = layer.release && layer.version;
  for (const [index, state] of [layer, ...projects].entries()) {
    const name = ['cardan-ui', ...PROJECTS][index];
    if (state.missing) {
      console.log(`${name}: not checked out here`);
    } else if (state.error) {
      console.log(`${name}: could not be read, ${state.error.message.trim()}`);
      process.exitCode = 1;
    } else {
      print(name, state, nextSteps(state, index > 0 && layerVersion));
    }
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename)
  await main();
