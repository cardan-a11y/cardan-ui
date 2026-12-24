import { h, render } from 'vue';
import { useNuxtApp } from '#imports';
import { MarkdownNodes } from '../app/components/Markdown/markdownNodes';
import { parseMarkdown } from '../app/components/Markdown/renderer';
import type { MarkdownOptions } from '../app/components/Markdown/renderer';

/**
 * An untrusted text as MarkdownPreview renders it, in an element outside the
 * page
 */
export function renderMarkdown(
  content: string,
  options: Omit<MarkdownOptions, 'trusted'> = {},
) {
  const page = document.createElement('div');
  const nodes = h(MarkdownNodes, { tokens: parseMarkdown(content, options) });
  // Callout needs the app's plugins
  nodes.appContext = useNuxtApp().vueApp._context;
  render(nodes, page);

  return page;
}
