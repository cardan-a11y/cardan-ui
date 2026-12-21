<script setup lang="ts">
/** MarkdownEditor's code block: its code, and a select for the language its fence names */
import { NodeViewContent, NodeViewWrapper } from '@tiptap/vue-3';
import type { NodeViewProps } from '@tiptap/vue-3';
import { codeLanguages, editorDisabledKey } from './editorKeys';
import 'highlight.js/styles/stackoverflow-dark.css';

const { node, updateAttributes, editor } = defineProps<NodeViewProps>();

const { t } = useI18n();
const disabled = inject(editorDisabledKey, ref(false));
// useId() repeats in a node view, which Tiptap renders as a root of its own;
// it can go once @tiptap/vue-3 renders node views in the editor's tree
const id = `markdown-editor-code-language-${++count}`;

const LANGUAGES = [
  { value: 'html', label: 'HTML' },
  { value: 'css', label: 'CSS' },
  { value: 'js', label: 'JavaScript' },
  { value: 'ts', label: 'TypeScript' },
  { value: 'json', label: 'JSON' },
  { value: 'bash', label: 'Bash' },
];

const language = computed<string>(() => node.attrs.language ?? '');

const unlistedLanguage = computed(() =>
  language.value && !LANGUAGES.some(({ value }) => value === language.value)
    ? [{ value: language.value, label: language.value }]
    : [],
);

const options = computed(() => [
  { value: '', label: t('markdown-editor.code-language-none') },
  ...LANGUAGES,
  ...unlistedLanguage.value,
]);

/** Tab and Shift+Tab walk the selects, then leave the text or go back into it */
function walk(event: KeyboardEvent) {
  if (event.key !== 'Tab' || event.defaultPrevented) return;
  if (event.ctrlKey || event.metaKey) return;

  const selects = codeLanguages(editor.view.dom);
  const index = selects.indexOf(event.target as HTMLSelectElement);
  const next = selects[index + (event.shiftKey ? -1 : 1)];

  if (next) {
    event.preventDefault();
    next.focus();
  } else if (event.shiftKey) {
    event.preventDefault();
    editor.view.focus();
  }
}

const model = computed({
  get: () => language.value,
  set: (value: string | number | boolean) =>
    updateAttributes({ language: String(value) || null }),
});
</script>

<script lang="ts">
let count = 0;
</script>

<template>
  <NodeViewWrapper class="markdown-editor-code-block">
    <div
      class="markdown-editor-code-block-bar"
      contenteditable="false"
      @keydown="walk"
    >
      <label
        :for="id"
        :class="['markdown-editor-code-block-label', disabled && 'disabled']"
      >
        {{ t('markdown-editor.code-language') }}
      </label>
      <Select
        :id="id"
        v-model="model"
        class="markdown-editor-code-block-language"
        :options="options"
        :disabled="disabled"
        size="sm"
      />
    </div>
    <pre class="markdown-editor-code-block-pre"><NodeViewContent
      as="code"
      class="markdown-editor-code-block-code hljs"
      spellcheck="false"
    /></pre>
  </NodeViewWrapper>
</template>
