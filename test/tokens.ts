import { readdirSync, readFileSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';

/**
 * The token contract with a project's `main.css`: every `var(--x)` the layer
 * reads without a fallback is declared there or set by the layer itself.
 * Plain Node, so a project runs it on its own `main.css`.
 */
export type TokenCheckOptions = {
  /** The `main.css` that declares the tokens: the template, or a project's */
  mainCss: string;
  /** Folders whose `.vue`, `.ts`, `.js` and `.css` files read the tokens */
  sources: string[];
  /** Tokens the `main.css` lacks on purpose, a name or a `--prefix-*`; still fails where `reachable` reads it */
  allow?: string[];
  /** The files the project can reach (`reachableFiles()`); without it none count for the allow list */
  reachable?: Set<string>;
};

export type TokenCheckResult = {
  /** Tokens read without a fallback that nothing declares, with the files */
  missing: { token: string; files: string[] }[];
  /** Allow-list entries the `main.css` declares after all, so no longer lacks */
  needlessAllow: string[];
};

const SOURCE_EXTENSIONS = new Set(['.vue', '.ts', '.js', '.mjs', '.css']);

/** The source files under the folders, without tests, declarations and the template `assets/css/main.css` */
export function sourceFiles(folders: string[]): string[] {
  const files: string[] = [];
  const walk = (folder: string) => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      const path = join(folder, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (
        SOURCE_EXTENSIONS.has(extname(entry.name)) &&
        !/\.(test|spec|d)\.[mc]?[jt]s$/.test(entry.name) &&
        !path.endsWith(join('assets', 'css', 'main.css'))
      ) {
        files.push(path);
      }
    }
  };
  folders.forEach(walk);
  return files.sort();
}

/** The text without block, HTML and whole-line comments */
function withoutComments(text: string) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/^\s*\/\/.*$/gm, '');
}

/** Custom properties a text sets: `--x:` in CSS or a style, `'--x':` in an object, `setProperty('--x'` */
function setProperties(text: string): string[] {
  return [
    ...text.matchAll(/(?<![\w-])(--[a-zA-Z][\w-]*)['"]?\s*:/g),
    ...text.matchAll(/setProperty\(\s*['"`](--[a-zA-Z][\w-]*)/g),
  ].map((match) => match[1]!);
}

/** `var(--x)` without a fallback, and the prefix of `var(--x-${…})` */
function reads(text: string) {
  return {
    plain: [...text.matchAll(/var\(\s*(--[a-zA-Z][\w-]*)\s*\)/g)].map(
      (match) => match[1]!,
    ),
    dynamic: [...text.matchAll(/var\(\s*(--[a-zA-Z][\w-]*-)\$\{/g)].map(
      (match) => match[1]!,
    ),
  };
}

function allows(entry: string, token: string) {
  return entry.endsWith('*')
    ? token.startsWith(entry.slice(0, -1))
    : entry === token;
}

export function checkTokens({
  mainCss,
  sources,
  allow = [],
  reachable = new Set(),
}: TokenCheckOptions): TokenCheckResult {
  const declared = new Set(
    setProperties(withoutComments(readFileSync(mainCss, 'utf8'))),
  );
  const texts = new Map(
    sourceFiles(sources).map((file) => [
      file,
      withoutComments(readFileSync(file, 'utf8')),
    ]),
  );

  const known = new Set(declared);
  for (const text of texts.values())
    setProperties(text).forEach((token) => known.add(token));

  const missing = new Map<string, Set<string>>();

  for (const [file, text] of texts) {
    const { plain, dynamic } = reads(text);
    const undeclared = [
      ...plain.filter((token) => !known.has(token)),
      ...dynamic
        .filter(
          (prefix) => ![...known].some((token) => token.startsWith(prefix)),
        )
        .map((prefix) => `${prefix}*`),
    ];

    for (const token of undeclared) {
      const entry = allow.find((entry) => allows(entry, token));
      if (entry && !reachable.has(file)) continue;
      if (!missing.has(token)) missing.set(token, new Set());
      missing.get(token)!.add(file);
    }
  }

  return {
    missing: [...missing].map(([token, files]) => ({
      token,
      files: [...files],
    })),
    needlessAllow: allow.filter((entry) =>
      [...declared].some((token) => allows(entry, token)),
    ),
  };
}

/** The name Nuxt registers a component under: `Markdown/MarkdownPreview.vue` is `MarkdownPreview` */
function componentName(file: string, componentsDir: string) {
  const parts = relative(componentsDir, file)
    .replace(/\.vue$/, '')
    .split(sep);
  const name = parts.pop()!;
  const prefix = parts.join('');
  return name.startsWith(prefix) ? name : prefix + name;
}

/** The ways a template names a component: `<MarkdownPreview` or `<markdown-preview` */
function usedIn(name: string, text: string) {
  const kebab = name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  return new RegExp(`<(${name}|${kebab})[\\s/>]|Lazy${name}\\b`).test(text);
}

/** The layer files a project can reach: all but components, and the components it uses, transitively */
export function reachableFiles(project: string, layers: string[]): Set<string> {
  const files = sourceFiles(layers);
  const components = new Map<string, string>();
  for (const file of files) {
    const dir = file.split(`${sep}components${sep}`)[0];
    if (file.endsWith('.vue') && dir !== file) {
      components.set(componentName(file, join(dir!, 'components')), file);
    }
  }

  const reachable = new Set(
    files.filter((file) => ![...components.values()].includes(file)),
  );
  const queue = sourceFiles([project]).map((file) =>
    readFileSync(file, 'utf8'),
  );
  queue.push(...[...reachable].map((file) => readFileSync(file, 'utf8')));

  while (queue.length) {
    const text = queue.pop()!;
    for (const [name, file] of components) {
      if (!reachable.has(file) && usedIn(name, text)) {
        reachable.add(file);
        queue.push(readFileSync(file, 'utf8'));
      }
    }
  }

  return reachable;
}

/** For a test's failure message: the files relative to the folder */
export function describeMissing(result: TokenCheckResult, root: string) {
  return result.missing
    .map(
      ({ token, files }) =>
        `${token}: ${files.map((file) => relative(root, file)).join(', ')}`,
    )
    .join('\n');
}

/**
 * The rules of the `main.css` template that the layer's components rely on,
 * besides the tokens: `.visuallyhidden` and the base reset. Each selector
 * needs the declarations, with one of the values listed, in some rule of a
 * project's `main.css`, in any order or grouping (`:where()` included).
 */
export const TEMPLATE_RULES: {
  /** Why the layer needs it, for the failure message */
  reason: string;
  selectors: string[];
  declarations: Record<string, string[]>;
}[] = [
  {
    reason: 'text only a screen reader reads, in nearly every component',
    selectors: ['.visuallyhidden'],
    declarations: {
      position: ['absolute', 'fixed'],
      width: ['1px'],
      height: ['1px'],
      overflow: ['hidden'],
    },
  },
  {
    reason: 'the sizes and widths of every component include their padding',
    selectors: ['*', '*::before', '*::after'],
    declarations: { 'box-sizing': ['border-box'] },
  },
  {
    reason:
      "the buttons of Button, Accordion, Tabs and others take the page's font and colour",
    selectors: ['button'],
    declarations: { font: ['inherit'], color: ['inherit'] },
  },
  {
    reason:
      'the lists of Breadcrumbs, MenuList, PricingCard and others have no markers or indent',
    selectors: ["ul[role='list']", "ol[role='list']"],
    declarations: {
      'list-style': ['none'],
      'padding-inline-start': ['0'],
      'margin-block': ['0'],
    },
  },
  {
    reason:
      'the fieldsets of CheckboxGroup, RadioGroup, LanguageSelect and ThemeSelect have no frame',
    selectors: ['fieldset'],
    declarations: {
      border: ['none', '0'],
      padding: ['0'],
      'margin-inline': ['0'],
    },
  },
];

export type ClassCheckOptions = {
  /** The `main.css`: the template, or a project's */
  mainCss: string;
  /** The layer folders whose `.vue` components are checked */
  sources: string[];
  /** The files the project can reach (`reachableFiles()`); without it every component counts */
  reachable?: Set<string>;
};

export type ClassCheckResult = {
  /** Template rules the `main.css` lacks: a selector and its missing declarations */
  missingRules: { selector: string; declarations: string[]; reason: string }[];
  /** Components whose template uses a class the `main.css` styles, other than `.visuallyhidden` */
  reliedOn: { file: string; classes: string[] }[];
};

type CssRule = { selectors: string[]; declarations: [string, string][] };

/** Splits at the separator outside parentheses, brackets and braces */
function splitTopLevel(text: string, separator: string) {
  const parts: string[] = [];
  let depth = 0;
  let part = '';
  for (const char of text) {
    if ('([{'.includes(char)) depth++;
    if (')]}'.includes(char)) depth--;
    if (char === separator && depth === 0) {
      parts.push(part);
      part = '';
    } else part += char;
  }
  return [...parts, part].map((piece) => piece.trim()).filter(Boolean);
}

/** One selector as the check compares it: `:where(a, b)` is `a` and `b` */
function normalSelectors(selector: string): string[] {
  const plain = selector.replace(/\s+/g, ' ').replace(/"/g, "'").toLowerCase();
  const wrapped = /^:(?:where|is)\((.*)\)$/.exec(plain);
  return wrapped && splitTopLevel(wrapped[1]!, ',').length
    ? splitTopLevel(wrapped[1]!, ',').flatMap(normalSelectors)
    : [plain];
}

/** A nested selector in full: `&` is the parent, else it is under the parent */
function nestedSelectors(prelude: string, parents: string[]) {
  const selectors = splitTopLevel(prelude, ',');
  if (!parents.length) return selectors;
  return parents.flatMap((parent) =>
    selectors.map((selector) =>
      selector.includes('&')
        ? selector.replaceAll('&', parent)
        : `${parent} ${selector}`,
    ),
  );
}

/** Every style rule of a stylesheet, nested ones (in full) and those in at-rules included */
function cssRules(css: string): CssRule[] {
  const rules: CssRule[] = [];
  const walk = (
    text: string,
    inAtRule: boolean,
    parents: string[] = [],
  ): string => {
    let own = '';
    let buffer = '';
    for (let index = 0; index < text.length; index++) {
      const char = text[index]!;
      if (char === '{') {
        const split = buffer.lastIndexOf(';');
        own += buffer.slice(0, split + 1);
        const prelude = buffer.slice(split + 1).trim();
        let depth = 1;
        let end = index + 1;
        for (; end < text.length && depth; end++) {
          if (text[end] === '{') depth++;
          if (text[end] === '}') depth--;
        }
        const inner = text.slice(index + 1, end - 1);
        if (prelude.startsWith('@')) walk(inner, true, parents);
        else {
          const full = nestedSelectors(prelude, parents);
          const declarations = walk(inner, false, full);
          rules.push({
            selectors: full.flatMap(normalSelectors),
            declarations: splitTopLevel(declarations, ';').flatMap((entry) => {
              const colon = entry.indexOf(':');
              return colon > 0
                ? [
                    [
                      entry.slice(0, colon).trim().toLowerCase(),
                      entry
                        .slice(colon + 1)
                        .replace(/\s+/g, ' ')
                        .trim()
                        .toLowerCase(),
                    ] as [string, string],
                  ]
                : [];
            }),
          });
        }
        index = end - 1;
        buffer = '';
      } else buffer += char;
    }
    return inAtRule ? '' : own + buffer;
  };
  walk(css.replace(/\/\*[\s\S]*?\*\//g, ''), true);
  return rules;
}

/**
 * The class a selector styles an element by: the leading class of a selector
 * without a context (`.card`, `.card:hover`), not a modifier (`.x.disabled`)
 * or a class under another (`.a .b`, `.a > .b`)
 */
function classesOf(selectors: string[]) {
  return selectors.flatMap((selector) => {
    const compound = !/[\s>+~]/.test(
      selector.replace(/\([^)]*\)|\[[^\]]*\]/g, ''),
    );
    const leading = /^\.(-?[_a-z][\w-]*)/i.exec(selector);
    return compound && leading ? [leading[1]!] : [];
  });
}

/** The classes a component's template names: `class="…"` and the literals of `:class` */
function templateClasses(vue: string) {
  const template = /<template>([\s\S]*)<\/template>/.exec(
    vue.replace(/<!--[\s\S]*?-->/g, ''),
  )?.[1];
  if (!template) return [];
  const classes = [...template.matchAll(/(?<![:\w-])class="([^"]*)"/g)].flatMap(
    (match) => match[1]!.split(/\s+/),
  );
  for (const [, binding] of template.matchAll(/:class="([^"]*)"/g)) {
    const compared = /[=!]==?\s*'[^']*'|'[^']*'\s*[=!]==?/g;
    for (const [, literal] of binding!
      .replace(compared, '')
      .matchAll(/'([^'$]*)'/g))
      classes.push(...literal!.split(/\s+/));
    for (const [, key] of binding!.matchAll(/[{,]\s*([\w-]+)\s*:/g))
      classes.push(key!);
  }
  return [...new Set(classes.filter((name) => /^-?[_a-z][\w-]*$/i.test(name)))];
}

/**
 * The helper-class contract with a project's `main.css`: it has
 * `TEMPLATE_RULES`, and styles no class a layer component's template uses
 * (other than `.visuallyhidden`), so no component relies on a class of the
 * template and no project restyles one through a global class.
 */
export function checkClasses({
  mainCss,
  sources,
  reachable,
}: ClassCheckOptions): ClassCheckResult {
  const rules = cssRules(readFileSync(mainCss, 'utf8'));

  const missingRules = TEMPLATE_RULES.flatMap(
    ({ reason, selectors, declarations }) =>
      selectors.flatMap((selector) => {
        const found = rules
          .filter((rule) => rule.selectors.includes(selector))
          .flatMap((rule) => rule.declarations);
        const missing = Object.entries(declarations)
          .filter(
            ([property, values]) =>
              !found.some(
                ([name, value]) => name === property && values.includes(value),
              ),
          )
          .map(([property, values]) => `${property}: ${values.join(' | ')}`);
        return missing.length
          ? [{ selector, declarations: missing, reason }]
          : [];
      }),
  );

  const styled = new Set(
    rules
      .filter((rule) =>
        rule.declarations.some(([property]) => !property.startsWith('--')),
      )
      .flatMap((rule) => classesOf(rule.selectors)),
  );
  styled.delete('visuallyhidden');

  const reliedOn = sourceFiles(sources)
    .filter(
      (file) =>
        file.endsWith('.vue') &&
        file.includes(`${sep}components${sep}`) &&
        (!reachable || reachable.has(file)),
    )
    .flatMap((file) => {
      const classes = templateClasses(readFileSync(file, 'utf8')).filter(
        (name) => styled.has(name),
      );
      return classes.length ? [{ file, classes }] : [];
    });

  return { missingRules, reliedOn };
}

/** For a test's failure message, the files relative to the folder */
export function describeClassCheck(result: ClassCheckResult, root: string) {
  return [
    ...result.missingRules.map(
      ({ selector, declarations, reason }) =>
        `${selector} lacks ${declarations.join(', ')} (${reason})`,
    ),
    ...result.reliedOn.map(
      ({ file, classes }) =>
        `${relative(root, file)} uses .${classes.join(', .')}, which the main.css styles`,
    ),
  ].join('\n');
}

/** The steps of the space scale, `--space-*` in the `main.css` template */
export const SPACE_STEPS: Record<string, string> = {
  xxs: '0.25rem',
  xs: '0.5rem',
  sm: '0.75rem',
  md: '1rem',
  lg: '1.25rem',
  xl: '1.5rem',
  xxl: '2rem',
  xxxl: '2.5rem',
  xxxxl: '4rem',
};

const SPACE_DECLARATION =
  /(?<![\w-])((?:row-|column-)?gap|(?:margin|padding)(?:-[a-z-]+)?|--[\w-]*(?:gap|padding|margin|space)[\w-]*)(\s*:\s*)([^;{}]+)/g;
const REM = /(?<![\w.])(-?)(\d*\.?\d+)rem\b/g;
const STEP_OF_REM = new Map(
  Object.entries(SPACE_STEPS).map(([step, value]) => [parseFloat(value), step]),
);

/**
 * A stylesheet with every plain rem value that equals a step of the scale,
 * in a gap, a margin, a padding or a custom property named after one, as its
 * `--space-*` token (a fallback in `var()` included), and the declarations
 * that had one. A value off the scale stays as it is.
 */
export function spaceTokens(css: string): { css: string; plain: string[] } {
  const plain: string[] = [];
  const parts = css.split(/(\/\*[\s\S]*?\*\/)/);
  const fixed = parts.map((part, index) =>
    index % 2
      ? part
      : part.replace(
          SPACE_DECLARATION,
          (declaration, property: string, colon: string, value: string) => {
            if (property.slice('--space-'.length) in SPACE_STEPS)
              return declaration;
            const tokens = value.replace(REM, (rem, minus: string, number) => {
              const step = STEP_OF_REM.get(parseFloat(number));
              if (!step) return rem;
              return minus
                ? `calc(var(--space-${step}) * -1)`
                : `var(--space-${step})`;
            });
            if (tokens === value) return declaration;
            plain.push(`${property}: ${value.replace(/\s+/g, ' ').trim()}`);
            return property + colon + tokens;
          },
        ),
  );
  return { css: fixed.join(''), plain };
}

/** `spaceTokens()` for a file's text: a stylesheet whole, a `.vue` file in its style blocks, any other file not */
export function spaceTokensIn(file: string, text: string) {
  const plain: string[] = [];
  if (file.endsWith('.css')) {
    const result = spaceTokens(text);
    return { text: result.css, plain: result.plain };
  }
  if (!file.endsWith('.vue')) return { text, plain };
  const fixed = text.replace(
    /(^<style\b[^>]*>)([\s\S]*?)(^<\/style>)/gm,
    (_, open: string, css: string, close: string) => {
      const result = spaceTokens(css);
      plain.push(...result.plain);
      return open + result.css + close;
    },
  );
  return { text: fixed, plain };
}

export type SpaceCheckOptions = {
  /** Folders whose `.css` files and `.vue` style blocks are checked */
  sources: string[];
  /** A `main.css` the folders leave out: the layer's template */
  mainCss?: string;
};

/** The files with a declaration that has a plain rem value where a `--space-*` token is required */
export type SpaceCheckResult = { file: string; plain: string[] }[];

/**
 * The space contract: a gap, margin or padding whose rem value equals a step
 * of the scale is the `--space-*` token, in the layer and in a project's own
 * CSS. Plain Node, so a project runs it on its own folders.
 */
export function checkSpace({
  sources,
  mainCss,
}: SpaceCheckOptions): SpaceCheckResult {
  return [...sourceFiles(sources), ...(mainCss ? [mainCss] : [])].flatMap(
    (file) => {
      const { plain } = spaceTokensIn(file, readFileSync(file, 'utf8'));
      return plain.length ? [{ file, plain }] : [];
    },
  );
}

/** For a test's failure message, the files relative to the folder */
export function describeSpace(result: SpaceCheckResult, root: string) {
  return result
    .map(({ file, plain }) => `${relative(root, file)}: ${plain.join('; ')}`)
    .join('\n');
}
