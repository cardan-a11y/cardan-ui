import { execFileSync, spawn, spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSanctumClient, useSanctumUser } from '#imports';
import { defineComponent } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { api, client, requests, resetApi } from './api';
import { cardanPlaywrightConfig } from './config/playwright';
import { nuxtOptions, staticFile } from './config/serve.mjs';
import { cardanVitestConfig, cardanVitestProjects } from './config/vitest';
import { expectConsole, installConsoleGuard, resetConsole } from './console';
import { fetchError } from './fetch';
import { loadIdentity } from './identity';
import { readTripwire } from './tripwires';

/**
 * The shared test harness the projects use from this checkout: the config
 * functions in test/config/, the tripwire runner and the vitest API fake.
 * The Playwright API fake has its own spec, test/browser/api.spec.ts.
 */

const root = resolve(__dirname, '..');
let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'cardan-harness-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function writeJson(path: string, value: unknown) {
  mkdirSync(join(path, '..'), { recursive: true });
  writeFileSync(path, JSON.stringify(value));
}

/** The modules a file imports, outside comments; `loaded` leaves out
 * `import type` and `export type`, which TypeScript erases */
function importsOf(source: string) {
  const code = source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  const from = [
    ...code.matchAll(
      /^\s*(?:import|export)\s([^'";]*?)from\s+['"]([^'"]+)['"]/gm,
    ),
  ].map((match) => ({ id: match[2]!, type: /^type\s/.test(match[1]!) }));
  const others = [
    // `import 'x'`, for its side effects
    ...code.matchAll(/^\s*import\s+['"]([^'"]+)['"]/gm),
    ...code.matchAll(/\b(?:import|require)\(\s*['"]([^'"]+)['"]\s*\)/g),
  ].map((match) => ({ id: match[1]!, type: false }));

  const all = [...from, ...others];
  return {
    all: all.map(({ id }) => id),
    loaded: all.filter(({ type }) => !type).map(({ id }) => id),
  };
}

describe('the config functions', () => {
  // A bare import would resolve from the checkout's node_modules, not the
  // project's: a project's tests would run on the checkout's copies, and
  // Playwright refuses a second copy of itself
  it.each([
    ...readdirSync(join(root, 'test/config')).map(
      (file) => `test/config/${file}`,
    ),
    'test/browser/api.ts',
    'test/browser/console.ts',
    'test/browser/helpers.ts',
    'test/browser/network.ts',
  ])('%s loads only node: modules and relative files', (file) => {
    const { all, loaded } = importsOf(readFileSync(join(root, file), 'utf8'));

    expect(all.length).toBeGreaterThan(0);
    expect(
      loaded.filter((id) => !id.startsWith('node:') && !id.startsWith('.')),
    ).toEqual([]);
  });

  it('the imports check finds every form of import', () => {
    const { all, loaded } = importsOf(`
      /** import { a } from 'in-a-docblock'; */
      // import { b } from 'in-a-comment';
      import type { Page } from 'type-only';
      import {
        c,
      } from 'multi-line';
      import 'side-effect';
      export { d } from 'export-from';
      export type { E } from 'export-type';
      const f = await import('dynamic');
      const g = require('required');
    `);

    expect(all).toEqual([
      'type-only',
      'multi-line',
      'export-from',
      'export-type',
      'side-effect',
      'dynamic',
      'required',
    ]);
    expect(loaded).toEqual([
      'multi-line',
      'export-from',
      'side-effect',
      'dynamic',
      'required',
    ]);
  });

  it('cardanVitestConfig dedupes every package of the project', () => {
    writeJson(join(dir, 'package.json'), {
      dependencies: { vue: '^3.5.0', 'nuxt-auth-sanctum': '^3.1.0' },
      devDependencies: { vitest: '^5.1.0', 'happy-dom': '^21.0.0' },
    });

    const config = cardanVitestConfig({ root: dir });

    expect(config.resolve.dedupe).toEqual([
      'vue',
      'nuxt-auth-sanctum',
      'vitest',
      'happy-dom',
    ]);
    expect(config.resolve.alias['#layer-test']).toBe(join(root, 'test'));
    expect(config.test.setupFiles).toEqual([]);
  });

  it('cardanVitestConfig inlines the wrapped libraries, and the ones a project adds', () => {
    writeJson(join(dir, 'package.json'), {});

    const inline = (options = {}) =>
      cardanVitestConfig({ root: dir, ...options }).test.server.deps.inline;
    const wrapped = ['@vuepic/vue-datepicker', '@tiptap/vue-3'];

    for (const id of wrapped) {
      expect(inline().some((pattern) => new RegExp(pattern).test(id))).toBe(
        true,
      );
    }
    expect(inline({ inline: [/vue-chartjs/] })).toContainEqual(/vue-chartjs/);
  });

  it("cardanVitestConfig lists the API fake's setup file before the project's", () => {
    writeJson(join(dir, 'package.json'), {});

    const config = cardanVitestConfig({
      root: dir,
      setupFiles: ['./test/setup.ts'],
      sanctumClient: true,
      globals: true,
    });

    expect(config.test.setupFiles).toEqual([
      join(root, 'test/api-setup.ts'),
      './test/setup.ts',
    ]);
    expect(config.test).toMatchObject({
      environment: 'nuxt',
      globals: true,
      include: ['test/**/*.test.ts'],
    });
    expect(config.test).not.toHaveProperty('restoreMocks');
  });

  it("cardanVitestConfig lists the console guard first, the layer setup before the project's and restores spies, when the project asks for them", () => {
    writeJson(join(dir, 'package.json'), {});

    const config = cardanVitestConfig({
      root: dir,
      setupFiles: ['./test/setup.ts'],
      sanctumClient: true,
      failOnConsole: true,
      restoreMocks: true,
      layerSetup: true,
    });

    expect(config.test.setupFiles).toEqual([
      join(root, 'test/console-setup.ts'),
      join(root, 'test/api-setup.ts'),
      join(root, 'test/setup.ts'),
      './test/setup.ts',
    ]);
    expect(config.test.restoreMocks).toBe(true);
  });

  it('cardanVitestProjects shares the named files in one app, never one that mocks a module, and isolates the rest', async () => {
    writeJson(join(dir, 'package.json'), {});
    const file = (name: string, source = '') => {
      mkdirSync(join(dir, 'test', name, '..'), { recursive: true });
      writeFileSync(join(dir, 'test', name), source);
    };
    file('unit/plain.test.ts');
    file('unit/mocks.test.ts', "vi.mock('../../app/x');");
    file('unit/imports.test.ts', "mockNuxtImport('useX', () => () => 1);");
    file('unit/own-app.test.ts');
    file('pages/page.test.ts');

    const config = await cardanVitestProjects({
      root: dir,
      shared: ['test/unit/*.test.ts'],
      isolated: ['test/unit/own-app.test.ts'],
      defineVitestProject: (project) => project,
    });
    const [shared, isolated] = config.test.projects as {
      test: { include?: string[]; exclude?: string[]; isolate?: boolean };
    }[];

    expect(shared!.test.include).toEqual(['test/unit/plain.test.ts']);
    expect(shared!.test.isolate).toBe(false);
    expect(isolated!.test.include).toEqual(['test/**/*.test.ts']);
    expect(isolated!.test.exclude).toEqual([
      '**/node_modules/**',
      '**/.git/**',
      'test/unit/plain.test.ts',
    ]);
    expect(isolated!.test.isolate).toBeUndefined();
  });

  it("serve's build goes to the project's cache, with its own overrides merged in", () => {
    writeJson(join(dir, 'package.json'), {
      dependencies: { vue: '^3.5.0' },
      devDependencies: { nuxt: '4.6.4' },
    });
    const cache = join(dir, 'node_modules/.cache/site-browser');

    const options = nuxtOptions(
      {
        root: dir,
        preset: 'node-server',
        dedupe: true,
        dotenv: false,
        overrides: ({ cache }: { cache: string }) => ({
          image: { provider: 'none' },
          nitro: { output: { publicDir: join(cache, 'public') } },
        }),
      },
      cache,
    );

    expect(options).toEqual({
      cwd: dir,
      dev: false,
      envName: 'test',
      dotenv: false,
      overrides: {
        buildDir: join(cache, '.nuxt'),
        nitro: {
          preset: 'node-server',
          output: {
            dir: join(cache, '.output'),
            publicDir: join(cache, 'public'),
          },
        },
        vite: {
          cacheDir: join(cache, 'vite'),
          resolve: { dedupe: ['vue', 'nuxt'] },
        },
        image: { provider: 'none' },
      },
    });
  });

  describe('cardanPlaywrightConfig', () => {
    const playwrightConfig = () =>
      cardanPlaywrightConfig({
        dir: join(dir, 'test/browser'),
        name: 'academy',
        port: 3016,
        locale: 'nl-NL',
        ready: '/cart',
      });

    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it('runs serve.mjs beside the specs and waits for the ready path on the given port', () => {
      vi.stubEnv('PORT', undefined);
      const config = playwrightConfig();

      expect(config.use).toEqual({
        baseURL: 'http://localhost:3016',
        locale: 'nl-NL',
        trace: 'retain-on-failure',
      });
      expect(config.webServer).toMatchObject({
        command: 'node serve.mjs',
        cwd: join(dir, 'test/browser'),
        env: { PORT: '3016' },
        url: 'http://localhost:3016/cart',
      });
      expect(config.outputDir).toBe(
        join(dir, 'node_modules/.cache/academy-browser/results'),
      );
    });

    it('takes PORT from the environment, for the server too', () => {
      vi.stubEnv('PORT', '4010');
      const config = playwrightConfig();

      expect(config.use.baseURL).toBe('http://localhost:4010');
      expect(config.webServer).toMatchObject({
        env: { PORT: '4010' },
        url: 'http://localhost:4010/cart',
      });
    });

    it('forbids `.only` in CI, and reuses a server only with REUSE_SERVER', () => {
      vi.stubEnv('CI', undefined);
      vi.stubEnv('REUSE_SERVER', undefined);
      expect(playwrightConfig()).toMatchObject({
        forbidOnly: false,
        webServer: { reuseExistingServer: false },
      });

      vi.stubEnv('CI', 'true');
      vi.stubEnv('REUSE_SERVER', '1');
      expect(playwrightConfig()).toMatchObject({
        forbidOnly: true,
        webServer: { reuseExistingServer: true },
      });
    });
  });
});

describe('serve', { timeout: 30_000 }, () => {
  type Run = {
    args?: string[];
    build?: 'ok' | 'fail' | 'hang';
    server?: number | 'stay';
    /** Sends the signal once the log's last line starts with `after` */
    stop?: { after: string; signal: NodeJS.Signals };
    env?: Record<string, string>;
    /** Builds and serves as a static host; runs this, then sends SIGTERM */
    static?: (origin: string) => Promise<void>;
  };

  /** Runs serve() in a process of its own, with stand-ins for nuxt/kit and
   * the built server; each step writes what it sees to a log */
  async function runServe(options: Run = {}) {
    const log = join(dir, 'log');
    rmSync(log, { force: true });
    const output = join(dir, 'node_modules/.cache/site-browser/.output');
    const entry = join(
      output,
      options.static ? 'public/index.html' : 'server/index.mjs',
    );
    const server = [
      "import { appendFileSync } from 'node:fs';",
      'const { SITE_URL, SERVER_ONLY, PORT, LOG, SERVER } = process.env;',
      "appendFileSync(LOG, ['server', SITE_URL, SERVER_ONLY, PORT].join(' ') + '\\n');",
      'for (const url of process.env.THUMBNAILS?.split(" ") ?? []) {',
      '  const answer = await fetch(url);',
      "  appendFileSync(LOG, ['thumbnail', answer.status, answer.headers.get('content-type')].join(' ') + '\\n');",
      '}',
      "if (SERVER === 'stay') setInterval(() => {}, 1000);",
      'else process.exit(Number(SERVER));',
    ].join('\n');
    const script = join(dir, 'serve.mjs');
    writeFileSync(
      script,
      `
      import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
      import { dirname } from 'node:path';
      import { serve } from ${JSON.stringify(pathToFileURL(join(root, 'test/config/serve.mjs')).href)};

      const log = (...words) =>
        appendFileSync(process.env.LOG, words.join(' ') + '\\n');
      const entry = ${JSON.stringify(entry)};

      await serve({
        root: ${JSON.stringify(dir)},
        name: 'site',
        port: 4999,
        kit: async () => {
          log('kit', process.env.SITE_URL, 'SITE_NOTHING' in process.env);
          return {
            loadNuxtConfig: async () => ({ _layers: [{ cwd: ${JSON.stringify(dir)} }] }),
            loadNuxt: async () => {
              log('build', process.env.SITE_URL, process.env.SERVER_ONLY ?? '-');
              if (process.env.BUILD === 'fail') throw new Error('Broken config');
              if (process.env.BUILD === 'hang') {
                await new Promise(() => setInterval(() => {}, 1000));
              }
              return { close: async () => {} };
            },
            buildNuxt: async () => {
              mkdirSync(dirname(entry), { recursive: true });
              writeFileSync(entry, ${JSON.stringify(server)});
              if (${!!options.static}) {
                const pub = ${JSON.stringify(join(output, 'public'))};
                writeFileSync(pub + '/200.html', 'Shell');
                mkdirSync(pub + '/about', { recursive: true });
                writeFileSync(pub + '/about/index.html', 'About');
              }
            },
            writeTypes: async () => {},
          };
        },
        env: ({ origin }) => ({ SITE_URL: origin, SITE_NOTHING: undefined }),
        serverEnv: { SERVER_ONLY: 'yes' },
        static: ${!!options.static},
        onExit: () => log('onExit'),
      });
      `,
    );

    const child = spawn(process.execPath, [script, ...(options.args ?? [])], {
      env: {
        ...process.env,
        PORT: undefined,
        LOG: log,
        BUILD: options.build ?? 'ok',
        SERVER: String(options.server ?? 0),
        REBUILD: undefined,
        ...options.env,
      },
      stdio: 'ignore',
    });
    const exited = new Promise<number | null>((resolve) =>
      child.on('exit', (code) => resolve(code)),
    );
    const lines = () =>
      existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : [];

    try {
      const { stop } = options;
      if (options.static) {
        await options.static('http://localhost:4999');
        child.kill('SIGTERM');
      }
      if (stop) {
        await vi.waitFor(
          () => expect(lines().at(-1)).toMatch(new RegExp(`^${stop.after}`)),
          { timeout: 10_000 },
        );
        child.kill(stop.signal);
      }
      return { status: await exited, log: lines(), built: existsSync(entry) };
    } finally {
      child.kill('SIGKILL');
    }
  }

  const start = [
    'kit http://localhost:4999 false',
    'build http://localhost:4999 -',
  ];

  it("sets `env` before it imports nuxt/kit, keeps `serverEnv` out of the build, and exits with the server's code after onExit", async () => {
    const { status, log } = await runServe({ server: 3 });

    expect(log).toEqual([
      ...start,
      'server http://localhost:4999 yes 4999',
      'onExit',
    ]);
    expect(status).toBe(3);
  });

  it("answers the server's own requests for a video thumbnail, on both image hosts", async () => {
    const NO_SUCH_VIDEO = 'no-such-video';
    const { log } = await runServe({
      env: {
        THUMBNAILS: `https://i.ytimg.com/vi/${NO_SUCH_VIDEO}/hqdefault.jpg https://i.vimeocdn.com/video/${NO_SUCH_VIDEO}`,
      },
    });

    expect(log.filter((line) => line.startsWith('thumbnail'))).toEqual([
      'thumbnail 200 image/png',
      'thumbnail 200 image/png',
    ]);
  });

  it('stops after the build with `--build-only`, and calls onExit', async () => {
    const { status, log, built } = await runServe({ args: ['--build-only'] });

    expect(log).toEqual([...start, 'onExit']);
    expect(built).toBe(true);
    expect(status).toBe(0);
  });

  it('calls onExit and exits 1 when the build fails', async () => {
    const { status, log, built } = await runServe({ build: 'fail' });

    expect(log).toEqual([...start, 'onExit']);
    expect(built).toBe(false);
    expect(status).toBe(1);
  });

  it('calls onExit when stopped during the build, and exits 128 + the signal', async () => {
    const { status, log } = await runServe({
      build: 'hang',
      stop: { after: 'build', signal: 'SIGINT' },
    });

    expect(log).toEqual([...start, 'onExit']);
    expect(status).toBe(130);
  });

  describe('in a git checkout', () => {
    const reused = ['kit http://localhost:4999 false', 'onExit'];
    const buildOnly = { args: ['--build-only'] };

    beforeEach(() => {
      execFileSync('git', ['init', '-q'], { cwd: dir });
      writeFileSync(join(dir, '.gitignore'), 'log\nnode_modules\n');
      writeFileSync(join(dir, 'app.vue'), '<template>One</template>');
    });

    it('builds once, then serves that build while nothing it is built from changed, a test file included', async () => {
      expect((await runServe(buildOnly)).log).toEqual([...start, 'onExit']);

      writeFileSync(join(dir, 'page.spec.ts'), '');
      writeFileSync(join(dir, 'page.test.ts'), '');
      const { log, status } = await runServe(buildOnly);

      expect(log).toEqual(reused);
      expect(status).toBe(0);
    });

    it('builds again after a change to a source or a NUXT_ variable, and with REBUILD', async () => {
      await runServe(buildOnly);

      writeFileSync(join(dir, 'app.vue'), '<template>Two</template>');
      expect((await runServe(buildOnly)).log).toEqual([...start, 'onExit']);

      const env = { NUXT_PUBLIC_X: 'y' };
      expect((await runServe({ ...buildOnly, env })).log).toEqual([
        ...start,
        'onExit',
      ]);
      expect((await runServe({ ...buildOnly, env })).log).toEqual(reused);

      expect(
        (await runServe({ ...buildOnly, env: { ...env, REBUILD: '1' } })).log,
      ).toEqual([...start, 'onExit']);
    });

    it('builds again after a failed build, which may have left half an output, also once the change is undone', async () => {
      await runServe(buildOnly);
      writeFileSync(join(dir, 'app.vue'), '<template>Broken</template>');
      await runServe({ ...buildOnly, build: 'fail' });
      writeFileSync(join(dir, 'app.vue'), '<template>One</template>');

      expect((await runServe(buildOnly)).log).toEqual([...start, 'onExit']);
    });
  });

  it('stops the server on a signal, calls onExit once, and exits 128 + the signal', async () => {
    const { status, log } = await runServe({
      server: 'stay',
      stop: { after: 'server', signal: 'SIGTERM' },
    });

    expect(log).toEqual([
      ...start,
      'server http://localhost:4999 yes 4999',
      'onExit',
    ]);
    expect(status).toBe(143);
  });

  it('with `static`, serves the public folder without starting the server, until a signal', async () => {
    const answers: string[] = [];
    const { status, log } = await runServe({
      static: async (origin) => {
        const get = async (path: string) => {
          const response = await fetch(origin + path);
          return `${path} ${response.status} ${response.headers.get('content-type')} ${(await response.text()).slice(0, 5)}`;
        };
        await vi.waitFor(() => fetch(origin), { timeout: 10_000 });
        for (const path of ['/about', '/reset-password/abc'])
          answers.push(await get(path));
      },
    });

    expect(answers).toEqual([
      '/about 200 text/html; charset=utf-8 About',
      '/reset-password/abc 200 text/html; charset=utf-8 Shell',
    ]);
    expect(log).toEqual([...start, 'onExit']);
    expect(status).toBe(143);
  });

  it('with `static`, calls onExit and exits 1 when the port is taken', async () => {
    const taken = createServer().listen(4999);
    try {
      const { status, log } = await runServe({
        static: () =>
          vi.waitFor(
            () =>
              expect(readFileSync(join(dir, 'log'), 'utf8')).toMatch(/onExit/),
            { timeout: 10_000 },
          ),
      });

      expect(log).toEqual([...start, 'onExit']);
      expect(status).toBe(1);
    } finally {
      taken.close();
    }
  });
});

describe('serve with `static`', () => {
  it('builds as nuxt generate does', () => {
    const cache = join(dir, 'node_modules/.cache/site-browser');
    expect(
      nuxtOptions({ root: dir, static: true }, cache).overrides.nitro,
    ).toEqual({ static: true, output: { dir: join(cache, '.output') } });
  });

  it('answers a path with its file, its index.html, else 200.html, and nothing outside the folder', () => {
    const pub = join(dir, 'public');
    mkdirSync(join(pub, '_nuxt'), { recursive: true });
    mkdirSync(join(pub, 'about'));
    for (const file of [
      '200.html',
      'index.html',
      'about/index.html',
      '_nuxt/a.js',
    ])
      writeFileSync(join(pub, file), '');

    expect(staticFile(pub, '/')).toBe(join(pub, 'index.html'));
    expect(staticFile(pub, '/_nuxt/a.js')).toBe(join(pub, '_nuxt/a.js'));
    expect(staticFile(pub, '/about')).toBe(join(pub, 'about/index.html'));
    expect(staticFile(pub, '/reset-password/abc')).toBe(join(pub, '200.html'));
    expect(staticFile(pub, '/../package.json')).toBeUndefined();
    expect(staticFile(pub, '/%2e%2e/package.json')).toBeUndefined();
    expect(staticFile(pub, '/%E0%A4%A')).toBeUndefined();
  });
});

describe('test:projects', { timeout: 30_000 }, () => {
  const git = (cwd: string, ...args: string[]) =>
    execFileSync(
      'git',
      [
        '-c',
        'user.name=Test',
        '-c',
        'user.email=test@example.com',
        '-c',
        'init.defaultBranch=main',
        '-c',
        'commit.gpgsign=false',
        '-c',
        'core.hooksPath=/dev/null',
        ...args,
      ],
      { cwd, encoding: 'utf8', stdio: 'pipe' },
    );

  /** A checkout of `name` beside the script, with `origin` a bare clone of it */
  function project(name: string, scripts: Record<string, string>) {
    const checkout = join(dir, name);
    mkdirSync(checkout);
    git(checkout, 'init', '-q');
    writeJson(join(checkout, 'package.json'), { name, scripts });
    git(checkout, 'add', '.');
    git(checkout, 'commit', '-qm', 'one');
    git(dir, 'clone', '-q', '--bare', checkout, `${name}.git`);
    git(checkout, 'remote', 'add', 'origin', join(dir, `${name}.git`));
    git(checkout, 'fetch', '-q', 'origin');
    git(checkout, 'branch', '-q', '-u', 'origin/main');
    return checkout;
  }

  const suite = { 'test:layer': 'exit 0' };

  function writeLayer(names: string[]) {
    const script = join(dir, 'ui/test/projects.mjs');
    mkdirSync(join(dir, 'ui/test'), { recursive: true });
    writeFileSync(script, readFileSync(join(root, 'test/projects.mjs')));
    writeJson(
      join(dir, 'ui/test/projects.json'),
      names.map((folder) => ({ folder })),
    );
    return script;
  }

  /** The layer as a checkout level with origin/main, then with `files` changed */
  function layerWith(names: string[], files: Record<string, string>) {
    const ui = join(dir, 'ui');
    writeLayer(names);
    writeJson(join(ui, 'package.json'), { version: '1.0.0', scripts: {} });
    git(ui, 'init', '-q');
    git(ui, 'add', '.');
    git(ui, 'commit', '-qm', 'one');
    git(ui, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
    for (const [file, text] of Object.entries(files)) {
      mkdirSync(join(ui, file, '..'), { recursive: true });
      writeFileSync(join(ui, file), text);
    }
  }

  function runProjects(names: string[], ...args: string[]) {
    const script = writeLayer(names);
    try {
      // git names worktrees by their real path, /private/var/… on macOS
      const stdout = execFileSync(
        'node',
        [script, ...args, realpathSync(dir)],
        {
          encoding: 'utf8',
          stdio: 'pipe',
        },
      );
      return { status: 0, stdout };
    } catch (error) {
      const { status, stdout } = error as { status: number; stdout: string };
      return { status, stdout };
    }
  }

  it('fails on a project that is not checked out, and names it', () => {
    project('one', suite);

    const { status, stdout } = runProjects(['one', 'two']);

    expect(status).toBe(1);
    expect(stdout).toMatch(/^ {2}two: not checked out$/m);
  });

  it('fails on a project without a test:layer script, and names it', () => {
    project('one', suite);
    project('two', { 'test:browser': 'exit 0' });

    const { status, stdout } = runProjects(['one', 'two'], '--skip-browser');

    expect(status).toBe(1);
    expect(stdout).toMatch(/^ {2}two \(main\): no suite$/m);
  });

  it('passes over a project named with --skip, and says so', () => {
    project('one', suite);

    const { status, stdout } = runProjects(['one', 'two'], '--skip', 'two');

    expect(status).toBe(0);
    expect(stdout).toMatch(/^two +test:layer: skipped \(--skip\)/m);
  });

  it('refuses --skip with a project the list does not name', () => {
    project('one', suite);

    expect(runProjects(['one'], '--skip', 'three').status).toBe(2);
  });

  const both = { 'test:layer': 'exit 0', 'test:browser': 'exit 0' };
  const manifest = (version: string, more = {}) =>
    JSON.stringify({ version, scripts: {}, ...more });

  it('leaves the browser suites out when only what no project loads differs from origin/main', () => {
    project('one', both);
    layerWith(['one'], {
      'package.json': manifest('1.0.1'),
      '.playground/pages/changelog.vue': '<template />',
      'MIGRATION.md': '# Upgrading',
      'plugins/cardan/skills/release/SKILL.md': 'Release',
    });

    const { status, stdout } = runProjects(['one']);

    expect(status).toBe(0);
    expect(stdout).toMatch(
      /^one \(main\) +test:layer: passed +test:browser: skipped \(layer unchanged\)/m,
    );
    expect(stdout).toMatch(/^Browser suites left out: .*--browser runs them/m);
  });

  it.each([
    ['a component', { 'app/components/Button.vue': '<template />' }],
    [
      'a dependency',
      { 'package.json': manifest('1.0.0', { dependencies: {} }) },
    ],
    ['nothing, as on main', {}],
  ])('runs the browser suites when %s differs from origin/main', (_, files) => {
    project('one', both);
    layerWith(['one'], files);

    expect(runProjects(['one']).stdout).toMatch(
      /^one \(main\) +test:layer: passed +test:browser: passed/m,
    );
  });

  it('with --browser, runs the browser suites whatever changed', () => {
    project('one', both);
    layerWith(['one'], { 'MIGRATION.md': '# Upgrading' });

    expect(runProjects(['one'], '--browser').stdout).toMatch(
      /^one \(main\) +test:layer: passed +test:browser: passed/m,
    );
  });

  it('fetches each checkout once, worktrees included, and says how far each tested branch is behind', () => {
    const one = project('one', suite);
    const other = join(dir, 'other');
    git(dir, 'clone', '-q', join(dir, 'one.git'), other);
    git(other, 'commit', '-q', '--allow-empty', '-m', 'two');
    git(other, 'push', '-q', 'origin', 'main');
    git(
      one,
      'worktree',
      'add',
      '-q',
      '-b',
      'feature',
      join(dir, 'one-feature'),
    );
    writeFileSync(join(dir, 'one-feature/feature.txt'), '');
    git(join(dir, 'one-feature'), 'add', '.');
    git(join(dir, 'one-feature'), 'commit', '-qm', 'feature');

    const { status, stdout } = runProjects(['one']);

    expect(status).toBe(0);
    expect(stdout.match(/git fetch origin/g)).toHaveLength(1);
    expect(stdout).toMatch(/^one \(main\) .* 1 behind origin\/main$/m);
    expect(stdout).toMatch(/^one \(feature, worktree\) .* no upstream$/m);
  });

  it('with --branch, tests the fetched branch and switches back', () => {
    const one = project('one', suite);
    const other = join(dir, 'other');
    git(dir, 'clone', '-q', join(dir, 'one.git'), other);
    git(other, 'switch', '-qc', 'waiting');
    writeFileSync(join(other, 'waiting.txt'), '');
    git(other, 'add', '.');
    git(other, 'commit', '-qm', 'waiting');
    git(other, 'push', '-q', 'origin', 'waiting');

    const { status, stdout } = runProjects(['one'], '--branch', 'waiting');

    expect(status).toBe(0);
    expect(stdout).toMatch(
      /^one \(waiting\) +test:layer: passed .* 0 behind origin\/waiting$/m,
    );
    expect(git(one, 'branch', '--show-current').trim()).toBe('main');
  });

  it('with --branch, tests the branch in the worktree that holds it, wherever that is', () => {
    const one = project('one', suite);
    const nested = join(one, '.claude/worktrees/rules');
    git(one, 'worktree', 'add', '-q', '-b', 'waiting', nested);
    writeFileSync(join(nested, 'waiting.txt'), '');
    git(nested, 'add', '.');
    git(nested, 'commit', '-qm', 'waiting');

    const { status, stdout } = runProjects(['one'], '--branch', 'waiting');

    expect(status).toBe(0);
    expect(stdout).toMatch(/^one \(waiting, worktree\) +test:layer: passed/m);
    expect(stdout).not.toMatch(/^ {2}one: .*waiting/m);
    expect(git(one, 'branch', '--show-current').trim()).toBe('main');
  });

  it('reports a failed fetch and tests what it has', () => {
    const one = project('one', suite);
    rmSync(join(dir, 'one.git'), { recursive: true });

    const { status, stdout } = runProjects(['one']);

    expect(status).toBe(0);
    expect(stdout).toMatch(/git fetch failed/);
    expect(stdout).toMatch(
      /^one \(main\) +test:layer: passed .* 0 behind origin\/main \(fetch failed\)$/m,
    );
    expect(git(one, 'branch', '--show-current').trim()).toBe('main');
  });
});

describe('test:browser', { timeout: 30_000 }, () => {
  const git = (...args: string[]) =>
    execFileSync(
      'git',
      ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...args],
      { cwd: dir, stdio: 'pipe' },
    );
  let runs: string;

  /** A checkout with the script, and a Playwright that notes its arguments and exits with `$PLAYWRIGHT_EXIT` */
  beforeEach(() => {
    runs = `${dir}-runs`;
    writeFileSync(runs, '');
    mkdirSync(join(dir, 'test/browser'), { recursive: true });
    writeFileSync(
      join(dir, 'test/browser/run.mjs'),
      readFileSync(join(root, 'test/browser/run.mjs')),
    );
    writeJson(join(dir, 'package.json'), { version: '1.0.0' });
    writeFileSync(join(dir, '.gitignore'), 'node_modules\n');
    writeFileSync(join(dir, 'app.vue'), '<template />');
    mkdirSync(join(dir, 'node_modules/.bin'), { recursive: true });
    const playwright = join(dir, 'node_modules/.bin/playwright');
    writeFileSync(
      playwright,
      `#!/bin/sh\necho "$*" >> "${runs}"\nexit \${PLAYWRIGHT_EXIT:-0}\n`,
    );
    chmodSync(playwright, 0o755);
    git('init', '-q');
    git('add', '.');
    git('commit', '-qm', 'one');
  });
  afterEach(() => rmSync(runs, { force: true }));

  function testBrowser(args: string[] = [], env: Record<string, string> = {}) {
    const clean = { ...process.env };
    delete clean.REUSE_SERVER;
    delete clean.PLAYGROUND_OUTPUT;
    return spawnSync('node', [join(dir, 'test/browser/run.mjs'), ...args], {
      env: { ...clean, ...env },
      encoding: 'utf8',
    });
  }
  const ran = () => readFileSync(runs, 'utf8').split('\n').filter(Boolean);

  it('with --if-changed, skips the suite that passed in full on the same code, and says so', () => {
    expect(testBrowser().status).toBe(0);
    const again = testBrowser(['--if-changed']);

    expect(again.status).toBe(0);
    expect(again.stdout).toMatch(
      /^test:browser: skipped \(--if-changed\), the full suite passed on this code at /,
    );
    expect(ran()).toEqual(['test -c test/browser']);
  });

  it('runs it again without --if-changed', () => {
    testBrowser();
    testBrowser();
    expect(ran()).toHaveLength(2);
  });

  const changelog = (entries: string, lead = 'Release notes') =>
    writeFileSync(
      join(dir, '.playground/pages/changelog.vue'),
      `<template>\n  <p>${lead}</p>\n${entries}</template>\n`,
    );
  const entry = (version: string) =>
    `  <ChangelogEntry v="${version}">Fix</ChangelogEntry>\n`;

  it('skips it after a release: a new version, changelog entry and Markdown, and the Claude Code setup', () => {
    mkdirSync(join(dir, '.playground/pages'), { recursive: true });
    changelog(entry('1.0.0'));
    testBrowser();
    writeJson(join(dir, 'package.json'), { version: '1.0.1' });
    changelog(entry('1.0.1') + entry('1.0.0'));
    writeFileSync(join(dir, 'MIGRATION.md'), '# Upgrading');
    writeJson(join(dir, 'plugins/cardan/hooks/hooks.json'), {});
    git('add', '.');
    git('commit', '-qm', 'Release');

    testBrowser(['--if-changed']);
    expect(ran()).toHaveLength(1);
  });

  it.each([
    [
      'a file changed, uncommitted',
      () => writeFileSync(join(dir, 'app.vue'), '<template><p /></template>'),
    ],
    ['a file was added', () => writeFileSync(join(dir, 'new.spec.ts'), '')],
    [
      'the README the playground shows changed',
      () => writeFileSync(join(dir, 'README.md'), '# Cardan UI'),
    ],
    [
      'package.json changed beyond its version',
      () =>
        writeJson(join(dir, 'package.json'), {
          version: '1.0.0',
          dependencies: {},
        }),
    ],
    [
      'the changelog page changed outside its entries',
      () => changelog(entry('1.0.0'), 'Other'),
    ],
  ])('runs it again once %s', (_, change) => {
    mkdirSync(join(dir, '.playground/pages'), { recursive: true });
    changelog(entry('1.0.0'));
    testBrowser();
    change();

    testBrowser(['--if-changed']);
    expect(ran()).toHaveLength(2);
  });

  it.each([
    ['failed', [], { PLAYWRIGHT_EXIT: '1' }],
    ['ran one spec', ['button.spec.ts'], {}],
    ['used a server of your own', [], { REUSE_SERVER: '1' }],
  ])('does not count a run that %s', (_, args, env) => {
    testBrowser(args, env);

    testBrowser(['--if-changed']);
    expect(ran()).toHaveLength(2);
  });

  it('passes its arguments and the exit code on', () => {
    const run = testBrowser(['button.spec.ts', '-g', 'focus'], {
      PLAYWRIGHT_EXIT: '1',
    });

    expect(run.status).toBe(1);
    expect(ran()).toEqual(['test -c test/browser button.spec.ts -g focus']);
  });
});

describe('the tripwire runner', () => {
  const entry = {
    name: 'a workaround',
    package: 'some-lib',
    checked: '1.2',
    where: 'app/x.ts',
    check: 'whether it is fixed',
  };

  it('passes while the installed version is the checked major.minor', () => {
    writeJson(join(dir, 'node_modules/some-lib/package.json'), {
      version: '1.2.9',
    });
    const { found, expected } = readTripwire(dir, entry);
    expect(found).toBe(expected);
  });

  it("fails once the project's installed version leaves it, and says what to re-check", () => {
    writeJson(join(dir, 'node_modules/some-lib/package.json'), {
      version: '1.3.0',
    });
    const { found, expected, message } = readTripwire(dir, entry);
    expect(found).not.toBe(expected);
    expect(message).toBe(
      'some-lib is now 1.3.0: re-check app/x.ts (whether it is fixed), then remove the workaround or update this entry.',
    );
  });

  it('reads `checked` as the range a parent package declares', () => {
    writeJson(join(dir, 'node_modules/parent-lib/package.json'), {
      version: '7.0.0',
      dependencies: { 'some-lib': '^15.0.0' },
    });
    const { found, expected } = readTripwire(dir, {
      ...entry,
      parent: 'parent-lib',
      checked: '^14.0.0',
    });
    expect([found, expected]).toEqual(['^15.0.0', '^14.0.0']);
  });

  it('says what to re-check when the package is not installed', () => {
    const { found, expected, message } = readTripwire(dir, entry);
    expect(found).not.toBe(expected);
    expect(message).toBe(
      'some-lib is not installed: re-check app/x.ts (whether it is fixed), then remove the workaround or update this entry.',
    );
  });

  it('says what to re-check when the parent no longer depends on the package, or is not installed', () => {
    const withParent = { ...entry, parent: 'parent-lib', checked: '^14.0.0' };
    expect(readTripwire(dir, withParent).message).toMatch(
      /^parent-lib is not installed: re-check app\/x\.ts/,
    );

    writeJson(join(dir, 'node_modules/parent-lib/package.json'), {
      version: '8.0.0',
      dependencies: {},
    });
    const { found, expected, message } = readTripwire(dir, withParent);
    expect(found).not.toBe(expected);
    expect(message).toMatch(
      /^some-lib is no longer a dependency of parent-lib: re-check app\/x\.ts/,
    );
  });
});

// This file has no mockNuxtImport line of its own: test/api-setup.ts mocks
// the client for every test
describe('the vitest API fake', () => {
  it("is the app's Sanctum client, answering the routes a test names", async () => {
    api({ 'GET /api/things': ({ query }) => ({ data: [query] }) });

    expect(useSanctumClient()).toBe(client);
    await expect(
      useSanctumClient()('/api/things/', { query: { page: 2 } }),
    ).resolves.toEqual({ data: [{ page: 2 }] });
    expect(requests('GET /api/things')).toEqual([{ query: { page: 2 } }]);
    expect(requests()).toEqual(['GET /api/things']);
  });

  it('refuses a request to any other route and keeps it for the check after the test', async () => {
    api({});

    await expect(
      useSanctumClient()('/api/other', { method: 'post' }),
    ).rejects.toThrow('No route for POST /api/other');

    // What test/api-setup.ts finds after the test, and fails it on; taken
    // here so this test passes
    expect(resetApi()).toEqual(['POST /api/other']);
  });

  // Fails in test/api-setup.ts's afterEach, before `fails` applies; no
  // assertion of its own, which would count as the expected failure too
  it.fails('fails a test that leaves a request unanswered', async () => {
    api({});
    await useSanctumClient()('/api/other').catch(() => {});
  });

  it("answers the auth layer's identity request as a guest", async () => {
    await expect(useSanctumClient().raw('/api/user')).resolves.toMatchObject({
      ok: false,
      status: 401,
    });
  });

  it('answers the same routes through `client.raw`, as a response', async () => {
    api({
      'GET /api/user': () => ({ data: { id: 1 } }),
      'GET /api/invitations/7': () => {
        throw fetchError(410, { message: 'Expired' });
      },
    });
    const { raw } = useSanctumClient();

    await expect(raw('/api/user')).resolves.toEqual({
      ok: true,
      status: 200,
      _data: { data: { id: 1 } },
    });
    await expect(
      raw('/api/invitations/7', { ignoreResponseError: true }),
    ).resolves.toEqual({
      ok: false,
      status: 410,
      _data: { message: 'Expired' },
    });
    await expect(raw('/api/invitations/7')).rejects.toMatchObject({
      status: 410,
    });
    expect(requests()).toEqual([
      'GET /api/user',
      'GET /api/invitations/7',
      'GET /api/invitations/7',
    ]);
  });

  it('refuses `client.raw` to any other address than the identity request', async () => {
    await expect(
      useSanctumClient().raw('/api/invitations/7', {
        ignoreResponseError: true,
      }),
    ).rejects.toThrow('No route for GET /api/invitations/7');

    expect(resetApi()).toEqual(['GET /api/invitations/7']);
  });

  it('refuses a route key no request can match', () => {
    for (const key of ['get /api/user', 'GET /api/user/', 'GET', 'GET  /api']) {
      expect(() => api({ [key]: () => ({}) }), key).toThrow(
        `Route "${key}" never matches`,
      );
    }
  });

  it('takes the address as the app passes it, a query included', async () => {
    api({
      'GET /': () => 'home',
      'GET /api/audits?page=2': () => 'page 2',
    });

    await expect(useSanctumClient()('/')).resolves.toBe('home');
    await expect(useSanctumClient()('/api/audits?page=2')).resolves.toBe(
      'page 2',
    );
  });

  it("loads the identity through `client.raw`, as the auth layer's plugin does", async () => {
    const user = useSanctumUser();
    user.value = null;
    api({ 'GET /api/user': () => ({ data: { id: 1 } }) });

    try {
      await loadIdentity();

      expect(user.value).toEqual({ data: { id: 1 } });
      expect(requests()).toEqual(['GET /api/user']);
    } finally {
      user.value = null;
    }
  });
});

// test/console-setup.ts guards every test of the layer
describe('the vitest console guard', () => {
  // Fails in test/console-setup.ts's afterEach, before `fails` applies
  it.fails('fails a test that writes to console.error', () => {
    console.error('Something broke');
  });

  it.fails('fails a test that warns', () => {
    console.warn('Something is off');
  });

  it.fails('fails a test in which Vue warns', async () => {
    const NeedsLabel = defineComponent({
      props: { label: { type: String, required: true } },
      render: () => null,
    });
    await mountSuspended(NeedsLabel);
  });

  it('lets a test name the message it expects, and keeps it off the output', () => {
    expectConsole('warn', /has create-option and server-search/);
    console.warn('[ComboBox] "Topping" has create-option and server-search');
  });

  it.fails('fails a test whose expected message never came', () => {
    expectConsole('error', /Something broke/);
  });

  it.fails('fails on a named message that came more often than said', () => {
    expectConsole('warn', /Something is off/, 1);
    console.warn('Something is off');
    console.warn('Something is off');
  });

  it.fails('fails on a message other than the one named', () => {
    expectConsole('warn', /Something is off/);
    console.warn('Something else');
  });

  it("leaves a method the test spied on itself to the test's own assertions", () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    console.warn('Something is off');
    expect(warn).toHaveBeenCalledOnce();
  });

  it('refuses expectConsole() where no guard is installed', () => {
    expect(resetConsole()).toEqual([]);
    expect(() => expectConsole('warn', /x/)).toThrow('needs the console guard');
    // For test/console-setup.ts's afterEach
    installConsoleGuard();
  });
});
