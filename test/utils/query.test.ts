import { describe, expect, it } from 'vitest';
import { queryParam } from '#imports';

describe('queryParam', () => {
  it('reads a text, with no value for an empty one', () => {
    const { parse, serialize } = queryParam.string();
    expect(parse('failed')).toBe('failed');
    expect(parse('')).toBeUndefined();
    expect(parse(serialize('1.4.3'))).toBe('1.4.3');
  });

  it('reads a number, with no value for text that is none', () => {
    const { parse, serialize } = queryParam.number();
    expect(parse('12')).toBe(12);
    expect(parse(serialize(0))).toBe(0);
    for (const text of ['', ' ', 'twelve', 'Infinity'])
      expect(parse(text)).toBeUndefined();
  });

  it('reads true and false, with no value for anything else', () => {
    const { parse, serialize } = queryParam.boolean(false);
    expect(parse(serialize(true))).toBe(true);
    expect(parse(serialize(false))).toBe(false);
    for (const text of ['', '1', 'yes']) expect(parse(text)).toBeUndefined();
  });

  it('reads several values from one text, an empty list from an empty one', () => {
    const { parse, serialize } = queryParam.list();
    expect(parse('wcag,pdf')).toEqual(['wcag', 'pdf']);
    expect(parse(serialize(['wcag']))).toEqual(['wcag']);
    expect(parse('')).toEqual([]);
    expect(serialize([])).toBe('');
  });

  it('keeps the default it is given', () => {
    expect(queryParam.string('date').default).toBe('date');
    expect(queryParam.number(10).default).toBe(10);
    expect(queryParam.boolean(false).default).toBe(false);
    expect(queryParam.string().default).toBeUndefined();
  });
});
