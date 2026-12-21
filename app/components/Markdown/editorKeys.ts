import type { InjectionKey, Ref } from 'vue';
/**
 * MarkdownEditor's keys, without the editor's code: the toolbar and a
 * project's page read them before Tiptap is loaded.
 */

export type MarkdownEditorFormat =
  | 'bold'
  | 'italic'
  | 'code'
  | 'heading2'
  | 'heading3'
  | 'heading4'
  | 'bulletList'
  | 'orderedList'
  | 'outdent'
  | 'indent'
  | 'blockquote'
  | 'codeBlock'
  | 'link'
  | 'undo'
  | 'redo';

/**
 * The editor's keymap, as ProseMirror key names (`Mod` is Cmd on macOS, Ctrl
 * elsewhere). Nothing is bound to Option (Alt) with a letter, Enter or an
 * arrow up or down, nor to Tab: those are the page's.
 */
export function markdownEditorShortcuts(
  mac: boolean,
): Partial<Record<MarkdownEditorFormat, string>> {
  return {
    bold: 'Mod-b',
    italic: 'Mod-i',
    code: 'Mod-e',
    // Ctrl+Alt is AltGr on Windows and Linux, which types a character
    heading2: mac ? 'Mod-Alt-2' : 'Ctrl-Shift-2',
    heading3: mac ? 'Mod-Alt-3' : 'Ctrl-Shift-3',
    heading4: mac ? 'Mod-Alt-4' : 'Ctrl-Shift-4',
    bulletList: 'Mod-Shift-8',
    orderedList: 'Mod-Shift-7',
    outdent: 'Mod-[',
    indent: 'Mod-]',
    blockquote: 'Mod-Shift-b',
    codeBlock: mac ? 'Mod-Alt-c' : undefined,
    link: 'Mod-k',
    undo: 'Mod-z',
    redo: 'Mod-Shift-z',
  };
}

/** `Mod-Shift-8` as the keys of the user's platform: `['Ctrl', 'Shift', '8']` */
export function shortcutKeys(shortcut: string, mac: boolean) {
  const names: Record<string, string> = {
    Mod: mac ? '⌘' : 'Ctrl',
    Ctrl: 'Ctrl',
    Alt: mac ? '⌥' : 'Alt',
    Shift: mac ? '⇧' : 'Shift',
  };

  return shortcut
    .split('-')
    .map((key) => names[key] ?? (key.length === 1 ? key.toUpperCase() : key));
}

/** `Mod-Shift-8` as an `aria-keyshortcuts` value: `Control+Shift+8` */
export function ariaShortcut(shortcut: string, mac: boolean) {
  const names: Record<string, string> = {
    Mod: mac ? 'Meta' : 'Control',
    Ctrl: 'Control',
  };

  return shortcut
    .split('-')
    .map((key) => names[key] ?? (key.length === 1 ? key.toUpperCase() : key))
    .join('+');
}

export function isMac() {
  return /Mac|iP(hone|ad|od)/.test(navigator.platform);
}

/**
 * Keys the editor leaves alone, whatever an extension binds: Tab (focus moves
 * on, in a list and a table too), a key the page has cancelled, AltGr
 * (Ctrl+Alt off macOS, which types a character), and Option (Alt) with a
 * letter, Enter or an arrow up or down, which are the page's shortcuts.
 */
export function isPageKey(event: KeyboardEvent, mac = isMac()) {
  if (event.defaultPrevented || event.key === 'Tab') return true;
  if (!event.altKey || event.metaKey) return false;
  if (event.ctrlKey) return !mac;

  return (
    /^Key[A-Z]$/.test(event.code) ||
    ['Enter', 'ArrowUp', 'ArrowDown'].includes(event.key)
  );
}

export function isTabForward(event: KeyboardEvent) {
  return (
    event.key === 'Tab' &&
    !event.defaultPrevented &&
    !event.shiftKey &&
    !event.ctrlKey &&
    !event.metaKey
  );
}

/** Whether the field is disabled, for a node view, which `editor.isEditable` does not update */
export const editorDisabledKey: InjectionKey<Ref<boolean>> = Symbol(
  'markdownEditorDisabled',
);

/**
 * The code blocks' language selects Tab walks from the text. Firefox skips
 * a control in a contenteditable; this can go once it tabs to one.
 */
export function codeLanguages(root: Element) {
  return Array.from(
    root.querySelectorAll<HTMLSelectElement>(
      '.markdown-editor-code-block select:enabled',
    ),
  );
}
