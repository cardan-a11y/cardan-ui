<script setup lang="ts">
import type { Locale } from '#i18n';

/**
 * The languages the app offers, as radios named in their own language.
 * `variant="menu"` (default) switches the interface at once, as in a user
 * menu. `variant="field"` is a form field on RadioGroup's tiles, a flag
 * before each name, as the Academy's profile form: it writes only `v-model`,
 * the form saves it, and the interface follows once the profile holds it (the
 * auth layer applies it). Both emit `change` with the chosen code.
 */
const {
  variant = 'menu',
  label = undefined,
  name = undefined,
  customError = undefined,
} = defineProps<{
  variant?: 'menu' | 'field';
  /** Field: the legend; "Language" by default */
  label?: string;
  /** Field: the radios' name, for a form post */
  name?: string;
  required?: boolean;
  /** Field: an error the browser cannot find, such as the server's */
  customError?: string;
  showInvalid?: boolean;
}>();

/** Field: the chosen language's code */
const model = defineModel<string>();

const emit = defineEmits<{
  change: [string];
}>();

const { t, locale, locales, setLocale } = useI18n();

const id = useId();

const userLang = computed({
  get: () => locale.value,
  set: (value: Locale) => {
    setLocale(value);
    emit('change', value);
  },
});

// Plain strings: an app with one locale narrows `code` to it, and the
// template's flag checks would no longer type-check
const options = computed<{ value: string; label: string; lang: string }[]>(() =>
  locales.value.map((option) => ({
    value: option.code,
    label: option.name ?? option.code,
    lang: option.language ?? option.code,
  })),
);

// RadioGroup's model takes any option value; these are the locale codes
const fieldValue = computed<string | number | boolean | undefined>({
  get: () => model.value,
  set: (value) => {
    model.value = String(value);
    emit('change', String(value));
  },
});
</script>

<template>
  <RadioGroup
    v-if="variant === 'field'"
    v-model="fieldValue"
    :options="options"
    :label="label ?? t('general.language')"
    :name="name"
    :required="required"
    :custom-error="customError"
    :show-invalid="showInvalid"
    class="language-select-field"
    variant="tile"
    inline
  >
    <template #option="{ option }">
      <svg
        v-if="option.value === 'nl'"
        class="language-flag"
        width="12"
        height="9"
        viewBox="0 0 12 9"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path d="M0 0H12V3H0V0Z" fill="#AE1C28" />
        <path d="M0 3H12V6H0V3Z" fill="white" />
        <path d="M0 6H12V9H0V6Z" fill="#21468B" />
      </svg>
      <svg
        v-else-if="option.value === 'en'"
        class="language-flag"
        width="12"
        height="9"
        viewBox="0 0 12 9"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path d="M0 0H12V9H0V0Z" fill="#012169" />
        <path
          d="M1.40625 0L5.98125 3.39375L10.5375 0H12V1.1625L7.5 4.51875L12 7.85625V9H10.5L6 5.64375L1.51875 9H0V7.875L4.48125 4.5375L0 1.2V0H1.40625Z"
          fill="white"
        />
        <path
          d="M7.95 5.26875L12 8.25V9L6.91875 5.26875H7.95ZM4.5 5.64375L4.6125 6.3L1.0125 9H0L4.5 5.64375ZM12 0V0.05625L7.33125 3.58125L7.36875 2.75625L11.0625 0H12ZM0 0L4.48125 3.3H3.35625L0 0.7875V0Z"
          fill="#C8102E"
        />
        <path d="M4.51875 0V9H7.51875V0H4.51875ZM0 3V6H12V3H0Z" fill="white" />
        <path
          d="M0 3.61875V5.41875H12V3.61875H0ZM5.11875 0V9H6.91875V0H5.11875Z"
          fill="#C8102E"
        />
      </svg>
    </template>
  </RadioGroup>

  <div v-else class="language-select-wrapper">
    <fieldset class="language-fieldset">
      <legend>{{ $t('general.language') }}</legend>

      <ul role="list" class="language-options-list">
        <li
          v-for="option in locales"
          :key="option.code"
          class="language-option"
        >
          <input
            :id="`${id}-${option.code}`"
            v-model="userLang"
            :name="id"
            :value="option.code"
            type="radio"
          />
          <label
            :for="`${id}-${option.code}`"
            :lang="option.language ?? option.code"
          >
            {{ option.name ?? option.code }}
          </label>
        </li>
      </ul>
    </fieldset>
  </div>
</template>

<style>
.language-select-field {
  .radio-list.inline {
    gap: 0.5rem;
  }

  .language-flag {
    flex-shrink: 0;
    inline-size: 1.125rem;
    block-size: auto;
  }
}

:where(label) {
  font-weight: var(--font-weight-medium);
  -webkit-user-select: none;
  user-select: none;
}

:where(fieldset) {
  border: none;
  padding: 0;
  margin-inline: 0;
}

:where(legend) {
  padding: 0;
  -webkit-user-select: none;
  user-select: none;
}

.language-fieldset {
  legend {
    width: 100%;
    font-size: var(--font-size-xs);
    color: var(--color-grey-text);
    margin-block-end: 0.5rem;
  }
}

.language-options-list {
  display: inline-flex;
  gap: 0.5rem;
  justify-content: space-between;
}

.language-option {
  flex-grow: 1;

  input[type='radio'] {
    position: absolute;
    z-index: -1;
    opacity: 0;

    + label {
      font-size: var(--font-size-xs);
      display: flex;
      align-items: center;
      padding-block: 0.35rem;
      padding-inline: 0.5rem 0.65rem;
      min-width: 75px;
      justify-content: center;
      border: 1px solid var(--color-grey-light);
      border-radius: var(--radius-md);
      color: var(--color-grey-text);
      background-color: var(--color-card-bg);

      &:hover {
        color: var(--color-text);
        border-color: var(--color-grey-graphic);
        background-color: var(--color-white);
      }
    }

    &:focus-visible {
      + label {
        outline: 2px solid var(--focus-color);
        outline-offset: 2px;
      }
    }

    &:checked {
      + label {
        color: var(--color-accent-text);
        border-color: var(--color-accent-graphic);
        background-color: var(--color-accent-bg);

        .iconify {
          color: var(--color-accent-graphic);
        }
      }
    }
  }
}
</style>
