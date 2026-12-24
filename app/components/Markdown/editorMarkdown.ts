import markdownit from 'markdown-it';
import type { Token } from 'markdown-it';
import {
  MarkdownParser,
  MarkdownSerializer,
  defaultMarkdownSerializer,
} from 'prosemirror-markdown';
import type { MarkdownSerializerState } from 'prosemirror-markdown';
import { Fragment } from '@tiptap/pm/model';
import type { Mark, Node as EditorNode, Schema } from '@tiptap/pm/model';
import {
  calloutExtension,
  DEFAULT_CALLOUT_COLOR,
  keyExtension,
  markExtension,
} from './extensions';
import type { CalloutAttributes } from './extensions';

/**
 * Markdown to MarkdownEditor's document and back, with markdown-it as
 * MarkdownPreview parses it. A block the user did not touch is written back
 * from its own source, so an edit rewrites only the block it is in.
 */

const md = markdownit({ html: false, linkify: true });
md.use(keyExtension);
md.use(calloutExtension);
md.use(markExtension);
// A cell holds paragraphs in the editor, inline text in markdown
md.core.ruler.push('cell_paragraphs', (state) => {
  const tokens: Token[] = [];

  for (const token of state.tokens) {
    if (token.type === 'th_close' || token.type === 'td_close') {
      tokens.push(new state.Token('paragraph_close', 'p', -1));
    }
    tokens.push(token);
    if (token.type === 'th_open' || token.type === 'td_open') {
      tokens.push(new state.Token('paragraph_open', 'p', 1));
    }
  }

  state.tokens = tokens;
});

/**
 * The addresses in a run of text that markdown-it's linkify makes a link of:
 * the offsets, the text as typed and the link's address
 */
export function bareLinks(text: string) {
  return (md.linkify.match(text) ?? []).flatMap((match) => {
    const href = md.normalizeLink(match.url);
    return md.validateLink(href)
      ? [
          {
            from: match.index,
            to: match.lastIndex,
            text: text.slice(match.index, match.lastIndex),
            href,
          },
        ]
      : [];
  });
}

function isTight(tokens: readonly Token[], index: number) {
  const { level } = tokens[index]!;

  for (let i = index + 1; tokens[i] && tokens[i]!.level > level; i++) {
    const token = tokens[i]!;
    if (token.type === 'paragraph_open' && token.level === level + 2) {
      return token.hidden;
    }
  }
  return true;
}

function cellAlign(token: Token) {
  const style = token.attrGet('style');
  return { align: /text-align:(\w+)/.exec(String(style ?? ''))?.[1] ?? null };
}

function createParser(schema: Schema) {
  return new MarkdownParser(schema, md, {
    paragraph: { block: 'paragraph' },
    blockquote: { block: 'blockquote' },
    callout: {
      block: 'callout',
      getAttrs: (token) => {
        const { color, icon = null } = token.meta?.callout as CalloutAttributes;
        return { color, icon };
      },
    },
    list_item: { block: 'listItem' },
    bullet_list: {
      block: 'bulletList',
      getAttrs: (_, tokens, index) => ({ tight: isTight(tokens, index) }),
    },
    ordered_list: {
      block: 'orderedList',
      getAttrs: (token, tokens, index) => ({
        start: Number(token.attrGet('start') ?? 1),
        tight: isTight(tokens, index),
      }),
    },
    heading: {
      block: 'heading',
      getAttrs: (token) => ({ level: Number(token.tag.slice(1)) }),
    },
    code_block: { block: 'codeBlock', noCloseToken: true },
    fence: {
      block: 'codeBlock',
      getAttrs: (token) => ({ language: token.info.trim() || null }),
      noCloseToken: true,
    },
    hr: { node: 'horizontalRule' },
    image: {
      node: 'image',
      getAttrs: (token) => ({
        src: token.attrGet('src'),
        title: token.attrGet('title') || null,
        alt: token.content || null,
      }),
    },
    hardbreak: { node: 'hardBreak' },
    table: { block: 'table' },
    thead: { ignore: true },
    tbody: { ignore: true },
    tr: { block: 'tableRow' },
    th: { block: 'tableHeader', getAttrs: cellAlign },
    td: { block: 'tableCell', getAttrs: cellAlign },
    em: { mark: 'italic' },
    strong: { mark: 'bold' },
    s: { mark: 'strike' },
    mark: { mark: 'highlight' },
    kbd: { mark: 'kbd' },
    code_inline: { mark: 'code', noCloseToken: true },
    link: {
      mark: 'link',
      getAttrs: (token, tokens, index) => ({
        href: token.attrGet('href'),
        title: token.attrGet('title') || null,
        // A bare address, written back as it was typed
        bare: token.markup === 'linkify' ? tokens[index + 1]!.content : null,
      }),
    },
  });
}

const { nodes, marks } = defaultMarkdownSerializer;
const toggled = { mixable: true, expelEnclosingWhitespace: true };
const ALIGN: Record<string, string> = {
  left: ':--',
  center: ':-:',
  right: '--:',
};

/** The text of a link's only node */
function linkedText(parent: EditorNode, index: number) {
  const node = parent.maybeChild(index);
  const link = node?.marks.at(-1);

  if (!node?.isText || link?.type.name !== 'link') return undefined;
  for (const beside of [index - 1, index + 1]) {
    if (beside < 0 || beside >= parent.childCount) continue;
    if (link.isInSet(parent.child(beside).marks)) return undefined;
  }

  return { text: node.text!, link };
}

/** `''`: the text is its own link (linkify); `'<'`: an autolink; else `'['` */
function linkOpening(parent: EditorNode, index: number) {
  const linked = linkedText(parent, index);
  if (!linked || linked.link.attrs.title) return '[';
  if (linked.link.attrs.bare === linked.text) return '';

  const { href } = linked.link.attrs;
  return /^\w+:/.test(href) && href === linked.text ? '<' : '[';
}

// The source line of a quote (`> -- W3C`) is our notation, not a list marker
const ESCAPED_SOURCE = /^((?:> ?)+)\\-- /gm;

/** An address as markdown-it reads it in a link: no space, `<` or `>` */
function encodedAddress(href: string) {
  return href.replace(/[\s<>]/g, encodeURIComponent);
}

const ENTITY = /&(?=(?:#x[\da-f]{1,6}|#\d{1,7}|[a-z][a-z\d]{1,31});)/gi;
/** What starts marked text (`==text==`) */
const MARKED = /=(?==+(?:[^\s=]|$))/g;

/** Text at the start of a line, where markdown reads a list, a heading, a table or a callout */
function escapedLine(state: MarkdownSerializerState, text: string) {
  return state
    .esc(text.replace(/^[ \t]+(?=\S)/, ''), true)
    .replace(/^(\d+)([.)])(?=\s|$)/, '$1\\$2')
    .replace(/^(?:\+$|[=|]|:(?=-|::+(?:callout|\s*$)))/, '\\$&');
}

function startsLine(parent: EditorNode, index: number) {
  if (index > 0) return parent.child(index - 1).type.name === 'hardBreak';
  return parent.type.name !== 'heading' && !parent.child(0).marks.length;
}

/** The marks of the nearest content beside a line break, `step` before or after it */
function marksBeside(parent: EditorNode, index: number, step: 1 | -1) {
  let node = parent.maybeChild(index + step);
  for (let i = index + step; node; node = parent.maybeChild((i += step))) {
    const blank = node.isText && !node.text!.trim();
    if (node.type.name !== 'hardBreak' && !blank) return node.marks;
  }
  return undefined;
}

/** A line break as markdown can write it: between content, in the marks around it */
function writableBreak(parent: EditorNode, index: number, asSpace: boolean) {
  const node = parent.child(index);
  const before = marksBeside(parent, index, -1) ?? [];
  const after = marksBeside(parent, index, 1);
  if (!after) return [];

  const marks: readonly Mark[] = before.filter(
    (mark) => !['code', 'kbd'].includes(mark.type.name) && mark.isInSet(after),
  );
  return [asSpace ? node.type.schema.text(' ', marks) : node.mark(marks)];
}

/**
 * The block with only what markdown can write: no line break in a heading or a
 * table cell, no empty first line in a list item that starts with a block
 */
function writable(node: EditorNode, inCell = false): EditorNode {
  if (node.isLeaf || node.type.spec.code) return node;

  const cell = inCell || ['tableCell', 'tableHeader'].includes(node.type.name);
  const children: EditorNode[] = [];
  node.forEach((child, _, index) => {
    if (child.type.name === 'hardBreak') {
      const asSpace = cell || node.type.name === 'heading';
      children.push(...writableBreak(node, index, asSpace));
    } else {
      children.push(writable(child, cell));
    }
  });

  if (node.type.name === 'listItem') {
    while (
      children.length > 1 &&
      children[0]!.type.name === 'paragraph' &&
      !children[0]!.content.size
    ) {
      children.shift();
    }
  }

  return node.copy(Fragment.fromArray(children));
}

function serializeBlock(schema: Schema, node: EditorNode): string {
  return serializer
    .serialize(schema.node('doc', null, [writable(node)]))
    .replace(ESCAPED_SOURCE, '$1-- ');
}

const serializer: MarkdownSerializer = new MarkdownSerializer(
  {
    paragraph: nodes.paragraph!,
    blockquote: nodes.blockquote!,
    callout(state, node) {
      const blocks: string[] = [];
      node.forEach((block) =>
        blocks.push(serializeBlock(block.type.schema, block)),
      );
      const text = blocks.join('\n\n');
      // Longer than any run in the text, which would close it
      const runs = text.match(/:{3,}/g) ?? [];
      const colons = ':'.repeat(
        Math.max(3, ...runs.map((run) => run.length + 1)),
      );
      const { color, icon } = node.attrs;
      const attributes = [
        color !== DEFAULT_CALLOUT_COLOR && `color="${color}"`,
        icon && `icon="${icon}"`,
      ].filter(Boolean);
      state.write(
        `${colons}callout${attributes.length ? `{${attributes.join(' ')}}` : ''}\n`,
      );
      state.text(text, false);
      state.ensureNewLine();
      state.write(colons);
      state.closeBlock(node);
    },
    heading: nodes.heading!,
    listItem: nodes.list_item!,
    image: nodes.image!,
    hardBreak: nodes.hard_break!,
    // An address that is its own link is written as it is, not escaped
    text(state, node, parent, index) {
      const opening = linkOpening(parent, index);
      if (opening === '<') state.text(encodedAddress(node.text!), false);
      else if (opening === '') state.text(node.text!, false);
      else if (startsLine(parent, index)) {
        state.text(escapedLine(state, node.text!), false);
      } else state.text(node.text!);
    },
    horizontalRule(state, node, parent, index) {
      // `- ---` is a rule of its own, not one in a list item
      state.write(parent.type.name === 'listItem' && !index ? '***' : '---');
      state.closeBlock(node);
    },
    bulletList(state, node) {
      state.renderList(node, '  ', () => '- ');
    },
    orderedList(state, node) {
      const start: number = node.attrs.start || 1;
      const width = String(start + node.childCount - 1).length + 2;
      state.renderList(node, ' '.repeat(width), (index) =>
        `${start + index}. `.padEnd(width),
      );
    },
    codeBlock(state, node) {
      const runs = node.textContent.match(/`{3,}/g) ?? [];
      const fence = '`'.repeat(
        Math.max(3, ...runs.map((run) => run.length + 1)),
      );
      state.write(`${fence}${node.attrs.language ?? ''}\n`);
      state.text(node.textContent, false);
      state.ensureNewLine();
      state.write(fence);
      state.closeBlock(node);
    },
    table(state, node) {
      const cell = (content: EditorNode) => {
        const paragraphs: string[] = [];
        content.forEach((paragraph) => {
          paragraphs.push(serializeBlock(paragraph.type.schema, paragraph));
        });
        return paragraphs
          .join(' ')
          .replace(/\n/g, ' ')
          .replace(/(?<!\\)\|/g, '\\|');
      };
      const row = (cells: string[]) => {
        state.write(`| ${cells.join(' | ')} |`);
        state.ensureNewLine();
      };

      node.forEach((tableRow, _, index) => {
        const cells: string[] = [];
        const rules: string[] = [];
        tableRow.forEach((tableCell) => {
          cells.push(cell(tableCell));
          rules.push(ALIGN[tableCell.attrs.align] ?? '---');
        });
        row(cells);
        if (index === 0) row(rules);
      });
      state.closeBlock(node);
    },
  },
  {
    italic: { open: '*', close: '*', ...toggled },
    bold: { open: '**', close: '**', ...toggled },
    strike: { open: '~~', close: '~~', ...toggled },
    highlight: { open: '==', close: '==', ...toggled },
    kbd: { open: '[[', close: ']]' },
    code: marks.code!,
    link: {
      open: (_state, _link, parent, index) => linkOpening(parent, index),
      close(_state, link, parent, index) {
        const opening = linkOpening(parent, index - 1);
        if (opening === '') return '';
        if (opening === '<') return '>';

        const href = encodedAddress(String(link.attrs.href))
          .replace(ENTITY, '\\&')
          .replace(/[()"]/g, '\\$&');
        const title = link.attrs.title
          ? ` "${String(link.attrs.title).replace(/"/g, '\\"')}"`
          : '';
        return `](${href}${title})`;
      },
      mixable: true,
    },
  },
  {
    hardBreakNodeName: 'hardBreak',
    escapeExtraCharacters: new RegExp(
      `${ENTITY.source}|${MARKED.source}`,
      'gi',
    ),
  },
);

type Source = { text: string; index: number };

export type MarkdownCodec = {
  /** The document of a text; `keep()` then ties its blocks to their source */
  parse: (text: string) => EditorNode;
  /** Call with the document as the editor holds it, after `parse()` */
  keep: (document: EditorNode) => void;
  serialize: (document: EditorNode) => string;
};

export function createMarkdownCodec(schema: Schema): MarkdownCodec {
  const parser = createParser(schema);
  let sources = new WeakMap<EditorNode, Source>();
  /** The blocks as loaded, by index */
  let kept: EditorNode[] = [];
  let gaps: string[] = [];
  let parsed: { blocks: string[]; gaps: string[] } | undefined;

  function parse(text: string) {
    const document = parser.parse(text);
    const lines = text.split('\n');
    const offsets = [0];
    for (const line of lines) offsets.push(offsets.at(-1)! + line.length + 1);

    const blocks = md
      .parse(text, {})
      .filter((token) => token.level === 0 && token.nesting >= 0 && token.map);

    parsed = undefined;
    if (blocks.length !== document.childCount) return document;

    parsed = { blocks: [], gaps: [] };
    let at = 0;

    for (const block of blocks) {
      const from = block.map![0];
      let to = block.map![1];
      // A list's map takes the blank lines after it
      while (to > from && lines[to - 1]!.trim() === '') to--;
      const end = Math.min(offsets[to]! - 1, text.length);

      parsed.gaps.push(text.slice(at, offsets[from]));
      parsed.blocks.push(text.slice(offsets[from], end));
      at = end;
    }
    parsed.gaps.push(text.slice(at));

    return document;
  }

  function keep(document: EditorNode) {
    sources = new WeakMap();
    kept = [];
    gaps = parsed?.gaps ?? [];

    parsed?.blocks.forEach((text, index) => {
      const node = document.maybeChild(index);
      if (!node) return;
      sources.set(node, { text, index });
      kept[index] = node;
    });
  }

  /** A block's source; an undo rebuilds a block, which equals the one loaded at its place */
  function sourceOf(node: EditorNode, index: number) {
    const source = sources.get(node);
    if (source) return source;

    const loaded = kept[index];
    if (!loaded || !loaded.eq(node)) return undefined;
    const found = sources.get(loaded);
    if (found) sources.set(node, found);
    return found;
  }

  function serialize(document: EditorNode) {
    const used = new Set<number>();
    const tail = gaps.length - 1;
    let out = '';
    let previous: number | undefined;
    let first = true;

    document.forEach((node, _, index) => {
      const source = sourceOf(node, index);
      const text = source?.text ?? serializeBlock(schema, node);
      // An empty paragraph or heading, such as the one the editor keeps at the end
      const blank =
        node.isTextblock && !node.content.size && !node.type.spec.code;
      if (!source && (blank || !text)) return;

      const follows =
        !!source &&
        (first ? source.index === 0 : source.index === (previous ?? -2) + 1);

      if (follows) {
        used.add(source!.index);
        out += gaps[source!.index];
      } else if (!first) {
        out += '\n\n';
      }

      out += text;
      previous = source?.index;
      first = false;
    });

    if (previous !== undefined && previous === tail - 1) {
      used.add(tail);
      out += gaps[tail];
    }

    // What stands between blocks and is not blank, a link definition, is kept
    gaps.forEach((gap, index) => {
      if (!used.has(index) && gap.trim()) out += `\n\n${gap.trim()}`;
    });

    return out;
  }

  return { parse, keep, serialize };
}
