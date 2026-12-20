#!/usr/bin/env node
/**
 * Starts and stops a project's local dev server and its API on a fixed port pair (dev-stack skill).
 *
 *   node dev-stack.mjs start <project> | stop [<project>] | status
 *
 * The API gets its ports and cookie name as process env, which beats its `.env` (`artisan serve --no-reload`
 * passes the env through), so no checkout changes. Logs and pids go to the system temp folder.
 */

import { execFileSync, spawn } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const front = (port) => `http://localhost:${port}`;

const apiEnv = (port, apiPort, extra = {}) => ({
  APP_URL: `http://localhost:${apiPort}`,
  FRONTEND_URL: front(port),
  SANCTUM_STATEFUL_DOMAINS: `localhost:${port}`,
  CORS_ALLOWED_ORIGINS: front(port),
  PASSWORD_RESET_URL: `${front(port)}/reset-password`,
  ...extra,
});

const sanctumEnv = (port, apiPort, csrfCookie) => ({
  NUXT_PUBLIC_SANCTUM_BASE_URL: `http://localhost:${apiPort}`,
  NUXT_PUBLIC_SANCTUM_ORIGIN: `localhost:${port}`,
  NUXT_PUBLIC_SITE_URL: front(port),
  NUXT_PUBLIC_SANCTUM_CSRF_COOKIE: csrfCookie,
});

/** Two stacks on localhost share cookies whatever their port, so every API that runs beside another has its own XSRF cookie. */
const STACKS = {
  'all-access': {
    app: 'cardan-all-access-nuxt',
    port: 3000,
    // The app proxies /api and /sanctum to localhost:8000 and keeps the API's own XSRF-TOKEN.
    api: { dir: 'cardan-all-access', port: 8000, env: {} },
  },
  cms: {
    app: 'cardan-cms-nuxt',
    port: 3001,
    appEnv: {
      NUXT_PUBLIC_STATAMIC_URL: 'http://localhost:8001',
      NUXT_PUBLIC_SITE_URL: front(3001),
    },
    api: {
      dir: 'cardan-cms-statamic',
      port: 8001,
      // Laravel 11 and Carbon 2 print PHP 8.5 deprecations into the JSON; goes once the CMS runs on versions that don't.
      hideNotices: true,
      env: { APP_URL: 'http://localhost:8001', FRONTEND_URL: front(3001) },
    },
  },
  support: { app: 'cardan-support-nuxt', port: 3002 },
  playground: { app: 'cardan-ui', port: 3003 },
  auditor: {
    app: 'cardan-auditor-nuxt',
    port: 3004,
    appEnv: sanctumEnv(3004, 8004, 'XSRF-TOKEN-AUDITOR'),
    api: {
      dir: 'cardan-auditor-api',
      port: 8004,
      php: '8.4',
      env: apiEnv(3004, 8004, {
        // cms-nuxt calls this API from 3001.
        CORS_ALLOWED_ORIGINS: `${front(3004)},${front(3001)}`,
        FRONTEND_AUDIT_URL: `${front(3004)}/audit`,
        FRONTEND_REPORT_URL: `${front(3004)}/report`,
        FRONTEND_MFA_SETUP_URL: `${front(3004)}/profile/security`,
        SESSION_XSRF_COOKIE: 'XSRF-TOKEN-AUDITOR',
        CACHE_PREFIX: 'auditor_',
      }),
    },
  },
  academy: {
    app: 'cardan-academy-nuxt',
    port: 3005,
    appEnv: sanctumEnv(3005, 8005, 'XSRF-TOKEN-ACADEMY'),
    api: {
      dir: 'cardan-academy-api',
      port: 8005,
      env: apiEnv(3005, 8005, { SESSION_XSRF_COOKIE: 'XSRF-TOKEN-ACADEMY' }),
    },
  },
};

/** Every API runs on this PHP unless its entry names an older one; delete that `php` once it moves up. */
const DEFAULT_PHP = '8.5';
/** A start is refused below this share of free memory (macOS `memory_pressure`): a dev server takes ~0.5–0.8 GB, an API ~30 MB. */
const MIN_FREE_PERCENT = 20;
const STATE_DIR = join(tmpdir(), 'cardan-dev-stack');
const STATE_FILE = join(STATE_DIR, 'state.json');

/** undefined where `memory_pressure` is missing (not macOS): then nothing is refused. */
function freeMemoryPercent() {
  try {
    const match = execFileSync('memory_pressure', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).match(/free percentage:\s*(\d+)%/);
    return match ? Number(match[1]) : undefined;
  } catch {
    return undefined;
  }
}

const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const git = (...args) =>
  execFileSync('git', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();

/** The folder that holds the main checkouts; a worktree resolves to its main checkout's parent. */
function developmentRoot() {
  if (process.env.CARDAN_DEV_ROOT) return resolve(process.env.CARDAN_DEV_ROOT);
  try {
    return dirname(
      dirname(
        resolve(git('rev-parse', '--path-format=absolute', '--git-common-dir')),
      ),
    );
  } catch {
    return fail(
      'Run this inside a Cardan checkout, or set CARDAN_DEV_ROOT to the folder that holds them.',
    );
  }
}

function inLinkedWorktree() {
  try {
    return (
      git('rev-parse', '--absolute-git-dir') !==
      git('rev-parse', '--path-format=absolute', '--git-common-dir')
    );
  } catch {
    return false;
  }
}

const readState = () =>
  existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, 'utf8')) : {};
const writeState = (state) => {
  mkdirSync(STATE_DIR, { recursive: true });
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
};

/** The process listening on a port and its working folder, or undefined. */
function listener(port) {
  let pid;
  try {
    pid = execFileSync('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-t'], {
      encoding: 'utf8',
    }).split('\n')[0];
  } catch {
    return undefined;
  }
  let cwd;
  try {
    cwd = execFileSync('lsof', ['-a', '-p', pid, '-d', 'cwd', '-Fn'], {
      encoding: 'utf8',
    })
      .split('\n')
      .find((line) => line.startsWith('n'))
      ?.slice(1);
  } catch {
    // gone or unreadable: shown as taken by an unknown folder
  }
  return { pid: Number(pid), cwd };
}

const ownedBy = (found, dir) =>
  found?.cwd === dir || found?.cwd?.startsWith(`${dir}/`);

function describe(name, root) {
  const stack = STACKS[name];
  const parts = [
    [stack.app, stack.port],
    ...(stack.api ? [[stack.api.dir, stack.api.port]] : []),
  ];
  return parts.map(([dir, port]) => {
    const found = listener(port);
    const state = !found
      ? 'down'
      : ownedBy(found, join(root, dir))
        ? 'up'
        : `taken by pid ${found.pid} in ${found.cwd}`;
    return { dir, port, state };
  });
}

const running = (root) =>
  Object.keys(STACKS).filter((name) =>
    describe(name, root).some((part) => part.state === 'up'),
  );

async function waitFor(url, seconds, pid) {
  for (let i = 0; i < seconds; i++) {
    if (!alive(pid)) return false;
    try {
      const response = await fetch(url, { redirect: 'manual' });
      if (response.status < 500) return true;
    } catch {
      // not listening yet
    }
    await new Promise((done) => setTimeout(done, 1000));
  }
  return false;
}

/** Herd's binary for a PHP version, else Homebrew's; `php` on PATH is whatever another project needs. */
function phpBinary(version) {
  const candidates = [
    join(
      homedir(),
      'Library/Application Support/Herd/bin',
      `php${version.replace('.', '')}`,
    ),
    `/opt/homebrew/opt/php@${version}/bin/php`,
  ];
  return (
    candidates.find((candidate) => existsSync(candidate)) ??
    fail(`No PHP ${version} found (Herd or Homebrew).`)
  );
}

/** Env that sends PHP's errors to the log instead of the response, on top of its own ini files: Herd's PHP reads its scan folder from its own variable, Homebrew's from PHP's. */
function hiddenNoticesEnv(version) {
  const dir = join(STATE_DIR, 'php-ini');
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, 'hide-notices.ini'),
    'display_errors=Off\nlog_errors=On\n',
  );
  const digits = version.replace('.', '');
  const herd = `HERD_PHP_${digits}_INI_SCAN_DIR`;
  const herdDir =
    process.env[herd] ??
    join(homedir(), `Library/Application Support/Herd/config/php/${digits}`);
  return {
    [herd]: `${herdDir}:${dir}`,
    PHP_INI_SCAN_DIR: `${process.env.PHP_INI_SCAN_DIR ?? ''}:${dir}`,
  };
}

const tail = (file) =>
  readFileSync(file, 'utf8').split('\n').slice(-30).join('\n');

function launch(command, args, cwd, env, log) {
  const out = openSync(log, 'w');
  const child = spawn(command, args, {
    cwd,
    env: { ...process.env, ...env },
    detached: true,
    stdio: ['ignore', out, out],
  });
  child.unref();
  return child.pid;
}

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function kill(pid) {
  try {
    process.kill(-pid, 'SIGTERM');
  } catch {
    // already gone
  }
}

async function start(name, root) {
  const stack =
    STACKS[name] ??
    fail(
      `Unknown project "${name}". Projects: ${Object.keys(STACKS).join(', ')}.`,
    );
  if (inLinkedWorktree()) {
    fail(
      'A worktree runs no dev stack: it would serve the main checkout, not this one. Use the tests here.',
    );
  }
  const parts = describe(name, root);
  const taken = parts.find((part) => part.state.startsWith('taken'));
  if (taken)
    fail(
      `Port ${taken.port} (${taken.dir}) is ${taken.state}. Stop that first.`,
    );
  if (parts.every((part) => part.state === 'up')) {
    console.log(
      `${name} is already running: ${front(stack.port)}${stack.api ? `, API ${front(stack.api.port)}` : ''}.`,
    );
    return;
  }
  const free = freeMemoryPercent();
  if (free !== undefined && free < MIN_FREE_PERCENT) {
    const others = running(root).filter((other) => other !== name);
    fail(
      `Only ${free}% memory free (minimum ${MIN_FREE_PERCENT}%)${others.length ? `; running: ${others.join(', ')}` : ''}. Stop a stack you started, or ask the user.`,
    );
  }

  mkdirSync(STATE_DIR, { recursive: true });
  const state = readState();
  const pids = [];
  const logs = [];
  // Written at each launch, so `stop` finds a stack whose start was cut short.
  const track = (pid) => {
    pids.push(pid);
    state[name] = [...(state[name] ?? []), pid];
    writeState(state);
  };
  const stopStarted = () => {
    pids.forEach(kill);
    state[name] = (state[name] ?? []).filter((pid) => !pids.includes(pid));
    writeState(state);
  };

  if (stack.api && parts[1].state === 'down') {
    const dir = join(root, stack.api.dir);
    const log = join(STATE_DIR, `${name}-api.log`);
    const php = stack.api.php ?? DEFAULT_PHP;
    track(
      launch(
        phpBinary(php),
        ['artisan', 'serve', `--port=${stack.api.port}`, '--no-reload'],
        dir,
        {
          ...stack.api.env,
          ...(stack.api.hideNotices ? hiddenNoticesEnv(php) : {}),
        },
        log,
      ),
    );
    logs.push(log);
    if (
      !(await waitFor(`http://127.0.0.1:${stack.api.port}/up`, 60, pids.at(-1)))
    ) {
      stopStarted();
      fail(
        `The API did not answer /up within 60 s, or exited. Last lines of ${log}:\n${tail(log)}`,
      );
    }
  }

  if (parts[0].state === 'down') {
    const log = join(STATE_DIR, `${name}-app.log`);
    track(
      launch(
        'pnpm',
        ['dev', '--port', String(stack.port)],
        join(root, stack.app),
        stack.appEnv ?? {},
        log,
      ),
    );
    logs.push(log);
    if (!(await waitFor(front(stack.port), 180, pids.at(-1)))) {
      stopStarted();
      fail(
        `The dev server did not answer within 180 s, or exited. Last lines of ${log}:\n${tail(log)}`,
      );
    }
  }

  console.log(
    `${name} runs: ${front(stack.port)}${stack.api ? `, API ${front(stack.api.port)}` : ''}. Logs: ${logs.join(', ')}`,
  );
}

function stop(name, root) {
  const state = readState();
  const names = name ? [name] : Object.keys(state);
  for (const each of names) {
    if (!STACKS[each]) fail(`Unknown project "${each}".`);
    if (!state[each]?.length) {
      const up = describe(each, root).filter((part) => part.state === 'up');
      console.log(
        up.length
          ? `${each} was not started by dev-stack; it is left running.`
          : `${each} is not running.`,
      );
      continue;
    }
    state[each].forEach(kill);
    delete state[each];
    console.log(`${each} stopped.`);
  }
  writeState(state);
}

function status(root) {
  const state = readState();
  for (const name of Object.keys(STACKS)) {
    const parts = describe(name, root).map(
      (part) => `${part.dir}:${part.port} ${part.state}`,
    );
    console.log(
      `${name.padEnd(11)} ${parts.join(' | ')}${state[name]?.length ? ' (dev-stack)' : ''}`,
    );
  }
}

const [command, name] = process.argv.slice(2);
const root = developmentRoot();
if (command === 'start' && name) await start(name, root);
else if (command === 'stop') stop(name, root);
else if (command === 'status') status(root);
else
  fail('Usage: node dev-stack.mjs start <project> | stop [<project>] | status');
