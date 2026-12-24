import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import { unpairedTokens } from './browser/helpers';
import {
  TEMPLATE_RULES,
  SPACE_STEPS,
  checkClasses,
  checkLayerSelectors,
  checkSpace,
  checkTokens,
  describeClassCheck,
  describeLayerSelectors,
  describeMissing,
  describeSpace,
  layerClasses,
  spaceTokens,
  spaceTokensIn,
} from './tokens';

const root = resolve(__dirname, '..');
const layer = join(root, 'app');
const authLayer = join(root, 'auth');

describe('the main.css template', () => {
  it('declares every token the layer and the auth layer read without a fallback', () => {
    const result = checkTokens({
      mainCss: join(layer, 'assets/css/main.css'),
      sources: [layer, authLayer],
    });

    expect(describeMissing(result, root)).toBe('');
  });

  it('has every --color-* token in a contrast pair or the exception list', () => {
    const mainCss = readFileSync(join(layer, 'assets/css/main.css'), 'utf8');

    expect(unpairedTokens(mainCss)).toEqual([]);
  });

  it('reports a declared --color-* token in no pair and not an exception', () => {
    const mainCss = ':root { --color-text: #000; --color-new-thing: red; }';

    expect(unpairedTokens(mainCss)).toEqual(['--color-new-thing']);
  });
});

const template = readFileSync(join(layer, 'assets/css/main.css'), 'utf8');

/** A folder with a `main.css` and, under `components/`, the given components */
function scratch(mainCss: string, components: Record<string, string> = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'cardan-classes-'));
  mkdirSync(join(dir, 'components'));
  writeFileSync(join(dir, 'main.css'), mainCss);
  for (const [name, vue] of Object.entries(components))
    writeFileSync(join(dir, 'components', name), vue);
  return dir;
}

/** The template without the rule that starts with the selector */
function without(selector: string) {
  const start = template.indexOf(`${selector} {`);
  expect(start).toBeGreaterThan(-1);
  return (
    template.slice(0, start) +
    template.slice(template.indexOf('\n}\n', start) + 3)
  );
}

describe('the code font of the template', () => {
  it('keeps a second family after minifying, so code is not 13px', () => {
    const fromVitest = createRequire(import.meta.resolve('vitest'));
    const fromVite = createRequire(fromVitest.resolve('vite'));
    const { transform } = fromVite('lightningcss');
    const css = transform({
      filename: 'main.css',
      code: Buffer.from(template),
      minify: true,
    }).code.toString();
    const rule = css.match(/:where\(code,kbd,samp,pre\)\{([^}]*)\}/)?.[1];

    expect(rule).toMatch(/font-family:monospace,[^;]+/);
  });
});

describe('the helper-class check', () => {
  it('passes on the template with the layer and the auth layer', () => {
    const result = checkClasses({
      mainCss: join(layer, 'assets/css/main.css'),
      sources: [layer, authLayer],
    });

    expect(describeClassCheck(result, root)).toBe('');
  });

  it('fails on a main.css without .visuallyhidden', () => {
    const dir = scratch(without('.visuallyhidden'));
    const result = checkClasses({
      mainCss: join(dir, 'main.css'),
      sources: [],
    });

    expect(result.missingRules.map((rule) => rule.selector)).toEqual([
      '.visuallyhidden',
    ]);
  });

  it('fails on a main.css without the fieldset reset', () => {
    const dir = scratch(without(':where(fieldset)'));
    const result = checkClasses({
      mainCss: join(dir, 'main.css'),
      sources: [],
    });

    expect(result.missingRules).toEqual([
      expect.objectContaining({
        selector: 'fieldset',
        declarations: ['border: none | 0', 'padding: 0', 'margin-inline: 0'],
      }),
    ]);
  });

  it('fails on every listed rule a main.css lacks, and on a wrong value', () => {
    const dir = scratch(
      '*, *::before, *::after { box-sizing: content-box; }\n' +
        ':where(button) { font: inherit; &:focus-visible { color: inherit; } }',
    );
    const result = checkClasses({
      mainCss: join(dir, 'main.css'),
      sources: [],
    });

    expect(result.missingRules.map((rule) => rule.selector)).toEqual(
      TEMPLATE_RULES.flatMap((rule) => rule.selectors),
    );
    expect(
      result.missingRules.find((rule) => rule.selector === 'button')
        ?.declarations,
    ).toEqual(['color: inherit']);
  });

  it('takes the rules in any grouping and quotes', () => {
    const dir = scratch(
      '*,*::after,*::before{box-sizing:border-box}\n' +
        'button, input { font: inherit; color: inherit; }\n' +
        'ul[role="list"], :where(ol[role="list"]) { list-style: none; padding-inline-start: 0; margin-block: 0; }\n' +
        '@layer reset { fieldset { border: 0; padding: 0; margin-inline: 0; } }\n' +
        '.visuallyhidden { position: absolute; width: 1px; height: 1px; overflow: hidden; }',
    );
    const result = checkClasses({
      mainCss: join(dir, 'main.css'),
      sources: [],
    });

    expect(result.missingRules).toEqual([]);
  });

  it('fails on a layer component whose template uses a class the main.css styles, also one its own style block adds to', () => {
    const dir = scratch(template, {
      'Settings.vue': `<template>
  <div class="settings">
    <div :class="['button-group', { 'is-open': open }]"><button>Save</button></div>
  </div>
</template>

<style>
.settings .button-group { gap: 1.5rem; }
</style>`,
    });
    const result = checkClasses({
      mainCss: join(dir, 'main.css'),
      sources: [dir],
    });

    expect(describeClassCheck(result, dir)).toBe(
      'components/Settings.vue uses .button-group, which the main.css styles',
    );
  });

  it("fails on a project's global class that restyles a layer component's own class, not on a token or a context", () => {
    const dir = scratch(
      template +
        '.title-wrapper { display: flex; }\n' +
        '.pricing-card { --pricing-card-gap: 1rem; }\n' +
        '.sidebar .price-text { color: red; }\n' +
        '.price.is-large { font-size: 2rem; }',
      {
        'Pricing.vue': `<template>
  <div class="pricing-card">
    <h3 class="title-wrapper">Plan</h3>
    <span :class="variant === 'price' && 'price-text'">1</span>
  </div>
</template>

<style>
.pricing-card { display: grid; .title-wrapper { gap: 1rem; } }
</style>`,
      },
    );
    const result = checkClasses({
      mainCss: join(dir, 'main.css'),
      sources: [dir],
    });

    expect(result.reliedOn).toEqual([
      { file: join(dir, 'components/Pricing.vue'), classes: ['title-wrapper'] },
    ]);
  });
});

const FAQ = 'app/components/PageBlockFAQ.vue';

/** A project with one component's style block, a `main.css` and a baseline */
function project(
  css: string,
  { mainCss = '', baseline }: { mainCss?: string; baseline?: object } = {},
) {
  const dir = mkdtempSync(join(tmpdir(), 'cardan-selectors-'));
  mkdirSync(join(dir, 'app/components'), { recursive: true });
  mkdirSync(join(dir, 'app/assets/css'), { recursive: true });
  writeFileSync(join(dir, 'app/assets/css/main.css'), mainCss);
  writeFileSync(
    join(dir, FAQ),
    `<template><div class="faq-block" /></template>\n\n<style>\n${css}\n</style>\n`,
  );
  if (baseline)
    writeFileSync(
      join(dir, 'layer-selectors.json'),
      JSON.stringify(baseline, null, 2),
    );
  return dir;
}

function checkSelectors(dir: string) {
  return checkLayerSelectors({
    root: dir,
    sources: [join(dir, 'app')],
    mainCss: join(dir, 'app/assets/css/main.css'),
    layers: [layer, authLayer],
    baseline: join(dir, 'layer-selectors.json'),
  });
}

const selectorsIn = (css: string) =>
  checkSelectors(project(css)).unlisted.map(({ selector }) => selector);

describe('the layer-selector check', () => {
  it.each([
    ['under a parent', '.faq-block .button { margin: 0; }'],
    ['bare', '.button { margin: 0; }'],
    ['as context', '.mobile-dialog .faq-list { margin: 0; }'],
    ["on the project's own class", '.faq-button.button { margin: 0; }'],
    ['in :where()', ':where(.faq-block .button) { margin: 0; }'],
    ['in :not()', '.faq-block a:not(.button) { margin: 0; }'],
    ['of the auth layer', '.faq-block .login-form { margin: 0; }'],
    ['of an icon', '.faq-block .iconify { margin: 0; }'],
    ['with a capital', '.faq-block .ProseMirror-gapcursor { margin: 0; }'],
    ['in the class attribute', ".faq-block [class*='button'] { margin: 0; }"],
    ['as part of a class', ".faq-block [class^='button-var'] { margin: 0; }"],
    ['as a whole word', '.faq-block [class~="chip" i] { margin: 0; }'],
    [
      'in an attribute in :not()',
      '.faq-block a:not([class$=button]) { x: y; }',
    ],
    [
      'in a second class attribute',
      ".faq-block [class*='faq-x'] [class*='button'] { margin: 0; }",
    ],
    ['of an icon by its name', "[class*='solar:check-bold'] { margin: 0; }"],
  ])('fails on a layer class %s', (_, css) => {
    expect(selectorsIn(css)).toEqual([css.split(' {')[0]]);
  });

  it('names a nested selector in full, also when only an at-rule in it has declarations', () => {
    expect(
      selectorsIn(`.faq-block {
  .button { @media (width >= 40rem) { margin: 0; } }
  .faq-item, .chip { &:hover { color: red; } }
}`),
    ).toEqual(['.faq-block .button', '.faq-block .chip:hover']);
  });

  it('reads a part of an icon name that the project or the layer shows', () => {
    const dir = project(".faq-block [class*='bell-outline'] { margin: 0; }");
    expect(checkSelectors(dir).unlisted).toEqual([]);

    writeFileSync(
      join(dir, 'app/app.vue'),
      `<template><Icon name="mdi:bell-outline" /></template>`,
    );
    expect(checkSelectors(dir).unlisted[0]?.classes).toEqual([
      { name: 'iconify', component: 'Icon' },
    ]);
  });

  it('reads the prelude of @scope as a parent', () => {
    expect(
      selectorsIn(`@scope (.button) { :scope { margin: 0; } }
@scope (.faq-block) to (.chip) { a { margin: 0; } }
@scope (.faq-block) { .faq-item { margin: 0; } }
.faq-block { @scope (.card) { margin: 0; } }`),
    ).toEqual([
      '@scope (.button) :scope',
      '@scope (.faq-block) to (.chip) a',
      '.faq-block @scope (.card)',
    ]);
  });

  it("leaves the project's own classes, state names, the mode, attributes and custom property names", () => {
    expect(
      selectorsIn(`.faq-block .faq-button.disabled { --button-radius: 0; }
.faq-item.active, .faq-item.is-open, .router-link-active { color: red; }
.dark-mode .faq-item { color: red; }
.faq-item[data-file='a.button'], [aria-label*='button'] { color: red; }
.faq-item[data-x="[class*='button']"], [class*='faq-button'] { color: red; }
/* .button { color: red; } */`),
    ).toEqual([]);
  });

  it('leaves .visuallyhidden, which the template has for the project to use', () => {
    expect(selectorsIn('.faq-block .visuallyhidden { inset: 0; }')).toEqual([]);
    expect(layerClasses([layer, authLayer]).has('visuallyhidden')).toBe(false);
  });

  it("reads the main.css, without the rules that are the template's", () => {
    const dir = project('', {
      mainCss: `${template}\n.card > .faq-menu { margin: 0; }`,
    });

    expect(checkSelectors(dir).unlisted).toEqual([
      {
        file: 'app/assets/css/main.css',
        selector: '.card > .faq-menu',
        classes: [{ name: 'card', component: 'Card' }],
        declarations: 1,
      },
    ]);
  });

  it('says what to do instead', () => {
    const dir = project('.faq-block .button { margin: 0; }');

    expect(describeLayerSelectors(checkSelectors(dir))).toBe(
      `${FAQ}: \`.faq-block .button\` names Button's class .button.
Put a class of your own on that instance (<Button class="faq-block-button">) or set
one of its custom properties. A gap in the component is fixed in Cardan UI.
An element of your own that happens to have the name gets another one.`,
    );
  });

  it('passes on what the baseline lists, with or without a reason, in that file only', () => {
    const css =
      '.faq-block .button { margin: 0; } .faq-text a:not(.button) { color: red; }';
    const listed = {
      '.faq-block .button': { declarations: 1 },
      '.faq-text a:not(.button)': {
        declarations: 1,
        reason: 'Rich text cannot carry a class',
      },
    };

    const passes = checkSelectors(
      project(css, { baseline: { [FAQ]: listed } }),
    );
    expect(describeLayerSelectors(passes)).toBe('');
    expect(passes.found).toHaveLength(2);

    const elsewhere = checkSelectors(
      project(css, { baseline: { 'app/app.vue': listed } }),
    );
    expect(elsewhere.unlisted).toHaveLength(2);
    expect(elsewhere.stale).toHaveLength(2);
  });

  it('fails on a baseline entry whose selector is gone, one with a reason too', () => {
    const dir = project('.faq-block-button { margin: 0; }', {
      baseline: {
        [FAQ]: {
          '.faq-block .button': { declarations: 1 },
          '.faq-text a:not(.button)': { declarations: 1, reason: 'Rich text' },
        },
      },
    });
    const result = checkSelectors(dir);

    expect(result.stale.map(({ selector }) => selector)).toEqual([
      '.faq-block .button',
      '.faq-text a:not(.button)',
    ]);
    expect(describeLayerSelectors(result)).toContain(
      `${FAQ}: \`.faq-block .button\` names a layer class no longer`,
    );
  });

  it('names the component a class is named after', () => {
    const classes = layerClasses([layer, authLayer]);

    expect(
      ['button-text', 'iconify', 'cardan-page-header-title', 'mfa-qr'].map(
        (name) => classes.get(name),
      ),
    ).toEqual(['Button', 'Icon', 'PageHeader', 'MfaQr']);
  });

  it("calls a class that is not named after a component the layer's", () => {
    const dir = project('.faq-block .close-button { margin: 0; }');

    expect(describeLayerSelectors(checkSelectors(dir))).toContain(
      "`.faq-block .close-button` names the layer's class .close-button.",
    );
  });

  it.each([
    ['in the listed rule', '.button { margin: 0; color: red; }'],
    ['in a second rule', '.button { margin: 0; } .button { color: red }'],
    [
      'in a media query',
      '.button { margin: 0; @media (width > 1px) { color: red } }',
    ],
  ])('fails on a declaration added %s', (_, css) => {
    const listed = (declarations: number) =>
      checkSelectors(
        project(css, { baseline: { [FAQ]: { '.button': { declarations } } } }),
      );

    expect(describeLayerSelectors(listed(1))).toContain(
      `${FAQ}: \`.button\` names Button's class .button.`,
    );
    expect(describeLayerSelectors(listed(2))).toBe('');
    expect(describeLayerSelectors(listed(3))).toContain(
      `${FAQ}: \`.button\` has fewer declarations than`,
    );
  });

  it('fails on a baseline entry with an empty reason', () => {
    const dir = project('.button { margin: 0; }', {
      baseline: { [FAQ]: { '.button': { declarations: 1, reason: ' ' } } },
    });

    expect(describeLayerSelectors(checkSelectors(dir))).toBe(
      `${FAQ}: \`.button\` has an empty reason in layer-selectors.json: say why it stays for good, or remove the key.`,
    );
  });

  const write = (dir: string, ...options: string[]) =>
    spawnSync(
      process.execPath,
      [
        join(root, 'test/layer-selectors.mjs'),
        ...options,
        'layer-selectors.json',
      ],
      { cwd: dir, encoding: 'utf8' },
    );
  const read = (dir: string) =>
    JSON.parse(readFileSync(join(dir, 'layer-selectors.json'), 'utf8'));

  it('writes a first baseline only with --init, and only a first one', () => {
    const dir = project('.faq-block .button { margin: 0; color: red; }');

    const refused = write(dir);
    expect(refused.status).toBe(1);
    expect(refused.stderr).toContain('--init');
    expect(existsSync(join(dir, 'layer-selectors.json'))).toBe(false);

    expect(write(dir, '--init').status).toBe(0);
    expect(read(dir)).toEqual({
      [FAQ]: { '.faq-block .button': { declarations: 2 } },
    });
    expect(write(dir, '--init').status).toBe(1);
  });

  it('only lowers a baseline that exists', () => {
    const reason = 'Rich text';
    const dir = project(
      `.faq-text a:not(.button) { color: red; }
.faq-block .chip { margin: 0; }
.faq-block .card { margin: 0; color: red; }`,
      {
        baseline: {
          [FAQ]: {
            '.faq-block .button': { declarations: 1 },
            '.faq-text a:not(.button)': { declarations: 3, reason },
            '.faq-block .card': { declarations: 1 },
          },
        },
      },
    );

    const run = write(dir);
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('`.faq-block .chip` names Chip');
    expect(run.stderr).toContain('`.faq-block .card` names Card');
    expect(read(dir)).toEqual({
      [FAQ]: {
        '.faq-text a:not(.button)': { declarations: 1, reason },
        '.faq-block .card': { declarations: 1 },
      },
    });
  });

  it('fails pnpm test:projects on more entries than the ceiling', () => {
    const [{ folder, layerSelectors }, ...others] = JSON.parse(
      readFileSync(join(root, 'test/projects.json'), 'utf8'),
    );
    const parent = mkdtempSync(join(tmpdir(), 'cardan-ceiling-'));
    const runWith = (entries: number) => {
      const dir = join(parent, folder);
      mkdirSync(join(dir, 'test/layer'), { recursive: true });
      writeFileSync(
        join(dir, 'package.json'),
        JSON.stringify({ scripts: { 'test:layer': 'exit 0' } }),
      );
      writeFileSync(
        join(dir, 'test/layer/layer-selectors.json'),
        JSON.stringify({
          [FAQ]: Object.fromEntries(
            Array.from({ length: entries }, (_, index) => [
              `.faq-${index} .button`,
              { declarations: 1 },
            ]),
          ),
        }),
      );
      return spawnSync(
        process.execPath,
        [
          join(root, 'test/projects.mjs'),
          '--skip-browser',
          ...others.flatMap((other: { folder: string }) => [
            '--skip',
            other.folder,
          ]),
          parent,
        ],
        { encoding: 'utf8' },
      );
    };

    expect(runWith(layerSelectors).status).toBe(0);
    expect(runWith(layerSelectors - 1).stdout).toContain(
      `${folder}: ${layerSelectors - 1}, the ceiling is ${layerSelectors}`,
    );
    const over = runWith(layerSelectors + 1);
    expect(over.status).toBe(1);
    expect(over.stdout).toContain(
      `${layerSelectors + 1}, the ceiling is ${layerSelectors}`,
    );
  }, 30_000);
});

describe('the space check', () => {
  it('passes on the layer, the auth layer, the playground and the template', () => {
    const result = checkSpace({
      sources: [layer, authLayer, join(root, '.playground')],
      mainCss: join(layer, 'assets/css/main.css'),
    });

    expect(describeSpace(result, root)).toBe('');
  });

  it('has every step of the scale in the template, with its value', () => {
    const declared = Object.fromEntries(
      [...template.matchAll(/--space-(\w+):\s*([\d.]+rem);/g)].map(
        ([, step, value]) => [step, value],
      ),
    );

    expect(declared).toEqual(SPACE_STEPS);
  });

  it('fails on a gap, margin or padding with a plain rem value that equals a step', () => {
    const dir = scratch('.page { gap: 1rem; }', {
      'Panel.vue': `<template><div class="panel" style="gap: 1rem" /></template>

<style>
.panel {
  margin-block: 0 2rem;
  padding-inline-start: 0.75rem;
  row-gap: var(--space-md);
}
</style>`,
    });
    const result = checkSpace({ sources: [dir] });

    expect(describeSpace(result, dir)).toBe(
      'components/Panel.vue: margin-block: 0 2rem; padding-inline-start: 0.75rem\n' +
        'main.css: gap: 1rem',
    );
  });

  it("fails on a plain step as the default of a component's own property, and as its value", () => {
    const { css, plain } = spaceTokens(
      '.group { gap: var(--group-gap, 0.75rem 1.5rem); --card-padding-block: 1.25rem; }',
    );

    expect(plain).toEqual([
      'gap: var(--group-gap, 0.75rem 1.5rem)',
      '--card-padding-block: 1.25rem',
    ]);
    expect(css).toBe(
      '.group { gap: var(--group-gap, var(--space-sm) var(--space-xl)); --card-padding-block: var(--space-lg); }',
    );
  });

  it('leaves a value off the scale, another unit, another property and a comment', () => {
    const css =
      '.control { padding: 0.35rem 0.65rem; margin: 1em 16px; inline-size: 2rem; scroll-padding-block-start: 4rem; /* gap: 1rem */ }';

    expect(spaceTokens(css)).toEqual({ css, plain: [] });
  });

  it('rewrites a negative step as the token times -1', () => {
    expect(spaceTokens('.bleed { margin-inline: -0.5rem; }').css).toBe(
      '.bleed { margin-inline: calc(var(--space-xs) * -1); }',
    );
  });

  it("leaves the scale's own declarations", () => {
    const css = ':root { --space-md: 1rem; --space-xxxxl: 4rem; }';

    expect(spaceTokens(css)).toEqual({ css, plain: [] });
  });

  it('reads a .vue file in its style blocks only, and no script', () => {
    const vue = "<script setup>\nconst gap = 'gap: 1rem';\n</script>\n";

    expect(spaceTokensIn('Panel.vue', vue)).toEqual({ text: vue, plain: [] });
    expect(spaceTokensIn('panel.ts', '`gap: 1rem;`').plain).toEqual([]);
  });
});
