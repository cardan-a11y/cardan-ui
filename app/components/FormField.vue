<script setup lang="ts">
/**
 * The frame of a form field: the label with its required chip, the control in
 * the default slot, the error text and the instruction. The field points its
 * control at `instruction-<id>` and, while it shows, `error-<id>`; the label
 * is `label-<id>` for a control that names itself with `aria-labelledby`.
 * The `end` slot holds a control beside the field's, such as a Tooltip with
 * help: centred on the control, after it in the focus order.
 */
const {
  id,
  labelFor = undefined,
  label = undefined,
  chipSize = 'xs',
  instruction = undefined,
  errorText = undefined,
} = defineProps<{
  /** The id of the control, and the base of the error and instruction ids */
  id: string;
  /** What the label points to, when that is not `id` */
  labelFor?: string;
  label?: string;
  hideLabel?: boolean;
  required?: boolean;
  disabled?: boolean;
  chipSize?: ChipSize;
  instruction?: string;
  /** In the document for `show-invalid` to reveal; no error element without it */
  errorText?: string;
  showInvalid?: boolean;
  /** The error shows now, for a reason the browser cannot check */
  customError?: boolean;
}>();
</script>

<template>
  <div
    :class="[
      'form-field-wrapper',
      showInvalid && 'show-invalid',
      customError && 'custom-error',
    ]"
  >
    <label
      v-if="label"
      :id="`label-${id}`"
      :for="labelFor ?? id"
      :class="[hideLabel && 'visuallyhidden', disabled && 'disabled']"
    >
      <span>{{ label }}</span>

      <RequiredChip v-if="required" :size="chipSize" />
    </label>

    <slot name="label" />

    <div v-if="$slots.end" class="form-field-control-row">
      <slot />
      <slot name="end" />
    </div>
    <slot v-else />

    <InputError
      v-if="errorText !== undefined"
      :id="id"
      :error-text="errorText"
    />

    <p v-if="instruction" :id="`instruction-${id}`" class="instruction">
      {{ instruction }}
    </p>
  </div>
</template>

<style>
:where(label) {
  font-weight: var(--font-weight-medium);
  -webkit-user-select: none;
  user-select: none;
  transition-property: opacity;
  transition-duration: var(--duration-sm);

  &.disabled {
    opacity: 25%;
  }
}

:where(.form-field-wrapper) {
  position: relative;
  display: inline-grid;
  align-items: center;
  align-content: start;
  transition-property: opacity;
  transition-duration: var(--duration-sm);

  label,
  .label {
    display: inline-flex;
    gap: var(--flow-sm);
    min-height: 1.25rem;
    align-items: center;
    font-size: var(--font-size-sm);
    margin-block-end: var(--flow-xs);
    color: var(--color-text);
  }

  .form-field-control-row {
    display: flex;
    align-items: center;
    gap: var(--space-xs);

    > :first-child {
      flex: 1;
      min-inline-size: 0;
    }
  }

  .instruction {
    margin-block-start: var(--flow-xs);
    margin-block-end: 0;
    font-size: var(--font-size-xs);
    color: var(--color-grey-text);
  }
}

:where(input) {
  background-color: transparent;
  filter: none;

  &:-webkit-autofill {
    -webkit-text-fill-color: var(--color-accent-text);
    box-shadow: 0 0 0 100px var(--color-accent-bg) inset;
  }
}

:where(.form-field-wrapper) {
  &:has(.input:disabled) {
    opacity: 35%;
  }

  .input {
    font-family: var(--font-family-input);
    font-size: 16px;
    width: 100%;
    border: 1px solid var(--color-grey-graphic);
    border-radius: var(--radius-md);

    &::placeholder {
      color: var(--color-grey-text);
    }

    &:focus {
      outline: 1px solid var(--focus-color);
      border-color: var(--focus-color);
    }
  }
}

.form-field-wrapper .input {
  background-color: var(--color-input-bg);

  &[readonly] {
    color: var(--color-grey-text);
    background-color: var(--color-grey-bg);
    caret-color: transparent;
  }
}

.input-size--sm .input {
  height: 2rem;
  padding-inline: 0.5em;
}

.input-size--md .input {
  height: 2.5rem;
  padding-inline: 0.5em;
}

.input-size--lg .input {
  height: 2.75rem;
  padding-inline: 0.65em;
}

.input-size--xl .input {
  height: 3rem;
  padding-inline: 0.75em;
}
</style>
