<script setup lang="ts">
import type { StyleValue } from 'vue';
import type { MarkdownEditorFormat } from './editorKeys';
import type { MarkdownEditorToolStates } from './MarkdownEditorToolbar.vue';

/**
 * A rich text field that stores markdown, on Tiptap: the text shows as
 * MarkdownPreview renders it, and typing markdown formats it. Tab and
 * Shift+Tab always leave the text; a list item is indented from the toolbar
 * or with Ctrl/Cmd+]. An untouched text is emitted unchanged, and an edit
 * rewrites only the block it is in. An attribute with a text or number value
 * goes to the textbox, `class` and `style` to the field, a listener nowhere
 * (`blur` is the one event); `name` puts the value in a native form post.
 */

defineOptions({ inheritAttrs: false });

const {
  id = useId(),
  autofocus,
  disabled,
  readonly,
  label = undefined,
  placeholder = undefined,
  name = undefined,
  ariaDescribedby = undefined,
  errorMessage = undefined,
  instruction = undefined,
  customError = undefined,
  showInvalid = false,
  required,
} = defineProps<{
  label?: string;
  placeholder?: string;
  id?: string;
  /** The value goes in a native form post under this name */
  name?: string;
  ariaDescribedby?: string;
  required?: boolean;
  hideLabel?: boolean;
  autofocus?: boolean;
  disabled?: boolean;
  /** The text is read and selected, not changed; the toolbar is unavailable */
  readonly?: boolean;
  errorMessage?: string;
  instruction?: string;
  /** An error the browser cannot find, such as the server's: shown until the value changes, again at its Form's next valid submit */
  customError?: string;
  /** Shows the error now; a Form shows it after a failed submit */
  showInvalid?: boolean;
}>();

const { t } = useI18n();
const { controlAttrs } = useControlAttrs();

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

const blank = computed(() => !content.value?.trim());

const { customErrorActive, clearCustomError, errorShown } = useCustomError(
  () => customError,
  {
    invalid: () => !!required && blank.value,
    showInvalid: () => showInvalid,
    exempt: () => disabled || readonly,
  },
);

watch(content, clearCustomError);

/** The textbox's own attributes, then those on the component (`aria-label`, `data-*`) */
function textAttributes(): Record<string, string | undefined> {
  const passed = Object.fromEntries(
    Object.entries(controlAttrs()).flatMap(([key, value]) =>
      typeof value === 'string' || typeof value === 'number'
        ? [[key, String(value)]]
        : [],
    ),
  );

  return {
    'aria-labelledby': label ? `label-${id}` : undefined,
    'aria-describedby':
      [
        ariaDescribedby,
        instruction && `instruction-${id}`,
        errorShown.value && `error-${id}`,
      ]
        .filter(Boolean)
        .join(' ') || undefined,
    'aria-required': required ? 'true' : undefined,
    'aria-invalid': errorShown.value ? 'true' : undefined,
    ...passed,
  };
}

defineExpose({
  focusEditor,
});

const computedErrorMessage = computed(() => {
  if (errorMessage) return errorMessage;
  if (required && blank.value) {
    return t('form.missing-value', { item: label });
  }
  return t('form.invalid-value');
});

const attrs = useAttrs();

const emit = defineEmits<{
  blur: [value: Event];
}>();
</script>

<template>
  <FormField
    :id="id"
    :label-for="`value-${id}`"
    :class="[
      'markdown-editor',
      disabled && 'markdown-editor--disabled',
      attrs.class,
    ]"
    :style="attrs.style as StyleValue"
    :label="label"
    :hide-label="hideLabel"
    :required="required"
    :disabled="disabled"
    :instruction="instruction"
    :error-text="
      required || customError
        ? customErrorActive
          ? customError
          : computedErrorMessage
        : undefined
    "
    :show-invalid="showInvalid"
    :custom-error="customErrorActive"
  >
    <template #label>
      <slot name="label" />
    </template>

    <div
      :class="[
        'markdown-editor-box',
        readonly && !disabled && 'markdown-editor-box--readonly',
      ]"
    >
      <MarkdownEditorToolbar
        :label="label"
        :controls="`text-${id}`"
        :states="toolStates"
        :disabled="disabled || readonly"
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
            :attributes="textAttributes()"
            :disabled="disabled"
            :readonly="readonly"
            :autofocus="autofocus"
            @blur="emit('blur', $event)"
            @states="toolStates = $event"
          />
        </ClientOnly>
      </div>

      <!-- The value for the form: its check, a native post, the label's click -->
      <textarea
        :id="`value-${id}`"
        :value="blank ? '' : content"
        :name="name"
        :required="required"
        :disabled="disabled"
        :readonly="readonly"
        class="visuallyhidden"
        aria-hidden="true"
        tabindex="-1"
        @focus="focusEditor()"
      />
    </div>

    <template v-if="$slots.end" #end>
      <slot name="end" />
    </template>
  </FormField>
</template>

<style>
/* A block, as wide as its container, where a field is an inline-grid */
.markdown-editor {
  display: grid;
}

:where(.markdown-editor) {
  --markdown-editor-min-block-size: 9rem;

  flex-grow: 1;
  min-inline-size: 0;
}

:where(.markdown-editor--disabled) {
  opacity: 35%;
}

.markdown-editor-box {
  display: grid;
  min-inline-size: 0;
  border: 1px solid var(--color-grey-graphic);
  border-radius: var(--radius-md);
  background-color: var(--color-input-bg);
  color: var(--color-text);

  /* As an input: its border and a 1px outline in the focus colour */
  &:has(.markdown-editor-text:focus) {
    outline: 1px solid var(--focus-color);
    border-color: var(--focus-color);
  }
}

.markdown-editor-box--readonly {
  .markdown-editor-frame {
    background-color: var(--color-grey-bg);
  }

  .markdown-editor-text {
    color: var(--color-grey-text);
    caret-color: transparent;
  }
}

/* An empty text's height, which `.markdown-editor-text` has too */
.markdown-editor-frame {
  display: grid;
  min-block-size: var(--markdown-editor-min-block-size);
  min-inline-size: 0;
  border-end-start-radius: inherit;
  border-end-end-radius: inherit;
}

:where(.markdown-editor.show-invalid:has(:invalid)),
:where(.markdown-editor.custom-error),
:where(.show-invalid) .markdown-editor:has(:invalid) {
  .markdown-editor-box {
    border-color: var(--color-red-graphic);
  }
}
</style>
