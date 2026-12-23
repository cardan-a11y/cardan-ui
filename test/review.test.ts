import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, it, expect } from 'vitest';
import { checkReview, describeReview } from './review';

const scratch: string[] = [];
afterAll(() => {
  for (const dir of scratch) rmSync(dir, { recursive: true, force: true });
});

const BASE = `---
name: reviewer
---

Intro of the reviewer that every repository gets.

## Always check

- Contrast: text below 4.5:1 or graphics below 3:1, in
  light **or** dark mode.
- Reflow: a page that scrolls horizontally or loses content at 320px wide.
`;

/** Checks a `REVIEW.md` with the text against `BASE`, or the base given */
function check(review: string, base = BASE) {
  const dir = mkdtempSync(join(tmpdir(), 'cardan-review-'));
  scratch.push(dir);
  const reviewFile = join(dir, 'REVIEW.md');
  const baseFile = join(dir, 'base.md');
  writeFileSync(reviewFile, review);
  writeFileSync(baseFile, base);
  return checkReview({ reviewFile, baseFile });
}

describe('the review check', () => {
  it("passes on this repository's REVIEW.md with the plugin's base", () => {
    const result = checkReview({
      reviewFile: resolve(__dirname, '../REVIEW.md'),
    });

    expect(describeReview(result)).toBe('');
  });

  it('passes on what is the repository its own, on the same subject too', () => {
    const result = check(
      '# Review\n\n## Always check\n\n- Contrast: code blocks use the Shiki themes of `nuxt.config.ts`.\n',
    );

    expect(result.repeated).toEqual([]);
  });

  it('names the paragraph a REVIEW.md repeats, and only that one', () => {
    const result = check(
      '# Review\n\n- Reflow: a page that scrolls horizontally or loses content at 320px wide.\n- Our own rule.\n',
    );

    expect(describeReview(result)).toContain(
      'REVIEW.md repeats: Reflow: a page that scrolls horizontally or loses content at 320px wide.\n',
    );
    expect(result.repeated).toHaveLength(1);
  });

  it('finds a copy with other line breaks, markup, a changed word or an addition', () => {
    const result = check(
      '1. Contrast: text below 4.5:1 or icons below 3:1, in light or dark\n   mode. Our accent is purple in both.\n',
    );

    expect(result.repeated).toEqual([
      'Contrast: text below 4.5:1 or graphics below 3:1, in light **or** dark mode.',
    ]);
  });

  it('throws without a base, so a moved file does not pass', () => {
    const reviewFile = resolve(__dirname, '../REVIEW.md');

    expect(() =>
      checkReview({ reviewFile, baseFile: '/no/such/base.md' }),
    ).toThrow('ENOENT');
    expect(() => check('# Review\n', '---\nname: x\n---\n\n# Base\n')).toThrow(
      'No review base',
    );
  });

  it('throws without a REVIEW.md', () => {
    expect(() => checkReview({ reviewFile: '/no/such/REVIEW.md' })).toThrow(
      'ENOENT',
    );
  });
});
