import type { HLJSApi } from 'highlight.js';

/**
 * The code with highlight.js's `<span>`s, in an element outside the page to
 * read them from; nothing for a language without a grammar. In the browser
 * only.
 */
export function highlightedCode(hljs: HLJSApi, code: string, language: string) {
  if (!hljs.getLanguage(language)) return undefined;

  const { value } = hljs.highlight(code, { language, ignoreIllegals: true });
  // In an element: the parser drops the spaces a document starts with
  const page = new DOMParser().parseFromString(
    '<code>' + value + '</code>',
    'text/html',
  );

  return page.querySelector('code')!;
}
