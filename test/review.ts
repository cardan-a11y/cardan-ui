import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The reviewer's prompt, which holds the review base every Cardan repository shares */
const REVIEWER = join(
  dirname(fileURLToPath(import.meta.url)),
  '../plugins/cardan/agents/cardan-reviewer.md',
);

export type ReviewCheckOptions = {
  /** The repository's own `REVIEW.md` */
  reviewFile: string;
  /** The file with the base; the plugin's `cardan-reviewer` unless given */
  baseFile?: string;
};

/** The paragraphs of the base that the `REVIEW.md` repeats */
export type ReviewCheckResult = { repeated: string[] };

const WORDS_PER_PHRASE = 4;
// Not 1: a copy with a few changed words is still a copy
const COPIED_SHARE = 0.6;

function paragraphs(markdown: string) {
  return markdown
    .replace(/^---\n[\s\S]*?\n---\n/, '')
    .replace(/^#+ .*$/gm, '')
    .split(/\n\s*\n|\n(?=\s*(?:[-*]|\d+\.)\s)/)
    .map((text) =>
      text
        .replace(/^\s*(?:[-*]|\d+\.)\s+/, '')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter(Boolean);
}

function phrases(text: string) {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return words
    .slice(WORDS_PER_PHRASE - 1)
    .map((_, index) => words.slice(index, index + WORDS_PER_PHRASE).join(' '));
}

/**
 * The contract of a repository's `REVIEW.md` with the review base: it holds
 * what is its own, and repeats no paragraph of the base, which the reviewer
 * has already. Throws when either file is missing or the base is empty.
 */
export function checkReview({
  reviewFile,
  baseFile = REVIEWER,
}: ReviewCheckOptions): ReviewCheckResult {
  const base = paragraphs(readFileSync(baseFile, 'utf8'));
  if (!base.length) throw new Error(`No review base in ${baseFile}`);

  const own = paragraphs(readFileSync(reviewFile, 'utf8')).map(
    (paragraph) => new Set(phrases(paragraph)),
  );
  return {
    repeated: base.filter((paragraph) => {
      const wanted = phrases(paragraph);
      return own.some(
        (found) =>
          wanted.length > 0 &&
          wanted.filter((phrase) => found.has(phrase)).length >=
            wanted.length * COPIED_SHARE,
      );
    }),
  };
}

/** For a test's failure message: the paragraphs, and what to do */
export function describeReview({ repeated }: ReviewCheckResult) {
  if (!repeated.length) return '';
  return [
    ...repeated.map((paragraph) => `REVIEW.md repeats: ${paragraph}`),
    "Take it out: the reviewer has it from the review base in Cardan UI's",
    'plugins/cardan/agents/cardan-reviewer.md. Keep only what this repository adds or excepts.',
  ].join('\n');
}
