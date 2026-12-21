// Kept out of the renderer: MarkdownPreview imports it only for a text with a code block.
import hljs from 'highlight.js/lib/core';
import type { LanguageFn } from 'highlight.js';
import xml from 'highlight.js/lib/languages/xml';
import css from 'highlight.js/lib/languages/css';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import json from 'highlight.js/lib/languages/json';
import bash from 'highlight.js/lib/languages/bash';
import type { HighlightGrammar } from './highlightLanguages';

// One grammar per language in `HIGHLIGHT_LANGUAGES`, which the type holds to
const GRAMMARS: Record<HighlightGrammar, LanguageFn> = {
  xml,
  css,
  javascript,
  typescript,
  json,
  bash,
};

for (const [name, grammar] of Object.entries(GRAMMARS)) {
  hljs.registerLanguage(name, grammar);
}

export { hljs };
