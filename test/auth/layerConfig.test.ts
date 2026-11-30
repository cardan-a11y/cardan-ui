// @vitest-environment node
import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import { buildNuxt, loadNuxt } from 'nuxt/kit';
import { compileScript, parse } from 'vue/compiler-sfc';
import type { NuxtApp, NuxtOptions } from 'nuxt/schema';
import { bundledIcons } from '../../app/utils/icons';
import { expectConsole } from '../console';

const root = resolve(__dirname, '../..');
const authLayer = resolve(root, 'auth');

type Resolved = {
  options: NuxtOptions;
  app: NuxtApp;
  modules: string[];
  /** Injects the auto-imports into a file's code, as the build does */
  injectImports: (code: string, id: string) => Promise<string>;
};

/**
 * Loads a fixture app as `nuxt prepare` does: the merged config and the
 * resolved app (plugins, middleware), without a bundle.
 */
// @nuxt/icon 2.6.2 calls devtools-kit's deprecated `addCustomTab`, which
// warns once per process; drop this once @nuxt/icon no longer does
let firstLoad = true;

async function resolveFixture(
  fixture: string,
  apiUrl?: string,
): Promise<Resolved> {
  if (firstLoad) expectConsole('warn', /`addCustomTab` is deprecated/);
  firstLoad = false;
  const saved = process.env.NUXT_PUBLIC_SANCTUM_BASE_URL;
  setApiUrl(apiUrl);

  try {
    let imports:
      | {
          injectImports: (
            code: string,
            id: string,
          ) => Promise<{ code: string }>;
        }
      | undefined;
    const nuxt = await loadNuxt({
      cwd: resolve(root, 'test/fixtures', fixture),
      dev: false,
      overrides: {
        _prepare: true,
        buildDir: resolve(
          root,
          'node_modules/.cache/cardan-ui-auth-app',
          fixture,
        ),
        hooks: {
          'imports:context': (context) => {
            imports = context;
          },
        },
      },
    });
    await buildNuxt(nuxt);
    const resolved = {
      options: nuxt.options,
      app: nuxt.apps.default!,
      modules: nuxt.options._installedModules.map(
        (module) => module.meta?.name ?? '',
      ),
      injectImports: async (code: string, id: string) =>
        (await imports!.injectImports(code, id)).code,
    };
    await nuxt.close();
    return resolved;
  } finally {
    setApiUrl(saved);
  }
}

function setApiUrl(url: string | undefined) {
  if (url === undefined) delete process.env.NUXT_PUBLIC_SANCTUM_BASE_URL;
  else process.env.NUXT_PUBLIC_SANCTUM_BASE_URL = url;
}

/** The global middleware in the order the router runs it */
const globalMiddleware = (app: NuxtApp) =>
  app.middleware.filter((entry) => entry.global);

const inAuthLayer = (path: string) => path.startsWith(`${authLayer}/`);

describe('auth layer configuration', { timeout: 60_000 }, () => {
  it("sets the Sanctum defaults, and an app's own value wins", async () => {
    const { options } = await resolveFixture('auth-app');

    expect(options.runtimeConfig.public.sanctum).toMatchObject({
      baseUrl: 'https://api.example.com',
      endpoints: {
        csrf: '/sanctum/csrf-cookie',
        login: '/api/login',
        logout: '/api/logout',
      },
      client: { initialRequest: false },
      redirect: {
        keepRequestedRoute: true,
        onAuthOnly: '/login',
        onLogout: '/login',
      },
      globalMiddleware: {
        enabled: true,
        prepend: false,
        allow404WithoutAuth: true,
      },
    });
  });

  // The only test of the base layer's config as a project gets it
  it("brings the base layer's config and its optimize-deps module", async () => {
    const { options, modules } = await resolveFixture('auth-app');
    // The modules' keys, which NuxtOptions does not type here
    const { icon, image, fonts } = options as NuxtOptions &
      Record<'icon' | 'image' | 'fonts', unknown>;

    expect(icon).toMatchObject({
      fallbackToApi: 'server-only',
      clientBundle: { icons: bundledIcons, scan: true, sizeLimitKb: 256 },
    });
    // Spread from a Record in nuxt.config.ts: no typecheck sees a typo
    expect(image).toMatchObject({
      domains: ['i.ytimg.com', 'i.vimeocdn.com'],
    });
    expect(fonts).toMatchObject({
      families: expect.arrayContaining([
        expect.objectContaining({ name: 'Hanken Grotesk' }),
      ]),
    });

    // Registered from the layer's modules/ folder, not by nuxt.config.ts
    expect(modules).toContain('@cardan/ui:optimize-deps');
    // Its list is for development only, and this is a build
    expect(options.vite.optimizeDeps?.include).toBeUndefined();
  });

  it('installs nuxt-auth-sanctum once when the app lists it too', async () => {
    const { modules, app } = await resolveFixture('auth-app');

    expect(modules.filter((name) => name === 'nuxt-auth-sanctum')).toHaveLength(
      1,
    );
    expect(
      app.middleware.filter((entry) => entry.name === 'sanctum:auth:global'),
    ).toHaveLength(1);
  });

  it('preconnects to the API with NUXT_PUBLIC_SANCTUM_BASE_URL, and not without', async () => {
    const preconnect = (options: NuxtOptions) =>
      (options.app.head.link ?? []).filter((link) => link.rel === 'preconnect');

    const without = await resolveFixture('auth-app');
    const set = await resolveFixture('auth-app', 'https://api.example.com');

    expect(preconnect(without.options)).toEqual([]);
    expect(preconnect(set.options)).toEqual([
      { rel: 'preconnect', href: 'https://api.example.com' },
    ]);
  });

  it("puts the identity first among the layer's middleware, and the module's after them", async () => {
    const { app } = await resolveFixture('auth-app');
    const order = globalMiddleware(app).map((entry) => entry.path);

    const identity = resolve(authLayer, 'app/middleware/00.identity.global.ts');
    const layer = order.filter(inAuthLayer);
    expect(layer[0]).toBe(identity);
    expect(layer.length).toBeGreaterThan(1);

    const sanctum = globalMiddleware(app).findIndex(
      (entry) => entry.name === 'sanctum:auth:global',
    );
    expect(sanctum).toBeGreaterThan(order.lastIndexOf(layer.at(-1)!));
  });

  it("replaces the layer's identity middleware with an app's own, at the app's place", async () => {
    const { app } = await resolveFixture('auth-app-own-identity');
    const order = globalMiddleware(app).map((entry) => entry.path);

    const own = resolve(
      root,
      'test/fixtures/auth-app-own-identity/app/middleware/00.identity.global.ts',
    );
    expect(order).toContain(own);
    expect(order).not.toContain(
      resolve(authLayer, 'app/middleware/00.identity.global.ts'),
    );

    const lastOfLayer = order.findLastIndex(inAuthLayer);
    expect(lastOfLayer).toBeGreaterThan(-1);
    expect(order.indexOf(own)).toBeGreaterThan(lastOfLayer);
  });

  it("calls its own code, never an app's file of the same name", async () => {
    const fixture = 'auth-app-own-composables';
    const { injectImports } = await resolveFixture(fixture);
    const appDir = resolve(root, 'test/fixtures', fixture, 'app');
    const files = (
      await Promise.all(
        ['app', 'auth/app'].map(async (dir) =>
          (await readdir(resolve(root, dir), { recursive: true }))
            .filter((file) => /\.(ts|vue)$/.test(file))
            .map((file) => resolve(root, dir, file)),
        ),
      )
    ).flat();

    // A component as the build hands it on: its script with the template compiled in
    const scriptOf = (file: string, source: string) =>
      file.endsWith('.vue')
        ? compileScript(parse(source, { filename: file }).descriptor, {
            id: file,
            inlineTemplate: true,
          }).content
        : source;

    const fromTheApp: string[] = [];
    for (const file of files) {
      const source = scriptOf(file, await readFile(file, 'utf8'));
      // The compiled script is TypeScript: unimport passes a `.vue` id over
      const code = await injectImports(source, `${file}.ts`);
      if (code.includes(appDir)) fromTheApp.push(file.slice(root.length + 1));
    }

    expect(
      await injectImports('useSessionTimeout()', resolve(root, 'probe.ts')),
      'the fixture shadows the name',
    ).toContain(appDir);
    expect(files.length).toBeGreaterThan(50);
    expect(fromTheApp).toEqual([]);
  });
});
