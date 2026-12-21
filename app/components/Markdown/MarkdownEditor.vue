<script setup lang="ts">
import type { MarkdownEditorFormat } from './editorKeys';
import type { MarkdownEditorToolStates } from './MarkdownEditorToolbar.vue';

/**
 * A rich text field that stores markdown, on Tiptap: the text shows as
 * MarkdownPreview renders it, and typing markdown formats it. Tab and
 * Shift+Tab always leave the text; a list item is indented from the toolbar
 * or with Ctrl/Cmd+]. An untouched text is emitted unchanged, and an edit
 * rewrites only the block it is in.
 */

const {
  id = useId(),
  autofocus,
  disabled,
  label = undefined,
  placeholder = undefined,
  errorMessage = undefined,
  instruction = undefined,
  customError = undefined,
  required,
} = defineProps<{
  label?: string;
  placeholder?: string;
  id?: string;
  required?: boolean;
  hideLabel?: boolean;
  autofocus?: boolean;
  disabled?: boolean;
  errorMessage?: string;
  instruction?: string;
  /** An error the browser cannot find, such as the server's: shown until the value changes, again at its Form's next valid submit */
  customError?: string;
}>();

const { t } = useI18n();

const content = defineModel<string>();
const textRef = useTemplateRef<{
  focus: () => void;
  press: (format: MarkdownEditorFormat, fromKeyboard: boolean) => void;
}>('text');
/** Empty until the editor's code is in: the toolbar's buttons are unavailable */
const toolStates = ref<MarkdownEditorToolStates>({});

function focusEditor() {
  textRef.value?.focus();
}

const { customErrorActive, clearCustomError, errorShown } = useCustomError(
  () => customError,
  {
    invalid: () => !!required && !content.value?.trim(),
    exempt: () => disabled,
  },
);

watch(content, clearCustomError);

const textAttributes = computed<Record<string, string | undefined>>(() => ({
  'aria-labelledby': label ? `label-${id}` : undefined,
  'aria-describedby':
    [instruction && `instruction-${id}`, errorShown.value && `error-${id}`]
      .filter(Boolean)
      .join(' ') || undefined,
  'aria-required': required ? 'true' : undefined,
  'aria-invalid': errorShown.value ? 'true' : undefined,
}));

defineExpose({
  focusEditor,
});

const computedErrorMessage = computed(() => {
  if (errorMessage) return errorMessage;
  if (required && !content.value?.trim()) {
    return t('form.missing-value', { item: label });
  }
  return t('form.invalid-value');
});

const emit = defineEmits<{
  blur: [value: Event];
}>();
</script>

<template>
  <div :class="['markdown-editor', customErrorActive && 'custom-error']">
    <div
      :id="`label-${id}`"
      :class="['markdown-editor-label', hideLabel && 'visuallyhidden']"
      @click="focusEditor()"
    >
      <span>{{ label }}</span>

      <RequiredChip v-if="required" />

      <slot name="label" />
    </div>

    <div :class="['markdown-editor-box', disabled && 'disabled']">
      <MarkdownEditorToolbar
        :label="label"
        :controls="`text-${id}`"
        :states="toolStates"
        :disabled="disabled"
        @press="(format, fromKeyboard) => textRef?.press(format, fromKeyboard)"
      />

      <!-- The text's space, kept while the editor's code loads -->
      <div class="markdown-editor-frame">
        <ClientOnly>
          <LazyMarkdownEditorText
            :id="`text-${id}`"
            ref="text"
            v-model="content"
            :placeholder="placeholder"
            :attributes="textAttributes"
            :disabled="disabled"
            :autofocus="autofocus"
            @blur="emit('blur', $event)"
            @states="toolStates = $event"
          />
        </ClientOnly>
      </div>
    </div>

    <p v-if="instruction" :id="`instruction-${id}`" class="instruction">
      {{ instruction }}
    </p>

    <textarea
      v-if="required"
      :value="content?.trim()"
      :required="required"
      :disabled="disabled"
      class="visuallyhidden"
      aria-hidden="true"
      tabindex="-1"
      @focus="focusEditor()"
    />

    <InputError
      v-if="required || customError"
      :id="id"
      :error-text="customErrorActive ? customError : computedErrorMessage"
    />
  </div>
</template>

<style>
:where(.markdown-editor) {
  position: relative;
  display: grid;
  flex-grow: 1;
  align-content: start;
  min-inline-size: 0;

  .markdown-editor-label {
    display: inline-flex;
    gap: var(--flow-sm);
    min-height: 1.25rem;
    align-items: center;
    line-height: var(--line-height-ui, 1.25);
    font-size: var(--font-size-sm);
    /* A field label's weight: the `div` misses `:where(label)` */
    font-weight: var(--font-weight-medium);
    margin-block-end: var(--flow-xs);
    color: var(--color-text);
  }

  .instruction {
    margin-block-start: var(--flow-xs);
    margin-block-end: 0;
    font-size: var(--font-size-xs);
    color: var(--color-grey-text);
  }
}

.markdown-editor-box {
  display: grid;
  min-inline-size: 0;
  border: 1px solid var(--color-grey-graphic);
  border-radius: var(--radius-md);
  background-color: var(--color-input-bg);
  color: var(--color-text);

  &:has(.markdown-editor-text:focus-visible) {
    outline: 2px solid var(--focus-color);
    outline-offset: 2px;
  }

  &.disabled {
    opacity: 50%;
  }
}

/* An empty text's height, which `.markdown-editor-text` has too */
.markdown-editor-frame {
  display: grid;
  min-block-size: 9rem;
  min-inline-size: 0;
  border-end-start-radius: inherit;
  border-end-end-radius: inherit;
}

.show-invalid .markdown-editor:has(:invalid),
.markdown-editor.custom-error {
  .error-wrapper .error {
    display: flex;
  }
}
</style>
