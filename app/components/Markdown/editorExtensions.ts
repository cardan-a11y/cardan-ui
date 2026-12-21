import {
  Extension,
  Mark,
  Node,
  extensions as coreExtensions,
  markInputRule,
  mergeAttributes,
} from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';
import { codeLanguages, isMac, isPageKey, isTabForward } from './editorKeys';
import { highlightPlugin } from './editorHighlight';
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

/** Whether an image may load: MarkdownPreview's rule, for the page's origin and `hosts` */
export function imageLoads(src: string, hosts: readonly string[]) {
  if (/^data:image\//i.test(src)) return true;

  const origins = hosts.map((host) => {
    try {
      return new URL(host.includes('://') ? host : `https://${host}`).origin;
    } catch {
      return undefined;
    }
  });

  try {
    const { origin } = new URL(src, window.location.origin);
    return origin === window.location.origin || origins.includes(origin);
  } catch {
    return false;
  }
}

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

    return imageLoads(String(src), this.options.hosts())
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

const Kbd = Mark.create({
  name: 'kbd',
  excludes: '_',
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

// Tiptap binds Option+D on macOS (delete forward), which a page may bind
const Keymap = coreExtensions.Keymap.extend({
  addKeyboardShortcuts() {
    const { 'Alt-d': _, ...shortcuts } = this.parent?.() ?? {};
    return shortcuts;
  },
});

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

  addProseMirrorPlugins: () => [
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
  ],
});

export function markdownEditorExtensions(options: Options) {
  return [
    // First, as Tiptap lists its own: every other extension's keys come before
    Keymap,
    StarterKit.configure({
      underline: false,
      codeBlock: false,
      // An empty paragraph only after a block the caret cannot leave downwards
      trailingNode: {
        notAfter: ['heading', 'bulletList', 'orderedList', 'blockquote'],
      },
      link: {
        openOnClick: false,
        autolink: false,
        linkOnPaste: false,
        HTMLAttributes: { target: null, rel: null },
      },
    }),
    CodeBlock,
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
