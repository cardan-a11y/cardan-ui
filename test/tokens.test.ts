import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import { unpairedTokens } from './browser/helpers';
import {
  TEMPLATE_RULES,
  SPACE_STEPS,
  checkClasses,
  checkSpace,
  checkTokens,
  describeClassCheck,
  describeMissing,
  describeSpace,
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
