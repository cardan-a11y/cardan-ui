export function escapeHTML(value?: string) {
  return value
    ?.replace(/&/g, '&amp;')
    ?.replace(/</g, '&lt;')
    ?.replace(/>/g, '&gt;')
    ?.replace(/"/g, '&quot;')
    ?.replace(/'/g, '&#x27;');
}

const CODE_BLOCK = /```[\s\S]*?```/g;
const CALLOUT_LINE = /^:{3,}(?:callout(?:\{[^{}\n]*\})?)?[ \t]*$/gm;
const HEADING = /^#{1,6}\s*/gm;
const BOLD = /(\*\*|__)(.*?)\1/g;
const ITALIC = /\*(?!\s)(.+?)(?<!\s)\*|(?<!\w)_(?!\s)(.+?)(?<!\s)_(?!\w)/g;
const STRIKETHROUGH = /~~(.*?)~~/g;
const INLINE_CODE = /`{1,3}([^`]+)`{1,3}/g;
const BLOCKQUOTE = /^>\s?/gm;
const LIST_MARKER = /^([-*+]\s+|\d+\.\s+)/gm;
const LINK_OR_IMAGE = /!?\[(.*?)\]\((.*?)\)/g;
const ATTRIBUTES = /\{[^}]+\}/g;
const HORIZONTAL_RULE = /^(-{3,}|\*{3,}|_{3,})$/gm;
const TABLE_PIPE = /\|/g;
const TABLE_RULE = /^-{3,}/gm;
const SPACES = /\s{2,}/g;

/**
 * The plain text of a markdown text, for a title or a meta description: the
 * syntax goes, a fenced code block with its code. The result is text, not
 * safe HTML: escape it before it goes into `v-html`.
 */
export function removeMarkdown(text?: string) {
  return text
    ?.replace(CODE_BLOCK, '')
    .replace(CALLOUT_LINE, '')
    .replace(HEADING, '')
    .replace(BOLD, '$2')
    .replace(ITALIC, '$1$2')
    .replace(STRIKETHROUGH, '$1')
    .replace(INLINE_CODE, '$1')
    .replace(BLOCKQUOTE, '')
    .replace(LIST_MARKER, '')
    .replace(LINK_OR_IMAGE, '$1')
    .replace(ATTRIBUTES, '')
    .replace(HORIZONTAL_RULE, '')
    .replace(TABLE_PIPE, '')
    .replace(TABLE_RULE, '')
    .replace(SPACES, ' ')
    .trim();
}
