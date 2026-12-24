<script setup lang="ts">
/**
 * MarkdownEditor's text, on Tiptap, with its link dialog: loaded when an
 * editor is on the page. It reports each format's state to the toolbar,
 * which is the field's, and runs the format the toolbar asks for.
 */
import { Editor, EditorContent } from '@tiptap/vue-3';
import { EditorState } from '@tiptap/pm/state';
import { Slice } from '@tiptap/pm/model';
import type { EditorState as State } from '@tiptap/pm/state';
import { createMarkdownCodec } from './editorMarkdown';
import type { MarkdownCodec } from './editorMarkdown';
import { markdownEditorExtensions } from './editorExtensions';
import { editorDisabledKey, type MarkdownEditorFormat } from './editorKeys';
import { linkHref } from './editorLink';
import type { MarkdownEditorToolStates } from './MarkdownEditorToolbar.vue';

const {
  id,
  placeholder = undefined,
  attributes,
  disabled,
  readonly,
  autofocus,
} = defineProps<{
  id: string;
  placeholder?: string;
  /** The textbox's attributes, which the field works out */
  attributes: Record<string, string | undefined>;
  disabled?: boolean;
  readonly?: boolean;
  autofocus?: boolean;
}>();

const content = defineModel<string>();

const emit = defineEmits<{
  blur: [value: Event];
  /** What the toolbar shows: after every change of the text or the caret */
  states: [value: MarkdownEditorToolStates];
}>();

const { t } = useI18n();
const appConfig = useAppConfig();

provide(
  editorDisabledKey,
  computed(() => disabled || readonly),
);

/** The space above the caret that the sticky toolbar covers; none where it does not stick */
let scrollMargin: number | undefined;
/** Room between the caret and the toolbar's lower edge, in px */
const CARET_GAP = 8;

const editor = shallowRef<Editor>();
let codec: MarkdownCodec | undefined;
/** The value the editor shows, what the untouched document serialises to, and its source */
let shown = '';
let untouched = '';
let original = '';
let loading = false;

function isEmpty(state: State) {
  const first = state.doc.firstChild;
  return (
    state.doc.childCount === 1 && !!first?.isTextblock && !first.content.size
  );
}

function editorProps() {
  return {
    attributes: (state: State) =>
      Object.fromEntries(
        Object.entries({
          id,
          role: 'textbox',
          'aria-multiline': 'true',
          'aria-disabled': disabled ? 'true' : undefined,
          'aria-readonly': readonly && !disabled ? 'true' : undefined,
          // A read-only text is not editable, but is read and selected as a textarea's
          tabindex: readonly && !disabled ? '0' : undefined,
          'aria-placeholder': placeholder,
          'data-placeholder': placeholder,
          class: [
            'markdown-editor-text cardan-prose-flow',
            isEmpty(state) && 'markdown-editor-text--empty',
          ]
            .filter(Boolean)
            .join(' '),
          ...attributes,
        }).filter((entry): entry is [string, string] => !!entry[1]),
      ),
    // Pasted text is markdown
    clipboardTextParser: (text: string) =>
      Slice.maxOpen(codec!.parse(text).content),
    ...(scrollMargin && {
      scrollMargin: { top: scrollMargin, right: 5, bottom: 5, left: 5 },
      scrollThreshold: { top: scrollMargin, right: 0, bottom: 0, left: 0 },
    }),
  };
}

/** The caret stays clear of the toolbar, and of the AppHeader it sticks under */
function measureToolbar() {
  const box = editor.value?.view.dom.closest<HTMLElement>(
    '.markdown-editor-box',
  );
  const toolbar = box?.querySelector<HTMLElement>('.markdown-editor-toolbar');
  if (!box || !toolbar) return;

  const style = getComputedStyle(toolbar);
  const sticky = style.position === 'sticky';
  const margin = sticky
    ? Math.ceil((parseFloat(style.top) || 0) + toolbar.offsetHeight) + CARET_GAP
    : undefined;
  // A control in the text (a code block's Language) scrolls clear of it too
  if (sticky) {
    box.style.setProperty(
      '--markdown-editor-toolbar-cover',
      `${toolbar.offsetHeight + CARET_GAP}px`,
    );
  } else {
    box.style.removeProperty('--markdown-editor-toolbar-cover');
  }
  if (margin === scrollMargin) return;

  scrollMargin = margin;
  editor.value?.setOptions({ editorProps: editorProps() });
}

let covering = false;

/**
 * The page's scroll padding while the text has focus: the browser's own caret
 * moves (an arrow key within a paragraph) keep clear of the toolbar too
 */
function coverPage(focused: boolean) {
  const root = document.documentElement.style;
  if (focused && scrollMargin) {
    root.setProperty('scroll-padding-block-start', `${scrollMargin}px`);
    covering = true;
  } else if (covering) {
    root.removeProperty('scroll-padding-block-start');
    covering = false;
  }
}

function onResize() {
  measureToolbar();
  coverPage(!!editor.value?.isFocused);
}

function load(text: string) {
  const instance = editor.value;
  if (!instance || !codec) return;

  loading = true;
  instance.view.updateState(
    EditorState.create({
      doc: codec.parse(text),
      plugins: instance.state.plugins,
    }),
  );
  codec.keep(instance.state.doc);
  // Lets the extensions settle (a paragraph after a last code block)
  instance.view.dispatch(instance.state.tr.setMeta('addToHistory', false));
  loading = false;

  original = shown = text;
  untouched = codec.serialize(instance.state.doc);
  report();
}

function onUpdate() {
  if (loading || !editor.value || !codec) return;

  const text = codec.serialize(editor.value.state.doc);
  // Back to what was loaded: its own text, a trailing space included
  const value = text === untouched ? original : text;
  if (value === shown) return;

  shown = value;
  content.value = value;
}

onMounted(() => {
  const instance = new Editor({
    extensions: markdownEditorExtensions({
      imageHosts: () => appConfig.cardan?.markdownImageHosts ?? [],
      onLink: openLink,
    }),
    // The styles a ProseMirror view needs are in this file
    injectCSS: false,
    editable: !disabled && !readonly,
    autofocus: autofocus ? 'start' : false,
    editorProps: editorProps(),
    onUpdate,
    onTransaction: report,
    onFocus: () => {
      measureToolbar();
      coverPage(true);
    },
    onBlur: ({ event }) => {
      coverPage(false);
      emit('blur', event);
    },
  });
  window.addEventListener('resize', onResize);

  codec = createMarkdownCodec(instance.schema);
  editor.value = instance;
  load(content.value ?? '');

  nextTick(measureToolbar);
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize);
  coverPage(false);
  editor.value?.destroy();
});

watch(content, (value) => {
  if ((value ?? '') !== shown) load(value ?? '');
});

// As text: the field passes a new object at each render
watch(
  () => JSON.stringify([attributes, placeholder, disabled, readonly]),
  () => {
    editor.value?.setEditable(!disabled && !readonly, false);
    editor.value?.setOptions({ editorProps: editorProps() });
    report();
  },
);

function focus() {
  editor.value?.view.focus();
}

function canLink(instance: Editor) {
  // A new link at a caret in code would split the code
  return (
    !instance.isActive('codeBlock') &&
    (instance.isActive('link') ||
      !instance.state.selection.empty ||
      !instance.isActive('code'))
  );
}

function report() {
  const instance = editor.value;
  if (!instance) return;

  const can = instance.can();
  const heading = (level: 2 | 3 | 4) => ({
    pressed: instance.isActive('heading', { level }),
    available: can.toggleHeading({ level }),
  });

  emit('states', {
    bold: { pressed: instance.isActive('bold'), available: can.toggleBold() },
    italic: {
      pressed: instance.isActive('italic'),
      available: can.toggleItalic(),
    },
    code: { pressed: instance.isActive('code'), available: can.toggleCode() },
    heading2: heading(2),
    heading3: heading(3),
    heading4: heading(4),
    bulletList: {
      pressed: instance.isActive('bulletList'),
      available: can.toggleBulletList(),
    },
    orderedList: {
      pressed: instance.isActive('orderedList'),
      available: can.toggleOrderedList(),
    },
    outdent: { available: can.liftListItem('listItem') },
    indent: { available: can.sinkListItem('listItem') },
    blockquote: {
      pressed: instance.isActive('blockquote'),
      available: can.toggleBlockquote(),
    },
    codeBlock: {
      pressed: instance.isActive('codeBlock'),
      available: can.toggleCodeBlock(),
    },
    link: {
      pressed: instance.isActive('link'),
      available: canLink(instance),
    },
    undo: { available: can.undo() },
    redo: { available: can.redo() },
  });
}

const { status, say } = useStatusMessage();

function announce(text: string) {
  say(() => text);
}

/** Runs a format of the toolbar; from the keyboard the focus stays on its button */
function press(format: MarkdownEditorFormat, fromKeyboard: boolean) {
  const instance = editor.value;
  if (!instance || disabled || readonly) return;
  if (format === 'link') return openLink(fromKeyboard);
  if (!fromKeyboard) focus();

  const chain = instance.chain();
  const heading = (level: 2 | 3 | 4) => chain.toggleHeading({ level });
  const run: Record<Exclude<MarkdownEditorFormat, 'link'>, () => unknown> = {
    bold: () => chain.toggleBold(),
    italic: () => chain.toggleItalic(),
    code: () => chain.toggleCode(),
    heading2: () => heading(2),
    heading3: () => heading(3),
    heading4: () => heading(4),
    bulletList: () => chain.toggleBulletList(),
    orderedList: () => chain.toggleOrderedList(),
    outdent: () => chain.liftListItem('listItem'),
    indent: () => chain.sinkListItem('listItem'),
    blockquote: () => chain.toggleBlockquote(),
    codeBlock: () => chain.toggleCodeBlock(),
    undo: () => chain.undo(),
    redo: () => chain.redo(),
  };
  const said: Partial<Record<MarkdownEditorFormat, string>> = {
    outdent: t('markdown-editor.status-outdent'),
    indent: t('markdown-editor.status-indent'),
    undo: t('markdown-editor.status-undo'),
    redo: t('markdown-editor.status-redo'),
  };

  run[format]();
  chain.run();
  if (said[format]) announce(said[format]);
}

defineExpose({ focus, press });

const linkDialogRef = useTemplateRef<DialogComponent>('linkDialog');
const linkInputRef = useTemplateRef<InputComponent>('linkInput');
const linkAddress = ref('');
const linkActive = ref(false);
/** An address that is no link, such as `javascript:`: said on the field, nothing written */
const linkError = ref<string>();
const linkFormId = `${id}-link`;
let linkFromToolbar = false;

watch(linkAddress, () => (linkError.value = undefined));

function openLink(fromToolbar = false) {
  const instance = editor.value;
  if (!instance || disabled || readonly || !canLink(instance)) return;

  linkFromToolbar = fromToolbar;
  linkActive.value = instance.isActive('link');
  linkAddress.value = instance.getAttributes('link').href ?? '';
  linkError.value = undefined;
  linkDialogRef.value?.openDialog();
}

async function closeLink() {
  await linkDialogRef.value?.closeDialog();
  if (!linkFromToolbar) focus();
}

async function applyLink() {
  const instance = editor.value;
  if (!instance) return;
  if (!linkAddress.value.trim()) return removeLink();

  const href = linkHref(linkAddress.value);
  if (!href) {
    linkError.value = t('markdown-editor.link-refused');
    linkInputRef.value?.focusElement();
    return;
  }
  const chain = instance.chain();

  if (instance.state.selection.empty && !linkActive.value) {
    chain.insertContent({
      type: 'text',
      text: href,
      marks: [{ type: 'link', attrs: { href } }],
    });
  } else {
    chain
      .extendMarkRange('link')
      .updateAttributes('link', { href, bare: null })
      .setMark('link', { href, bare: null });
  }

  chain.run();
  await closeLink();
  announce(t('markdown-editor.status-link'));
}

async function removeLink() {
  editor.value?.chain().extendMarkRange('link').unsetMark('link').run();
  await closeLink();
  announce(t('markdown-editor.status-unlink'));
}
</script>

<template>
  <div class="markdown-editor-content">
    <EditorContent v-if="editor" :editor="editor" />

    <p class="visuallyhidden" role="status">{{ status }}</p>

    <!-- Outside the field: no form in the page's form, no field style in the field's -->
    <Teleport to="body">
      <Dialog
        ref="linkDialog"
        :label="t('markdown-editor.link')"
        position="center"
        class="markdown-editor-link-dialog"
      >
        <Form
          :id="linkFormId"
          class="markdown-editor-link-form"
          @submit="applyLink"
        >
          <Input
            ref="linkInput"
            v-model="linkAddress"
            class="markdown-editor-link-address"
            :label="t('markdown-editor.link-address')"
            :instruction="t('markdown-editor.link-instruction')"
            :custom-error="linkError"
            autofocus
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
          />
        </Form>

        <template #buttons>
          <Button
            v-if="linkActive"
            variant="danger"
            icon="material-symbols:link-off-rounded"
            :label="t('markdown-editor.link-remove')"
            @click="removeLink"
          />
          <Button
            type="submit"
            :form="linkFormId"
            variant="black"
            :label="t('general.apply')"
          />
        </template>
      </Dialog>
    </Teleport>
  </div>
</template>

<style>
@import '../../assets/css/prose.css';

.markdown-editor-content {
  min-inline-size: 0;
}

.markdown-editor-text {
  min-block-size: var(--markdown-editor-min-block-size);
  padding: var(--space-sm);
  border-end-start-radius: inherit;
  border-end-end-radius: inherit;
  overflow-wrap: anywhere;
  /* The field's box shows the focus, as an input's border does */
  &:focus {
    outline: 1px solid transparent;
    outline-offset: -1px;
  }

  position: relative;
  font-variant-ligatures: none;

  /* Every space is kept as typed: with `pre-line` on a paragraph the browser
     writes a non-breaking space for the last one */
  &,
  * {
    white-space: break-spaces;
  }

  [contenteditable='false'] {
    white-space: normal;
  }

  /* ProseMirror's caret helpers beside an image or a line break */
  img.ProseMirror-separator {
    display: inline;
    inline-size: 0;
    block-size: 0;
    margin: 0;
    border: 0;
  }

  /* The caret where no text can hold it, such as before a table */
  .ProseMirror-gapcursor {
    display: none;
    position: absolute;
    margin: 0;
    pointer-events: none;

    &::after {
      content: '';
      position: absolute;
      inset-block-start: -2px;
      inline-size: 1.25rem;
      border-block-start: 2px solid var(--color-text);
    }
  }

  &.ProseMirror-focused .ProseMirror-gapcursor {
    display: block;
  }

  &.ProseMirror-hideselection {
    caret-color: transparent;

    *::selection {
      background: transparent;
    }
  }

  /* On the text itself, whose attribute `attr()` reads, over its empty first line */
  &.markdown-editor-text--empty::before {
    content: attr(data-placeholder);
    position: absolute;
    inset-block-start: var(--space-sm);
    inset-inline: var(--space-sm);
    color: var(--color-grey-text);
    pointer-events: none;
  }

  a {
    color: var(--color-text);
    text-decoration: underline;
    cursor: text;
  }

  .markdown-editor-code-block {
    border: 1px solid var(--color-grey-light);
    border-radius: var(--radius-md);
    overflow: hidden;

    .markdown-editor-code-block-pre {
      margin: 0;
    }

    .markdown-editor-code-block-code {
      display: block;
      padding: var(--space-sm);
      border-radius: 0;
      font-size: inherit;
    }
  }

  .markdown-editor-code-block-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-xs);
    padding: var(--space-xs) var(--space-sm);
    background-color: var(--color-grey-bg);
  }

  /* The field's error is about its text, not a code block's language */
  .markdown-editor-code-block-bar .markdown-editor-code-block-language .select {
    scroll-margin-block-start: var(--markdown-editor-toolbar-cover, 0px);
    border-color: var(--color-grey-graphic);

    &:focus-visible {
      border-color: var(--focus-color);
    }
  }

  .markdown-editor-code-block-label {
    font-size: var(--font-size-sm);
  }

  table {
    border-collapse: collapse;
  }

  th,
  td {
    padding: var(--space-xs);
    border: 1px solid var(--color-grey-light);
    text-align: start;
    vertical-align: top;
  }

  img {
    max-inline-size: 100%;
  }

  .markdown-editor-blocked-image {
    text-decoration: underline;
  }

  .ProseMirror-selectednode,
  .selectedCell {
    outline: 2px solid var(--focus-color);
  }
}

.markdown-editor-link-dialog {
  --dialog-max-width: 28rem;

  .markdown-editor-link-form,
  .markdown-editor-link-address {
    inline-size: 100%;
  }

  .dialog-buttons {
    margin-block-start: var(--space-xl);
  }
}
</style>
