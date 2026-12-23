// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { buildNuxt, loadNuxt } from 'nuxt/kit';
import {
  checkNames,
  describeNames,
  registeredNames,
  type ComponentDir,
} from './names';

const root = resolve(__dirname, '..');
const scratch: string[] = [];
afterAll(() => {
  for (const dir of scratch) rmSync(dir, { recursive: true, force: true });
});

function project(files: Record<string, string>, parent = tmpdir()) {
  mkdirSync(parent, { recursive: true });
  const dir = mkdtempSync(join(parent, 'cardan-names-'));
  scratch.push(dir);
  mkdirSync(join(dir, 'app'));
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), content);
  }
  return dir;
}

const VUE = '<template><div /></template>\n';

async function failure(
  files: Record<string, string>,
  componentDirs?: ComponentDir[],
) {
  const dir = project(files);
  const result = await checkNames({ root: dir, componentDirs });
  return describeNames(result, dir)
    .split(`${relative(dir, root)}/`)
    .join('');
}

describe('the name check', () => {
  it.each([
    [
      'a component',
      'app/components/Table.vue',
      VUE,
      'component Table',
      'app/components/Table.vue',
    ],
    [
      'a component in a folder',
      'app/components/page/Header.vue',
      VUE,
      'component PageHeader',
      'app/components/PageHeader.vue',
    ],
    [
      'a composable',
      'app/composables/useSessionTimeout.ts',
      'export const useSessionTimeout = () => {};\n',
      'auto-import useSessionTimeout',
      'auth/app/composables/useSessionTimeout.ts',
    ],
    [
      'a util',
      'app/utils/files.ts',
      'export function saveBlob() {}\n',
      'auto-import saveBlob',
      'app/utils/file.ts',
    ],
    [
      'a util in shared/',
      'shared/utils/files.ts',
      'const save = () => {};\nexport { save as saveBlob };\n',
      'auto-import saveBlob',
      'app/utils/file.ts',
    ],
  ])('fails on %s', async (_, file, content, named, layer) => {
    expect(await failure({ [file]: content })).toBe(
      `${named}: ${file} replaces the layer's ${layer}\n` +
        "Delete the project's own when it does the same as the layer's, rename it when it does not.",
    );
  });

  it('passes names of its own, a type of a layer name included', async () => {
    expect(
      await failure({
        // `OrganizationTable`, not `Table`
        'app/components/organization/Table.vue': VUE,
        'app/utils/own.ts':
          'export const own = 1;\nexport type saveBlob = string;\n',
      }),
    ).toBe('');
  });

  it('takes a folder of components that the project registers without its path', async () => {
    const files = { 'app/components/content/Prose.vue': VUE };

    expect(await failure(files)).toBe('');
    expect(
      await failure(files, [{ path: 'components/content', pathPrefix: false }]),
    ).toContain('component Prose: app/components/content/Prose.vue');
  });

  it('refuses a folder without app/', async () => {
    await expect(checkNames({ root: join(root, 'test') })).rejects.toThrow(
      'No app folder',
    );
  });
});

/** What `nuxt prepare` registers from the files under the folders */
async function nuxtNames(cwd: string, folders: string[]) {
  let components: { pascalName: string; filePath: string }[] = [];
  let context:
    | {
        getImports: () => Promise<
          { name: string; as?: string; from: string; type?: boolean }[]
        >;
      }
    | undefined;
  const nuxt = await loadNuxt({
    cwd,
    dev: false,
    overrides: {
      // Private: as `nuxt prepare`, which resolves the app and bundles nothing
      _prepare: true,
      buildDir: join(root, 'node_modules/.cache/cardan-ui-names'),
      hooks: {
        'components:extend': (found) => {
          components = found;
        },
        'imports:context': (imports) => {
          context = imports;
        },
      },
    },
  });
  await buildNuxt(nuxt);
  const imports = await context!.getImports();
  await nuxt.close();

  const own = (file: string) =>
    folders.some((folder) =>
      ['app', 'shared'].some((dir) => file.startsWith(join(folder, dir, '/'))),
    );
  return {
    components: components
      .filter(({ filePath }) => own(filePath))
      .map(({ pascalName }) => pascalName)
      .sort(),
    imports: imports
      .filter(({ from, type }) => !type && own(from))
      .map((entry) => entry.as ?? entry.name)
      .sort(),
  };
}

async function ourNames(folders: string[], componentDirs?: ComponentDir[]) {
  const found = await Promise.all(
    folders.map((folder) => registeredNames({ root: folder, componentDirs })),
  );
  return {
    components: found
      .flatMap(({ components }) => [...components.keys()])
      .sort(),
    imports: found.flatMap(({ imports }) => [...imports.keys()]).sort(),
  };
}

describe('the names, beside what Nuxt registers', { timeout: 60_000 }, () => {
  it('are those of the base layer and the auth layer', async () => {
    const layers = [root, join(root, 'auth')];
    const ours = await ourNames(layers);

    expect(ours).toEqual(await nuxtNames(join(root, '.playground'), layers));
    expect(ours.components).toContain('MarkdownPreview');
    expect(ours.imports).toContain('useSessionTimeout');
  });

  it('follow its rules for a file the layers have none like', async () => {
    const value = (name: string) => `export const ${name} = 1;\n`;
    // Inside the checkout, where Nuxt resolves; `content` as @nuxt/content registers it
    const dir = project(
      {
        'nuxt.config.ts': `import { fileURLToPath } from 'node:url';
export default {
  hooks: {
    'components:dirs'(dirs) {
      const path = fileURLToPath(new URL('app/components/content', import.meta.url));
      dirs.unshift({ path, pathPrefix: false, prefix: '' });
    },
  },
};
`,
        ...Object.fromEntries(
          [
            'organization/Tabs',
            'page/PageHeader',
            'form/field/FormField',
            'base/button/Button',
            'search-box/index',
            'Map.client',
            'Chart.server',
            'Plain.global',
            'global/Everywhere',
            'islands/Island',
            '(group)/Grouped',
            'content/ProseA',
            '-Ignored',
          ].map((name) => [`app/components/${name}.vue`, VUE]),
        ),
        'app/composables/use-kebab.ts': 'export default () => 1;\n',
        'app/composables/useFolder/index.ts': 'export default () => 1;\n',
        'app/composables/useFolder/other.ts': value('notScanned'),
        'app/composables/useTop.test.ts': value('notTested'),
        'app/utils/barrel.ts': "export * from './parts/part';\n",
        'app/utils/parts/part.ts': `${value('fromPart')}export type Part = 1;\n`,
        'app/utils/renamed.ts':
          'const a = 1;\nexport { a as renamed };\nexport class Kept {}\n',
        'app/types/kinds.ts': `export enum Kind { A }\nexport interface Shape {}\n`,
        'shared/utils/shared.ts': value('fromShared'),
      },
      join(root, 'node_modules/.cache'),
    );

    const ours = await ourNames(
      [dir],
      [{ path: 'components/content', pathPrefix: false }],
    );

    expect(ours).toEqual(await nuxtNames(dir, [dir]));
    expect(ours.components).toContain('OrganizationTabs');
    expect(ours.imports).toContain('fromPart');
  });
});
