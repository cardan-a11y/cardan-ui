<script setup lang="ts">
/**
 * The color mode: light, dark or the system's, as radios with an icon.
 * `variant="menu"` (default) is the compact group of a user menu.
 * `variant="field"` is a form field on RadioGroup's tiles, as the Academy's
 * profile form, that also writes `v-model`, for the form to save. Both set
 * `useColorMode().preference` at once and emit `change` with the choice.
 */
const {
  variant = 'menu',
  label = undefined,
  name = undefined,
  customError = undefined,
} = defineProps<{
  variant?: 'menu' | 'field';
  /** Field: the legend; "Theme" by default */
  label?: string;
  /** Field: the radios' name, for a form post */
  name?: string;
  required?: boolean;
  /** Field: an error the browser cannot find, such as the server's */
  customError?: string;
  showInvalid?: boolean;
}>();

/** Field: the chosen color mode, `light`, `dark` or `system` */
const model = defineModel<string>();

const emit = defineEmits<{
  change: [string];
}>();

const { t } = useI18n();
const colorMode = useColorMode();

const id = useId();

const options = computed(() => [
  {
    value: 'light',
    label: t('theme.light'),
    icon: 'material-symbols:light-mode-outline-rounded',
  },
  {
    value: 'dark',
    label: t('theme.dark'),
    icon: 'material-symbols:dark-mode-outline-rounded',
  },
  {
    value: 'system',
    label: t('theme.system'),
    icon: 'material-symbols:computer-outline-rounded',
  },
]);

// RadioGroup's model takes any option value; these are the three modes
const fieldValue = computed<string | number | boolean | undefined>({
  get: () => model.value,
  set: (value) => {
    model.value = String(value);
    colorMode.preference = String(value);
    emit('change', String(value));
  },
});
</script>

<template>
  <RadioGroup
    v-if="variant === 'field'"
    v-model="fieldValue"
    :options="options"
    :label="label ?? t('theme.heading')"
    :name="name"
    :required="required"
    :custom-error="customError"
    :show-invalid="showInvalid"
    class="theme-select-field"
    variant="tile"
    inline
  >
    <template #option="{ option }">
      <Icon :name="option.icon" />
    </template>
  </RadioGroup>

  <div v-else class="theme-select-wrapper">
    <fieldset class="color-theme-fieldset">
      <legend>
        {{ $t('theme.heading') }}
      </legend>

      <ul role="list" class="theme-options-list">
        <li class="color-theme-option">
          <input
            :id="`${id}-light`"
            v-model="colorMode.preference"
            :name="id"
            value="light"
            type="radio"
            @change="emit('change', 'light')"
          />

          <label :for="`${id}-light`">
            <Icon name="material-symbols:light-mode-outline-rounded" />

            <span>
              {{ $t('theme.light') }}
            </span>
          </label>
        </li>

        <li class="color-theme-option">
          <input
            :id="`${id}-dark`"
            v-model="colorMode.preference"
            :name="id"
            value="dark"
            type="radio"
            @change="emit('change', 'dark')"
          />

          <label :for="`${id}-dark`">
            <Icon name="material-symbols:dark-mode-outline-rounded" />

            <span>
              {{ $t('theme.dark') }}
            </span>
          </label>
        </li>

        <li class="color-theme-option">
          <input
            :id="`${id}-system`"
            v-model="colorMode.preference"
            :name="id"
            value="system"
            type="radio"
            @change="emit('change', 'system')"
          />

          <label :for="`${id}-system`">
            <Icon name="material-symbols:computer-outline-rounded" />

            <span>
              {{ $t('theme.system') }}
            </span>
          </label>
        </li>
      </ul>
    </fieldset>
  </div>
</template>

<style>
.theme-select-field .radio-list.inline {
  gap: 0.5rem;
}

.theme-select-wrapper {
  label,
  legend {
    font-weight: var(--font-weight-medium);
    -webkit-user-select: none;
    user-select: none;
  }

  legend {
    padding: 0;
  }

  fieldset {
    border: none;
    padding: 0;
    margin-inline: 0;
  }
}

.color-theme-fieldset {
  legend {
    width: 100%;
    font-size: var(--font-size-xs);
    color: var(--color-grey-text);
    margin-block-end: 0.5rem;
  }
}

.theme-options-list {
  display: inline-flex;
  gap: 0.5rem;
  justify-content: space-between;
}

.color-theme-option {
  flex-grow: 1;

  input[type='radio'] {
    position: absolute;
    z-index: -1;
    opacity: 0;

    + label {
      font-size: var(--font-size-xs);
      display: flex;
      gap: 0.35rem;
      align-items: center;
      padding-block: 0.35rem;
      padding-inline: 0.5rem;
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
      }
    }
  }
}
</style>
