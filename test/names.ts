import { existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, extname, join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** A folder of components that Nuxt registers otherwise than by default, relative to `app/` */
export type ComponentDir = {
  path: string;
  pathPrefix?: boolean;
  prefix?: string;
};

export type NameCheckOptions = {
  /** The project's folder, with `app/` and `shared/` */
  root: string;
  /**
   * The project's `components` entries with options of their own; `components/content`
   * of @nuxt/content is `{ path: 'components/content', pathPrefix: false }`
   */
  componentDirs?: ComponentDir[];
};

/** Name to file, as Nuxt registers them for one folder with `app/` */
export type RegisteredNames = {
  components: Map<string, string>;
  /** The values of composables, utils, types and their `shared/` folders */
  imports: Map<string, string>;
};

export type ReplacedName = {
  kind: 'component' | 'auto-import';
  name: string;
  project: string;
  layer: string;
};

export type NameCheckResult = { replaced: ReplacedName[] };

const checkout = join(dirname(fileURLToPath(import.meta.url)), '..');

// The unimport and scule of this checkout's Nuxt; a project's build may run other versions
async function fromNuxt<T>(name: string): Promise<T> {
  const nuxt = createRequire(import.meta.url).resolve('nuxt/package.json');
  return import(pathToFileURL(createRequire(nuxt).resolve(name)).href);
}

type Unimport = {
  scanDirExports: (
    dirs: string[],
    options: { fileFilter: (file: string) => boolean },
  ) => Promise<{ name: string; as?: string; from: string; type?: boolean }[]>;
};

type Scule = {
  splitByCase: (text: string) => string[];
  pascalCase: (parts: string[]) => string;
};

/** What Nuxt ignores in both kinds of folder */
const IGNORED = /^-|\.(test|spec|stories)\.|\.d\.[mc]?ts$/;

// Nuxt exports no naming function, and loadNuxt() would run every module of the project: this
// check is plain Node, without a build. test/names.test.ts pins the copy to what Nuxt registers
function nameSegments(
  splitByCase: Scule['splitByCase'],
  fileName: string,
  prefixParts: string[],
) {
  const fileParts = splitByCase(fileName);
  const content = fileParts.join('/').toLowerCase();
  const prefixes = prefixParts.filter((part) => !/^\(.*\)$/.test(part.trim()));
  const parts = prefixes.flatMap((prefix) => splitByCase(prefix));
  const suffix: string[] = [];
  for (let index = prefixes.length - 1; index >= 0; index--) {
    const prefix = prefixes[index]!;
    suffix.unshift(...splitByCase(prefix).map((part) => part.toLowerCase()));
    const matched = suffix.join('/');
    if (
      content === matched ||
      content.startsWith(`${matched}/`) ||
      (prefix.toLowerCase() === content && prefixes[index + 1] === prefix)
    )
      parts.length = index;
  }
  return [...parts, ...fileParts];
}

async function componentNames(src: string, extra: ComponentDir[]) {
  const { splitByCase, pascalCase } = await fromNuxt<Scule>('scule');
  // As Nuxt: the deepest folder first, and a file belongs to the first that has it
  const dirs = [
    ...extra,
    { path: 'components/islands' },
    { path: 'components/global' },
    { path: 'components' },
  ]
    .map((dir: ComponentDir) => ({ ...dir, path: join(src, dir.path) }))
    .sort((a, b) => b.path.split(sep).length - a.path.split(sep).length);

  const names = new Map<string, string>();
  const seen = new Set<string>();
  for (const dir of dirs) {
    if (!existsSync(dir.path)) continue;
    const files = readdirSync(dir.path, { recursive: true, encoding: 'utf8' });
    for (const entry of files.sort()) {
      const file = join(dir.path, entry);
      if (seen.has(file)) continue;
      if (!/\.(vue|[mc]?js|ts|[jt]sx)$/.test(entry)) continue;
      if (IGNORED.test(basename(entry))) continue;
      seen.add(file);
      let name = basename(file, extname(file)).replace(
        /(?:\.(?:client|server))?(?:\.global|\.island)*$/,
        '',
      );
      if (name.toLowerCase() === 'index')
        name = dir.pathPrefix === false ? basename(dirname(file)) : '';
      const folder =
        dir.pathPrefix === false ? '' : relative(dir.path, dirname(file));
      const pascal = pascalCase(
        nameSegments(splitByCase, name, [
          ...splitByCase(dir.prefix ?? ''),
          ...splitByCase(folder),
        ]),
      );
      if (pascal && !names.has(pascal)) names.set(pascal, file);
    }
  }
  return names;
}

async function importNames(root: string) {
  const { scanDirExports } = await fromNuxt<Unimport>('unimport');
  const dirs = [
    'app/composables',
    'app/utils',
    'app/types',
    'shared/utils',
    'shared/types',
  ].map((dir) => join(root, dir));
  const found = await scanDirExports(dirs, {
    fileFilter: (file) => !IGNORED.test(basename(file)),
  });
  return new Map(
    found
      .filter((entry) => !entry.type)
      .map((entry) => [entry.as ?? entry.name, entry.from]),
  );
}

/** The names Nuxt registers for the files of a project or a layer */
export async function registeredNames({
  root,
  componentDirs = [],
}: NameCheckOptions): Promise<RegisteredNames> {
  const src = join(root, 'app');
  if (!existsSync(src)) throw new Error(`No app folder in ${root}`);
  return {
    components: await componentNames(src, componentDirs),
    imports: await importNames(root),
  };
}

/**
 * No component, composable or util of the project has a name of the base or auth layer, since
 * Nuxt would use the project's inside that layer too. Auth names count without `auth/` as well.
 */
export async function checkNames(
  options: NameCheckOptions,
): Promise<NameCheckResult> {
  const project = await registeredNames(options);
  const replaced: ReplacedName[] = [];
  for (const root of [checkout, join(checkout, 'auth')]) {
    const layer = await registeredNames({ root });
    for (const [kind, key] of [
      ['component', 'components'],
      ['auto-import', 'imports'],
    ] as const)
      for (const [name, file] of project[key]) {
        const own = layer[key].get(name);
        if (own) replaced.push({ kind, name, project: file, layer: own });
      }
  }
  return { replaced };
}

/** For a test's failure message: both files, and what to do */
export function describeNames({ replaced }: NameCheckResult, root: string) {
  if (!replaced.length) return '';
  return [
    ...replaced.map(
      ({ kind, name, project, layer }) =>
        `${kind} ${name}: ${relative(root, project)} replaces the layer's ${relative(root, layer)}`,
    ),
    "Delete the project's own when it does the same as the layer's, rename it when it does not.",
  ].join('\n');
}
