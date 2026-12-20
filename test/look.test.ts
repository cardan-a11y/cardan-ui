import { describe, expect, it } from 'vitest';
import { compareLook, grouped, pairItems } from './browser/look.mjs';

/**
 * The look report's comparison (`pnpm look`): what it lists, what it folds
 * away as small, and that a change shows once, where it happens.
 */
const item = (text: string, top: number, more: object = {}) => ({
  text,
  tag: 'p',
  rect: [40, top, 200, 20],
  fontSize: 16,
  fontWeight: '400',
  color: 'rgb(0, 0, 0)',
  ...more,
});
const look = (items: object[], faults: string[] = []) => ({
  width: 1280,
  height: 800,
  items,
  faults,
});
const whats = (changes: { text: string; what: string }[]) =>
  changes.map((c) => `${c.text}: ${c.what}`);

describe('compareLook()', () => {
  it('lists nothing for the same page', () => {
    const page = look([item('Title', 0), item('Text', 40)]);
    expect(compareLook(page, page)).toMatchObject({ large: [], small: [] });
  });

  it('folds a 2px margin away as small and names it once, though all below it moved', () => {
    const result = compareLook(
      look([item('Title', 0), item('First', 40), item('Second', 80)]),
      look([item('Title', 0), item('First', 42), item('Second', 82)]),
    );
    expect(result.large).toEqual([]);
    expect(whats(result.small)).toEqual(['First: gap above']);
    expect(result.small[0]).toMatchObject({ from: '20px', to: '22px', by: 2 });
  });

  it('lists a gap, a size, a weight, a colour and a background that changed', () => {
    const before = look([
      item('Title', 0, {
        surface: {
          background: 'rgb(255, 255, 255)',
          left: 24,
          top: 24,
          first: true,
        },
      }),
      item('Save', 40, { control: { tag: 'button', width: 212, height: 40 } }),
    ]);
    const after = look([
      item('Title', 0, {
        fontWeight: '600',
        color: 'rgb(9, 9, 9)',
        surface: {
          background: 'rgb(240, 240, 240)',
          left: 0,
          top: 24,
          first: true,
        },
      }),
      item('Save', 49, { control: { tag: 'button', width: 128, height: 40 } }),
    ]);
    expect(whats(compareLook(before, after).large)).toEqual([
      'Title: font weight',
      'Title: colour',
      'Title: background',
      'Title: space left of it',
      'Save: button width',
      'Save: gap above',
    ]);
  });

  it('names a text that went from beside the one before it to under it', () => {
    const result = compareLook(
      look([item('Client', 0), item('Museum', 0, { rect: [260, 0, 100, 20] })]),
      look([
        item('Client', 0),
        item('Museum', 24, { rect: [40, 24, 100, 20] }),
      ]),
    );
    expect(result.large).toMatchObject([
      {
        text: 'Museum',
        what: 'place',
        from: 'beside the text before it',
        to: 'under the text before it',
      },
    ]);
  });

  it('keeps apart what is only on one side, and the faults that are new', () => {
    const result = compareLook(
      look([item('Title', 0), item('Old', 40)], ['cut off: a', 'overlap: b']),
      look([item('Title', 0), item('New', 40)], ['overlap: b', 'no space: c']),
    );
    expect(result.removed.map((i) => i.text)).toEqual(['Old']);
    expect(result.added.map((i) => i.text)).toEqual(['New']);
    expect(result.faults).toEqual({
      new: ['no space: c'],
      gone: ['cut off: a'],
      kept: ['overlap: b'],
    });
  });
});

describe('pairItems()', () => {
  it('pairs a repeated text in order and a text that moved by its name', () => {
    const texts = (list: string[]) => list.map((text) => ({ text }));
    const { pairs, moved, removed, added } = pairItems(
      texts(['Filter', 'Title', 'Edit', 'Edit']),
      texts(['Title', 'Edit', 'Extra', 'Edit', 'Filter']),
    );
    expect(pairs).toEqual([
      [1, 0],
      [2, 1],
      [3, 3],
      [0, 4],
    ]);
    expect([...moved]).toEqual([0]);
    expect(removed).toEqual([]);
    expect(added).toEqual([2]);
  });
});

describe('grouped()', () => {
  it('makes one row of the same change on many texts', () => {
    const change = (text: string) => ({
      text,
      tag: 'td',
      what: 'width',
      from: '300px',
      to: '200px',
      by: 100,
      before: [0, 0, 300, 20],
      after: [0, 0, 200, 20],
    });
    expect(grouped(['a', 'b', 'c', 'd'].map(change))).toMatchObject([
      { count: 4, texts: ['a', 'b', 'c'] },
    ]);
  });
});
