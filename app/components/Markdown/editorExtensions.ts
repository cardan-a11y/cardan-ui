import {
  Extension,
  Mark,
  Node,
  markInputRule,
  mergeAttributes,
} from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';
import type { EditorState, Transaction } from '@tiptap/pm/state';
import { Mark as PMMark } from '@tiptap/pm/model';
import type { MarkType, Node as PMNode } from '@tiptap/pm/model';
import { codeLanguages, isMac, isPageKey, isTabForward } from './editorKeys';
import { highlightPlugin } from './editorHighlight';
import {
  calloutAttributes,
  DEFAULT_CALLOUT_COLOR,
  imageLoads,
} from './extensions';
import { bareLinks } from './editorMarkdown';
import MarkdownEditorCallout from './MarkdownEditorCallout.vue';
import MarkdownEditorCodeBlock from './MarkdownEditorCodeBlock.vue';
import StarterKit from '@tiptap/starter-kit';
import { CodeBlock as StockCodeBlock } from '@tiptap/extension-code-block';
import { VueNodeViewRenderer } from '@tiptap/vue-3';
import {
  Table,
  TableCell,
  TableHeader,
  TableRow,
} from '@tiptap/extension-table';

/** Below the other marks' priority: the serializer writes the last mark innermost */
const INNERMOST = 50;

const Image = Node.create<{ hosts: () => readonly string[] }>({
  name: 'image',
  inline: true,
  group: 'inline',
  atom: true,
  draggable: true,

  addOptions: () => ({ hosts: () => [] }),

  addAttributes: () => ({
    src: { default: null },
    alt: { default: null },
    title: { default: null },
  }),

  parseHTML: () => [{ tag: 'img[src]' }],

  // An image from another host is its alt text, as MarkdownPreview's link is
  renderHTML({ node, HTMLAttributes }) {
    const { src, alt } = node.attrs;

    return imageLoads(String(src), window.location.origin, this.options.hosts())
      ? ['img', mergeAttributes(HTMLAttributes)]
      : ['span', { class: 'markdown-editor-blocked-image' }, alt || src];
  },
});

const CodeBlock = StockCodeBlock.extend({
  addNodeView: () => VueNodeViewRenderer(MarkdownEditorCodeBlock),
  addProseMirrorPlugins() {
    return [...(this.parent?.() ?? []), highlightPlugin()];
  },
});

/** Blocks of one line in markdown: Shift+Enter adds no break there */
const ONE_LINE = ['heading', 'tableCell', 'tableHeader'];

/**
 * StarterKit's inline code excludes every other mark; markdown has it in a
 * link, bold, italic, struck and marked text. Its line break goes in a
 * heading and a table cell too, where Shift+Enter does nothing here.
 */
const Kit = StarterKit.extend({
  addExtensions() {
    return (this.parent?.() ?? []).map((extension) => {
      if (extension.name === 'code') {
        return extension.extend({ excludes: 'code kbd', priority: INNERMOST });
      }
      if (extension.name === 'hardBreak') {
        return extension.extend({
          addKeyboardShortcuts() {
            const add = () =>
              ONE_LINE.some((name) => this.editor.isActive(name)) ||
              this.editor.commands.setHardBreak();

            return { 'Mod-Enter': add, 'Shift-Enter': add };
          },
        });
      }
      return extension;
    });
  },
});

const Callout = Node.create({
  name: 'callout',
  content: 'block+',
  defining: true,

  addAttributes: () => ({
    color: {
      default: DEFAULT_CALLOUT_COLOR,
      parseHTML: (element) => calloutAttributes(element.dataset.callout).color,
      renderHTML: ({ color }) => ({ 'data-callout': color }),
    },
    icon: {
      default: null,
      parseHTML: (element) =>
        calloutAttributes(undefined, element.dataset.calloutIcon).icon ?? null,
      renderHTML: ({ icon }) => (icon ? { 'data-callout-icon': icon } : {}),
    },
  }),

  parseHTML: () => [{ tag: 'div[data-callout]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', HTMLAttributes, 0],
  addNodeView: () => VueNodeViewRenderer(MarkdownEditorCallout),
});

// A callout is no `block`: its notation is read at the top level only
const Document = Node.create({
  name: 'doc',
  topNode: true,
  content: '(block | callout)+',
});

const Kbd = Mark.create({
  name: 'kbd',
  priority: INNERMOST,
  // markdown-it reads no link around `[[…]]`: it takes the key for a nested link
  excludes: 'kbd code link',
  inclusive: false,
  parseHTML: () => [{ tag: 'kbd' }],
  renderHTML: () => ['kbd', 0],

  addInputRules() {
    return [markInputRule({ find: /(\[\[([^[\]\n]+)\]\])$/, type: this.type })];
  },
});

const Highlight = Mark.create({
  name: 'highlight',
  parseHTML: () => [{ tag: 'mark' }],
  renderHTML: () => ['mark', 0],

  addInputRules() {
    return [
      markInputRule({
        find: /(?:^|\s)(==(?!\s+==)([^=]+)==)$/,
        type: this.type,
      }),
    ];
  },
});

/** What markdown keeps that the stock nodes and marks have no attribute for */
const MarkdownAttributes = Extension.create({
  name: 'markdownAttributes',

  addGlobalAttributes: () => [
    {
      types: ['bulletList', 'orderedList'],
      attributes: { tight: { default: true, rendered: false } },
    },
    {
      types: ['link'],
      attributes: { bare: { default: null, rendered: false } },
    },
    {
      types: ['tableCell', 'tableHeader'],
      attributes: {
        align: {
          default: null,
          parseHTML: (element) => element.style.textAlign || null,
          renderHTML: ({ align }) =>
            align ? { style: `text-align: ${align}` } : {},
        },
      },
    },
  ],
});

type Run = { from: number; text: string; marks: readonly PMMark[] };

/** The runs of plain text in a block that linkify reads: no code, no link of the user's */
function textRuns(block: PMNode, start: number, link: MarkType) {
  const runs: Run[] = [];
  let run: Run | undefined;

  block.forEach((child, offset) => {
    const own = child.marks.some(
      (mark) => mark.type.spec.code || (mark.type === link && !mark.attrs.bare),
    );
    if (!child.isText || own) {
      run = undefined;
      return;
    }
    const marks = child.marks.filter((mark) => mark.type !== link);
    if (run && PMMark.sameSet(run.marks, marks)) run.text += child.text;
    else runs.push((run = { from: start + offset, text: child.text!, marks }));
  });

  return runs;
}

/** The bare links in a range now: offsets, text and address */
function linkedNow(
  state: EditorState,
  from: number,
  to: number,
  link: MarkType,
) {
  const found: { from: number; to: number; text: string; href: string }[] = [];
  state.doc.nodesBetween(from, to, (node, pos) => {
    const mark = link.isInSet(node.marks);
    if (!node.isText || !mark) return;
    const last = found.at(-1);
    if (last && last.to === pos && last.href === mark.attrs.href) {
      last.to += node.nodeSize;
      last.text += node.text;
    } else {
      found.push({
        from: pos,
        to: pos + node.nodeSize,
        text: node.text!,
        href: mark.attrs.href,
      });
    }
  });
  return found;
}

/**
 * Shows a bare address as a link while it is typed, where markdown-it's
 * linkify would link it, with `bare` so the value keeps it as typed
 */
function bareLinkPlugin(link: MarkType) {
  return new Plugin({
    appendTransaction(transactions, before, state) {
      if (!transactions.some((tr) => tr.docChanged)) return null;
      const start = before.doc.content.findDiffStart(state.doc.content);
      if (start === null) return null;
      const end = Math.max(
        before.doc.content.findDiffEnd(state.doc.content)?.b ?? start,
        start,
      );

      let tr: Transaction | undefined;
      state.doc.nodesBetween(
        start,
        Math.min(end + 1, state.doc.content.size),
        (node, pos) => {
          if (!node.isTextblock) return true;
          if (node.type.spec.code) return false;

          // An address that became code is no link, as in MarkdownPreview
          node.forEach((child, offset) => {
            const bare = child.marks.find(
              (mark) => mark.type === link && mark.attrs.bare,
            );
            if (!bare || !child.marks.some((mark) => mark.type.spec.code)) {
              return;
            }
            const from = pos + 1 + offset;
            tr ??= state.tr;
            tr.removeMark(from, from + child.nodeSize, bare);
          });

          for (const run of textRuns(node, pos + 1, link)) {
            const to = run.from + run.text.length;
            const wanted = bareLinks(run.text).map((found) => ({
              ...found,
              from: run.from + found.from,
              to: run.from + found.to,
            }));
            const now = linkedNow(state, run.from, to, link);
            const same =
              wanted.length === now.length &&
              wanted.every(
                (want, index) =>
                  want.from === now[index]!.from &&
                  want.to === now[index]!.to &&
                  want.href === now[index]!.href,
              );
            if (same) continue;

            tr ??= state.tr;
            tr.removeMark(run.from, to, link);
            for (const want of wanted) {
              tr.addMark(
                want.from,
                want.to,
                link.create({ href: want.href, bare: want.text }),
              );
            }
          }
          return false;
        },
      );

      return tr ?? null;
    },
  });
}

type Options = {
  imageHosts: () => readonly string[];
  /** Mod+K: the component opens its link dialog */
  onLink: () => void;
};

const PageKeys = Extension.create<Options>({
  name: 'pageKeys',
  priority: 1000,

  addKeyboardShortcuts() {
    const mac = isMac();
    const heading = (level: 2 | 3 | 4) => () =>
      this.editor.commands.toggleHeading({ level });
    const always = (run: () => unknown) => () => {
      run();
      // Never the browser's own: Cmd+[ goes back a page
      return true;
    };

    return {
      'Mod-k': always(() => this.options.onLink()),
      // A text selection, where Tiptap's select-all has no block to format
      'Mod-a': () =>
        this.editor.commands.setTextSelection({
          from: 0,
          to: this.editor.state.doc.content.size,
        }),
      'Mod-]': always(() => this.editor.commands.sinkListItem('listItem')),
      'Mod-[': always(() => this.editor.commands.liftListItem('listItem')),
      ...(mac
        ? {}
        : {
            'Ctrl-Shift-2': heading(2),
            'Ctrl-Shift-3': heading(3),
            'Ctrl-Shift-4': heading(4),
          }),
    };
  },

  addProseMirrorPlugins() {
    return [
      bareLinkPlugin(this.editor.schema.marks.link!),
      new Plugin({
        props: {
          // A DOM handler that returns true skips ProseMirror's keymaps and
          // leaves the browser's default, where `handleKeyDown` would cancel it
          handleDOMEvents: {
            keydown: (view, event) => {
              if (isTabForward(event)) {
                const language = codeLanguages(view.dom)[0];
                if (language) {
                  event.preventDefault();
                  language.focus();
                  return true;
                }
              }
              return isPageKey(event);
            },
          },
        },
      }),
    ];
  },
});

export function markdownEditorExtensions(options: Options) {
  return [
    Kit.configure({
      underline: false,
      codeBlock: false,
      document: false,
      // An empty paragraph only after a block the caret cannot leave downwards
      trailingNode: {
        notAfter: [
          'heading',
          'bulletList',
          'orderedList',
          'blockquote',
          'callout',
        ],
      },
      link: {
        openOnClick: false,
        autolink: false,
        linkOnPaste: false,
        HTMLAttributes: { target: null, rel: null },
      },
    }),
    Document,
    CodeBlock,
    Callout,
    Table.configure({ resizable: false }),
    TableRow,
    TableHeader,
    TableCell,
    Image.configure({ hosts: options.imageHosts }),
    Kbd,
    Highlight,
    MarkdownAttributes,
    PageKeys.configure(options),
  ];
}
