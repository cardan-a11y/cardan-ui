// @vitest-environment node
import { globSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Claude Code loads a rule file when a session reads a file its `paths` match: a pattern that
// matches nothing, or frontmatter it cannot read, drops those rules or loads them always.
const RULES = '.claude/rules';
const files = readdirSync(RULES).filter((file) => file.endsWith('.md'));

function paths(file: string) {
  const [, frontmatter = ''] =
    /^---\npaths:\n([\s\S]*?)---\n/.exec(
      readFileSync(join(RULES, file), 'utf8'),
    ) ?? [];
  return frontmatter.split('\n').filter(Boolean);
}

/** `a/{b,c}.ts` as `a/b.ts` and `a/c.ts`: each name has to exist, not one of them */
function expand(pattern: string): string[] {
  const [group, names = ''] = /\{([^{}]+)\}/.exec(pattern) ?? [];
  if (!group) return [pattern];
  return names
    .split(',')
    .flatMap((name) => expand(pattern.replace(group, name)));
}

describe('.claude/rules', () => {
  it.each(files)('%s has only quoted patterns under `paths`', (file) => {
    const lines = paths(file);
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) expect(line).toMatch(/^ {2}- "[^"[\]]+"$/);
  });

  it.each(files)('%s names only files that exist', (file) => {
    const patterns = paths(file).flatMap((line) => expand(line.slice(5, -1)));
    for (const pattern of patterns)
      expect(globSync(pattern), pattern).not.toHaveLength(0);
  });

  it('are all named in CLAUDE.md, in its list of families or by their path', () => {
    const claude = readFileSync('CLAUDE.md', 'utf8');
    for (const file of files) {
      const named =
        claude.includes(`\`${file}\``) ||
        claude.includes(`.claude/rules/${file}`);
      expect(named, file).toBe(true);
    }
  });
});
