/**
 * The languages of a code block: the grammar `highlight.ts` registers for
 * each, and the fence name and label of MarkdownEditor's Language select.
 * Without highlight.js, so the select lists them before it loads.
 */
export const HIGHLIGHT_LANGUAGES = [
  { value: 'html', label: 'HTML', grammar: 'xml' },
  { value: 'css', label: 'CSS', grammar: 'css' },
  { value: 'js', label: 'JavaScript', grammar: 'javascript' },
  { value: 'ts', label: 'TypeScript', grammar: 'typescript' },
  { value: 'json', label: 'JSON', grammar: 'json' },
  { value: 'bash', label: 'Bash', grammar: 'bash' },
] as const;

export type HighlightGrammar = (typeof HIGHLIGHT_LANGUAGES)[number]['grammar'];
