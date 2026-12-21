import { Plugin, PluginKey } from '@tiptap/pm/state';
import type { EditorState } from '@tiptap/pm/state';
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

function decorations(state: EditorState) {
  if (!hljs) return DecorationSet.empty;

  const found: Decoration[] = [];
  state.doc.descendants((node, pos) => {
    if (node.type.name !== 'codeBlock') return true;

    const language = node.attrs.language as string | null;
    if (language && hljs!.getLanguage(language)) {
      found.push(...decorate(node.textContent, language, pos + 1));
    }
    return false;
  });

  return DecorationSet.create(state.doc, found);
}

/** Colours a code block in a language `highlight.ts` knows, as MarkdownPreview does */
export function highlightPlugin() {
  return new Plugin<DecorationSet>({
    key,
    state: {
      init: (_, state) => decorations(state),
      apply: (tr, set, _, state) =>
        tr.docChanged || tr.getMeta(key) ? decorations(state) : set,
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
