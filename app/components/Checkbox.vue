<script setup lang="ts">
const model = defineModel<boolean | (string | number)[]>();

const {
  id = useId(),
  variant = 'default',
  label = undefined,
  title = undefined,
  name = undefined,
  value = undefined,
  instruction = undefined,
  tabindex = undefined,
  errorMessage = undefined,
  customError = undefined,
  showInvalid = false,
  required,
  disabled,
  ariaDisabled,
} = defineProps<{
  label?: string;
  title?: string;
  name?: string;
  value?: string | number;
  required?: boolean;
  disabled?: boolean;
  /** Read and shown as unavailable, but focusable: a click or Space does not tick it */
  ariaDisabled?: boolean;
  hideLabel?: boolean;
  /** Under the label, and the box's description */
  instruction?: string;
  showInvalid?: boolean;
  /** Under the box when it is required and not ticked; "Tick this box to continue" by default */
  errorMessage?: string;
  /** An error the browser cannot find, such as the server's: shown until the box changes, again at its Form's next valid submit */
  customError?: string;
  tabindex?: string;
  id?: string;
  variant?: 'default' | '3d';
}>();

const { t } = useI18n();

const computedErrorMessage = computed(
  () => errorMessage ?? t('form.checkbox-required'),
);

function onClick(event: MouseEvent) {
  if (ariaDisabled) event.preventDefault();
}

const isTicked = computed(() =>
  Array.isArray(model.value)
    ? value !== undefined && model.value.includes(value)
    : !!model.value,
);

const { customErrorActive, clearCustomError, errorShown } = useCustomError(
  () => customError,
  {
    invalid: () => required && !isTicked.value,
    showInvalid: () => showInvalid,
    exempt: () => disabled,
  },
);

const describedBy = computed(
  () =>
    [instruction && `instruction-${id}`, errorShown.value && `error-${id}`]
      .filter(Boolean)
      .join(' ') || undefined,
);
</script>

<template>
  <div
    :class="[
      'checkbox-wrapper',
      (disabled || ariaDisabled) && 'disabled',
      showInvalid && 'show-invalid',
      customErrorActive && 'custom-error',
      `checkbox-variant--${variant}`,
    ]"
  >
    <input
      :id="id"
      v-model="model"
      :name="name"
      :value="value"
      :disabled="disabled"
      :required="required"
      :tabindex="tabindex"
      :aria-disabled="ariaDisabled || undefined"
      :aria-describedby="describedBy"
      :aria-invalid="errorShown || undefined"
      type="checkbox"
      @click="onClick"
      @change="clearCustomError"
    />

    <label
      :for="id"
      :title="title"
      :class="[hideLabel && 'visuallyhidden', disabled && 'disabled']"
    >
      <slot name="label" />

      <span v-if="label">{{ label }}</span>

      <RequiredChip v-if="required" />
    </label>

    <p v-if="instruction" :id="`instruction-${id}`" class="instruction">
      {{ instruction }}
    </p>

    <slot name="default" />

    <InputError
      v-if="required || customError"
      :id="id"
      :error-text="customErrorActive ? customError : computedErrorMessage"
    />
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

.checkbox-wrapper {
  --checkbox-size: 1.25rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  transition-property: opacity;
  transition-duration: var(--duration-sm);

  &.disabled {
    opacity: 0.35;
  }

  label {
    flex: 1 1 0;
    min-width: 0;
    max-width: max-content;
    font-size: var(--font-size-sm);
    padding-inline-start: var(--space-xs);
  }

  .instruction {
    flex-basis: 100%;
    margin-block: var(--flow-xs) 0;
    padding-inline-start: calc(var(--checkbox-size) + var(--space-xs));
    font-size: var(--font-size-xs);
    color: var(--color-grey-text);
  }

  input[type='checkbox'] {
    appearance: none;
    margin: 0;
    width: var(--checkbox-size);
    height: var(--checkbox-size);
    position: relative;
    border-radius: var(--radius-sm);

    &::before {
      position: absolute;
      content: '';
      width: 100%;
      height: 100%;
      border: 1.5px solid var(--color-grey-text);
      border-radius: inherit;
      background-color: var(--color-card-bg);
    }

    &:checked {
      &::before {
        border-color: var(--color-accent-graphic);
      }

      + label {
        color: var(--color-accent-text);
        font-weight: var(--font-weight-semibold);
      }

      &::after {
        content: '';
        display: inline-block;
        width: 1rem;
        height: 1rem;
        position: absolute;
        inset: 0;
        margin: auto;
        background-color: var(--color-accent-graphic);
        mask-image: url('data:image/svg+xml;utf8,<svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M20.8568 7.39978L20.5033 7.7533L9.90371 18.3539L9.55019 18.7074L3.14297 12.3002L5.2748 10.1683L9.54922 14.4427L18.3715 5.62146L18.725 5.26794L20.8568 7.39978Z" fill="red" stroke="red"/></svg>');
        mask-size: contain;
        mask-repeat: no-repeat;
      }
    }

    &:focus-visible {
      outline: 1px solid var(--focus-color);

      &::before {
        border-color: var(--focus-color);
      }
    }
  }
}

.checkbox-variant--3d {
  --checkbox-size: 1.5rem;

  input[type='checkbox'] {
    &::before {
      border-width: 1.5px;
      box-shadow: 1.5px 1.5px 0 0 var(--color-grey-text);
      transition-property: border-color, outline-color, box-shadow;
      transition-duration: var(--duration-sm);
    }

    &:focus-visible {
      &::before {
        box-shadow: 1.5px 1.5px 0 0 var(--focus-color);
      }

      &:checked:before {
        box-shadow: 1.5px 1.5px 0 0 var(--focus-color);
      }
    }

    &:checked::before {
      box-shadow: 1.5px 1.5px 0 0 var(--color-accent-graphic);
    }

    &:checked::after {
      width: 1.25rem;
      height: 1.25rem;
    }
  }
}

.checkbox-wrapper > .error-wrapper {
  flex-basis: 100%;
}

:where(.checkbox-wrapper.show-invalid:has(:invalid)),
:where(.checkbox-wrapper.custom-error),
:where(.show-invalid) .checkbox-wrapper:has(:invalid) {
  input[type='checkbox']::before {
    border-color: var(--color-red-graphic);
  }

  .error-wrapper .error {
    display: flex;
  }
}
</style>
