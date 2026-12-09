import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import { unpairedTokens } from './browser/helpers';
import { checkTokens, describeMissing } from './tokens';

const root = resolve(__dirname, '..');
const layer = join(root, 'app');
const authLayer = join(root, 'auth');

describe('the main.css template', () => {
  it('declares every token the layer and the auth layer read without a fallback', () => {
    const result = checkTokens({
      mainCss: join(layer, 'assets/main.css'),
      sources: [layer, authLayer],
    });

    expect(describeMissing(result, root)).toBe('');
  });

  it('has every --color-* token in a contrast pair or the exception list', () => {
    const mainCss = readFileSync(join(layer, 'assets/main.css'), 'utf8');

    expect(unpairedTokens(mainCss)).toEqual([]);
  });

  it('reports a declared --color-* token in no pair and not an exception', () => {
    const mainCss = ':root { --color-text: #000; --color-new-thing: red; }';

    expect(unpairedTokens(mainCss)).toEqual(['--color-new-thing']);
  });
});
