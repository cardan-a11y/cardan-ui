import { Plugin, PluginKey } from '@tiptap/pm/state';
import type { EditorState, Transaction } from '@tiptap/pm/state';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { HLJSApi } from 'highlight.js';

const key = new PluginKey<DecorationSet>('markdownEditorHighlight');
let hljs: HLJSApi | undefined;

/** highlight.js's classes as decorations over a code block's text, from `from` */
function decorate(code: string, language: string, from: number) {
  const html = hljs!.highlight(code, { language, ignoreIllegals: true }).value;
  const body = new DOMParser().parseFromString(html, 'text/html').body;
  const decorations: Decoration[] = [];
  let offset = from;

  const walk = (parent: Node, classes: string[]) => {
    for (const child of Array.from(parent.childNodes)) {
      if (child instanceof Element) {
        walk(child, [...classes, child.className]);
      } else {
        const length = child.textContent?.length ?? 0;
        if (classes.length && length) {
          decorations.push(
            Decoration.inline(offset, offset + length, {
              class: classes.join(' '),
            }),
          );
        }
        offset += length;
      }
    }
  };

  walk(body, []);
  return decorations;
}

function blockDecorations(node: ProseMirrorNode, pos: number) {
  if (node.type.name !== 'codeBlock') return [];
  const language = node.attrs.language as string | null;
  return language && hljs!.getLanguage(language)
    ? decorate(node.textContent, language, pos + 1)
    : [];
}

function decorations(state: EditorState) {
  if (!hljs) return DecorationSet.empty;

  const found: Decoration[] = [];
  state.doc.descendants((node, pos) => {
    if (node.type.name !== 'codeBlock') return true;
    found.push(...blockDecorations(node, pos));
    return false;
  });

  return DecorationSet.create(state.doc, found);
}

/** The textblocks a transaction touched, by their position after it: a code block that became a paragraph too */
function changedBlocks(tr: Transaction) {
  const blocks = new Map<number, ProseMirrorNode>();
  const size = tr.doc.content.size;

  tr.mapping.maps.forEach((map, index) => {
    const rest = tr.mapping.slice(index + 1);
    map.forEach((_oldFrom, _oldTo, from, to) => {
      tr.doc.nodesBetween(
        Math.min(rest.map(from, -1), size),
        Math.min(rest.map(to, 1), size),
        (node, pos) => {
          if (!node.isTextblock) return true;
          blocks.set(pos, node);
          return false;
        },
      );
    });
  });

  return blocks;
}

/** The set after an edit: only the blocks it touched highlighted again */
function update(tr: Transaction, set: DecorationSet) {
  if (!hljs) return set;

  let next = set.map(tr.mapping, tr.doc);
  for (const [pos, node] of changedBlocks(tr)) {
    next = next
      .remove(next.find(pos, pos + node.nodeSize))
      .add(tr.doc, blockDecorations(node, pos));
  }
  return next;
}

/** Colours a code block in a language `highlight.ts` knows, as MarkdownPreview does */
export function highlightPlugin() {
  return new Plugin<DecorationSet>({
    key,
    state: {
      init: (_, state) => decorations(state),
      apply: (tr, set, _, state) =>
        tr.getMeta(key)
          ? decorations(state)
          : tr.docChanged
            ? update(tr, set)
            : set,
    },
    props: {
      decorations: (state) => key.getState(state),
    },
    view(view) {
      if (!hljs) {
        import('./highlight').then((module) => {
          hljs = module.hljs;
          if (!view.isDestroyed)
            view.dispatch(
              view.state.tr.setMeta(key, true).setMeta('addToHistory', false),
            );
        });
      }
      return {};
    },
  });
}
