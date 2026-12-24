import { h } from 'vue';
import type { FunctionalComponent, VNode } from 'vue';
import type { Token } from 'markdown-it';
import type { HLJSApi } from 'highlight.js';
import { VideoPlayer } from '#components';
import MarkdownCallout from './MarkdownCallout.vue';
import { markdownMeta } from './extensions';
import { highlightedCode } from './highlightedCode';
import { VIDEO_TOKENS } from './renderer';

type Child = VNode | string;

/** Joins a string to the one before it: the server's HTML has one text there */
function append(children: Child[], ...added: Child[]) {
  for (const child of added) {
    const last = children.at(-1);

    if (typeof child === 'string' && typeof last === 'string') {
      children[children.length - 1] = last + child;
    } else if (child !== '') {
      children.push(child);
    }
  }
}

function attributes(token: Token) {
  return Object.fromEntries(
    (token.attrs ?? []).map(([name, value]) => [name, String(value)]),
  );
}

function element(token: Token, children: Child[] = []) {
  const [first, ...rest] = children;

  return h(
    token.tag,
    attributes(token),
    typeof first === 'string' && !rest.length ? first : children,
  );
}

function highlighted(parent: Node): Child[] {
  return Array.from(parent.childNodes, (child) =>
    child instanceof Element
      ? h('span', { class: child.className }, highlighted(child))
      : (child.textContent ?? ''),
  );
}

function codeText(token: Token, hljs?: HLJSApi): Child[] {
  const { language } = markdownMeta(token);
  const code =
    hljs && language && highlightedCode(hljs, token.content, language);

  return code ? highlighted(code) : [token.content];
}

/** An image's alt text: its markdown without the markup */
function plainText(tokens: Token[]): string {
  return tokens
    .map(({ type, content, children }) => {
      if (type === 'image') return plainText(children ?? []);
      if (type === 'softbreak' || type === 'hardbreak') return '\n';
      return ['text', 'code_inline'].includes(type) ? content : '';
    })
    .join('');
}

/** The tokens next to `index`, without the hidden ones that open nothing */
function neighbour(tokens: Token[], index: number, step: 1 | -1) {
  let at = index + step;
  while (tokens[at]?.hidden && tokens[at]?.nesting === 0) at += step;
  return tokens[at];
}

/** A block under the text of a tight list item starts on a line of its own */
function breakBefore(tokens: Token[], index: number) {
  const { block, nesting } = tokens[index]!;
  const before = neighbour(tokens, index, -1);

  return block && nesting !== -1 && before?.hidden && before.nesting === -1
    ? '\n'
    : '';
}

/** Blocks stand on lines of their own, as in markdown-it's HTML */
function breakAfter(tokens: Token[], index: number) {
  const { block, nesting, tag } = tokens[index]!;
  const next = neighbour(tokens, index, 1);
  const holdsTextOrNothing =
    nesting === 1 &&
    next &&
    (next.type === 'inline' ||
      next.hidden ||
      (next.nesting === -1 && next.tag === tag));

  return block && !holdsTextOrNothing ? '\n' : '';
}

/**
 * The tokens of an untrusted text as Vue nodes, so Vue escapes every text and
 * attribute. Raw HTML, which only a trusted text has, would show as text.
 */
export function markdownNodes(tokens: Token[], hljs?: HLJSApi): Child[] {
  const root: Child[] = [];
  const parents: { token: Token; children: Child[] }[] = [];
  let videos = 0;
  const add = (...added: Child[]) =>
    append(parents.at(-1)?.children ?? root, ...added);

  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]!;
    const { callout, video } = markdownMeta(token);

    if (token.type === 'inline') {
      add(...markdownNodes(token.children ?? [], hljs));
    } else if (token.hidden) {
      continue;
    } else if (video) {
      // Another video in the same place is another player
      const key = `${videos++}:${video}`;
      add(h(VideoPlayer, { key, url: video, loading: 'lazy' }));
      index += VIDEO_TOKENS - 1;
    } else if (callout) {
      const close = tokens.findIndex(
        ({ type }, at) => at > index && type === 'callout_close',
      );
      const text = tokens.slice(index + 1, close);
      add(
        h(MarkdownCallout, callout, () =>
          h('div', { class: 'cardan-prose-flow' }, markdownNodes(text, hljs)),
        ),
      );
      index = close;
    } else if (token.type === 'image') {
      const alt = plainText(token.children ?? []);
      add(h('img', { ...attributes(token), alt }));
    } else if (token.type === 'code_inline') {
      add(element(token, [token.content]));
    } else if (token.type === 'code_block') {
      // Its token's tag is that of the `<code>` in it
      add(h('pre', attributes(token), [h('code', token.content)]), '\n');
    } else if (token.type === 'code_text') {
      add(...codeText(token, hljs));
    } else if (token.type === 'softbreak') {
      add('\n');
    } else if (token.type === 'hardbreak') {
      add(h('br'), '\n');
    } else if (!token.tag) {
      add(token.content);
    } else if (token.nesting === 1) {
      add(breakBefore(tokens, index));
      parents.push({ token, children: [] });
      add(breakAfter(tokens, index));
    } else if (token.nesting === -1) {
      const { token: open, children } = parents.pop()!;
      add(element(open, children), breakAfter(tokens, index));
    } else {
      add(
        breakBefore(tokens, index),
        element(token),
        breakAfter(tokens, index),
      );
    }
  }

  return root;
}

export const MarkdownNodes: FunctionalComponent<{
  tokens: Token[];
  hljs?: HLJSApi;
}> = ({ tokens, hljs }) => markdownNodes(tokens, hljs);
MarkdownNodes.props = ['tokens', 'hljs'];
