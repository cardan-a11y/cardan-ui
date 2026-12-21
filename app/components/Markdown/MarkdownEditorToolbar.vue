<script lang="ts">
import {
  ariaShortcut,
  isMac,
  markdownEditorShortcuts,
  shortcutKeys,
} from './editorKeys';
import type { MarkdownEditorFormat } from './editorKeys';

/** What the text reports of a format at the caret */
export type MarkdownEditorToolState = {
  /** A format that is on or off; undefined for an action */
  pressed?: boolean;
  available: boolean;
};

export type MarkdownEditorToolStates = Partial<
  Record<MarkdownEditorFormat, MarkdownEditorToolState>
>;

// The icons are named here, where @nuxt/icon's scan finds them
const GROUPS: { format: MarkdownEditorFormat; icon: string }[][] = [
  [
    { format: 'bold', icon: 'material-symbols:format-bold-rounded' },
    { format: 'italic', icon: 'material-symbols:format-italic-rounded' },
    { format: 'code', icon: 'material-symbols:code-rounded' },
  ],
  [
    { format: 'heading2', icon: 'material-symbols:format-h2-rounded' },
    { format: 'heading3', icon: 'material-symbols:format-h3-rounded' },
    { format: 'heading4', icon: 'material-symbols:format-h4-rounded' },
  ],
  [
    {
      format: 'bulletList',
      icon: 'material-symbols:format-list-bulleted-rounded',
    },
    {
      format: 'orderedList',
      icon: 'material-symbols:format-list-numbered-rounded',
    },
    {
      format: 'outdent',
      icon: 'material-symbols:format-indent-decrease-rounded',
    },
    {
      format: 'indent',
      icon: 'material-symbols:format-indent-increase-rounded',
    },
  ],
  [
    {
      format: 'blockquote',
      icon: 'material-symbols:format-quote-outline-rounded',
    },
    {
      format: 'codeBlock',
      icon: 'material-symbols:code-blocks-outline-rounded',
    },
    { format: 'link', icon: 'material-symbols:link-rounded' },
  ],
  [
    { format: 'undo', icon: 'material-symbols:undo-rounded' },
    { format: 'redo', icon: 'material-symbols:redo-rounded' },
  ],
];

/** A format is on or off; the others are actions */
const ACTIONS: MarkdownEditorFormat[] = ['outdent', 'indent', 'undo', 'redo'];
</script>

<script setup lang="ts">
/**
 * MarkdownEditor's toolbar, the APG toolbar: one tab stop, walked with the
 * arrow keys, Home and End. It renders with the field, before the editor's
 * code is in; until then every button is unavailable. A press with the
 * pointer leaves focus in the text, one from the keyboard on its button.
 */
const {
  label = undefined,
  controls,
  states = {},
  disabled,
} = defineProps<{
  /** The field's label, for the toolbar's name */
  label?: string;
  /** The id of the textbox */
  controls: string;
  states?: MarkdownEditorToolStates;
  /** Disabled or read-only: no button is available, and none is a tab stop */
  disabled?: boolean;
}>();

const emit = defineEmits<{
  /** `fromKeyboard`: the focus is on the button, and stays there */
  press: [format: MarkdownEditorFormat, fromKeyboard: boolean];
}>();

const { t } = useI18n();

const labels = computed<Record<MarkdownEditorFormat, string>>(() => ({
  bold: t('markdown-editor.bold'),
  italic: t('markdown-editor.italic'),
  code: t('markdown-editor.code'),
  heading2: t('markdown-editor.heading', { level: 2 }),
  heading3: t('markdown-editor.heading', { level: 3 }),
  heading4: t('markdown-editor.heading', { level: 4 }),
  bulletList: t('markdown-editor.bullet-list'),
  orderedList: t('markdown-editor.ordered-list'),
  outdent: t('markdown-editor.outdent'),
  indent: t('markdown-editor.indent'),
  blockquote: t('markdown-editor.blockquote'),
  codeBlock: t('markdown-editor.code-block'),
  link: t('markdown-editor.link'),
  undo: t('markdown-editor.undo'),
  redo: t('markdown-editor.redo'),
}));

// The server does not know the platform: the shortcuts follow after mount
const shortcuts = ref<Partial<Record<MarkdownEditorFormat, string>>>({});
const ariaShortcuts = ref<Partial<Record<MarkdownEditorFormat, string>>>({});

onMounted(() => {
  const mac = isMac();
  const keymap = markdownEditorShortcuts(mac);
  ariaShortcuts.value = Object.fromEntries(
    Object.entries(keymap).flatMap(([format, keys]) =>
      keys ? [[format, ariaShortcut(keys, mac)]] : [],
    ),
  );
  shortcuts.value = Object.fromEntries(
    Object.entries(keymap).flatMap(([format, keys]) =>
      keys ? [[format, `(${shortcutKeys(keys, mac).join('+')})`]] : [],
    ),
  );
});

function isAvailable(format: MarkdownEditorFormat) {
  return !disabled && !!states[format]?.available;
}

function pressedOf(format: MarkdownEditorFormat) {
  if (ACTIONS.includes(format)) return undefined;
  return !!states[format]?.pressed;
}

const toolbarRef = useTemplateRef<HTMLElement>('toolbar');
/** The toolbar's one tab stop */
const stop = ref<MarkdownEditorFormat>('bold');

function buttons() {
  return [...(toolbarRef.value?.querySelectorAll<HTMLElement>('button') ?? [])];
}

function hasFocus() {
  return !!toolbarRef.value?.contains(document.activeElement);
}

function press(format: MarkdownEditorFormat) {
  if (isAvailable(format)) emit('press', format, hasFocus());
}

function onKeydown(event: KeyboardEvent) {
  const all = buttons();
  const index = all.indexOf(document.activeElement as HTMLElement);
  const last = all.length - 1;
  const target = {
    ArrowRight: index === last ? 0 : index + 1,
    ArrowLeft: index <= 0 ? last : index - 1,
    Home: 0,
    End: last,
  }[event.key];

  if (target === undefined || event.altKey || event.ctrlKey || event.metaKey) {
    return;
  }

  event.preventDefault();
  all[target]?.focus();
}

function onFocus(event: FocusEvent) {
  const format = (event.target as HTMLElement).closest<HTMLElement>(
    '[data-format]',
  )?.dataset.format;
  if (format) stop.value = format as MarkdownEditorFormat;
}

defineExpose({ hasFocus });
</script>

<template>
  <div
    ref="toolbar"
    role="toolbar"
    class="markdown-editor-toolbar"
    :aria-label="
      label
        ? t('markdown-editor.toolbar-of', { label })
        : t('markdown-editor.toolbar')
    "
    :aria-controls="controls"
    @mousedown.prevent
    @keydown="onKeydown"
    @focusin="onFocus"
  >
    <!-- mousedown on the root: a pointer press leaves focus, and the selection, in the text -->
    <div
      v-for="(group, index) in GROUPS"
      :key="index"
      class="markdown-editor-tools"
    >
      <Button
        v-for="tool in group"
        :key="tool.format"
        class="markdown-editor-tool"
        variant="ghost"
        size="sm"
        hide-label
        :label="labels[tool.format]"
        :icon="tool.icon"
        :tooltip-text="
          [labels[tool.format], shortcuts[tool.format]]
            .filter(Boolean)
            .join(' ')
        "
        tooltip-is-name
        :aria-keyshortcuts="ariaShortcuts[tool.format]"
        :aria-pressed="pressedOf(tool.format)"
        :aria-disabled="!isAvailable(tool.format)"
        :tabindex="!disabled && tool.format === stop ? 0 : -1"
        :data-format="tool.format"
        @click="press(tool.format)"
      />
    </div>
  </div>
</template>

<style>
.markdown-editor-toolbar {
  position: var(--markdown-editor-toolbar-position, sticky);
  inset-block-start: calc(
    var(--app-header-height, 0px) + 1px + var(--app-header-sticky-below, 0px)
  );
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-xxs) var(--space-xs);
  padding: var(--space-xxs);
  border-block-end: 1px solid var(--color-grey-light);
  border-start-start-radius: inherit;
  border-start-end-radius: inherit;
  background-color: var(--color-input-bg);
}

.markdown-editor-tools {
  display: flex;
  gap: 1px;

  & + &::before {
    content: '';
    align-self: center;
    block-size: 1.25rem;
    margin-inline-end: var(--space-xs);
    border-inline-start: 1px solid var(--color-grey-light);
  }
}

.markdown-editor-tool {
  --button-icon-size: var(--font-size-lg);

  min-inline-size: 2rem;
  padding-inline: 0;

  &[aria-pressed='true'] {
    background-color: var(--color-accent-bg);
    /* The state without its colour, in forced colors too */
    box-shadow: inset 0 -2px 0 0 var(--color-accent-graphic);

    @media (forced-colors: active) {
      border-block-end: 2px solid Highlight;
    }
  }
}
</style>
