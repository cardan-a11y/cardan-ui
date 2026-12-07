<script setup lang="ts">
/**
 * A radio with its label. `variant="outline"` puts both in a pill;
 * `variant="tile"` is the label alone as a bordered tile, the radio hidden
 * (focus shows on the tile), for a choice with an icon or a flag before its
 * text, such as the Academy's language and theme fields. `variant="card"`
 * is a bordered card with the radio, a bold label and its `description`,
 * clickable as a whole.
 */
const model = defineModel<boolean | string | number>();

const {
  id = useId(),
  variant = 'default',
  label = undefined,
  description = undefined,
  title = undefined,
  name = undefined,
  value = undefined,
  tabindex = undefined,
  lang = undefined,
} = defineProps<{
  label?: string;
  /** Under the label, and the radio's description */
  description?: string;
  title?: string;
  name?: string;
  value?: string | number | boolean;
  required?: boolean;
  disabled?: boolean;
  hideLabel?: boolean;
  tabindex?: string;
  lang?: string;
  id?: string;
  variant?: 'default' | 'outline' | '3d' | 'tile' | 'card';
}>();
</script>

<template>
  <div
    :class="[
      'radio-wrapper',
      disabled && 'disabled',
      `radio-variant--${variant}`,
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
      :aria-describedby="description ? `description-${id}` : undefined"
      type="radio"
    />

    <label
      :for="id"
      :title="title"
      :lang="lang"
      :class="[hideLabel && 'visuallyhidden', disabled && 'disabled']"
    >
      <slot name="label" />

      <span v-if="label">{{ label }}</span>
    </label>

    <p v-if="description" :id="`description-${id}`" class="radio-description">
      {{ description }}
    </p>

    <slot name="default" />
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

.radio-wrapper {
  display: flex;
  align-items: center;
  transition-property: opacity;
  transition-duration: var(--duration-sm);

  &.disabled {
    opacity: 0.35;
  }

  label {
    font-size: var(--font-size-sm);
    padding-inline-start: 0.5rem;
  }

  input[type='radio'] {
    appearance: none;
    margin: 0;
    width: 1.25rem;
    height: 1.25rem;
    position: relative;
    border-radius: var(--radius-full);

    &::before {
      position: absolute;
      content: '';
      width: 100%;
      height: 100%;
      border: 1.5px solid var(--color-grey-text);
      border-radius: inherit;
      background-color: var(--color-card-bg);
    }

    &:checked::before {
      border-color: var(--color-accent-graphic);
    }

    &:focus-visible {
      outline: 1px solid var(--focus-color);

      &::before {
        border-color: var(--focus-color);
      }
    }

    &::after {
      content: '';
      position: absolute;
      inset: 0;
      margin: auto;
      width: 0.875rem;
      height: 0.875rem;
      box-shadow: inset 0 0 0 0 transparent;
      border-radius: var(--radius-full);
      transition-property: box-shadow;
      transition-duration: var(--duration-sm);
    }

    &:checked::after {
      box-shadow: inset 0 0 0 8px var(--color-accent-graphic);
    }
  }
}

.radio-variant--outline {
  position: relative;
  border-radius: var(--radius-full);
  background-color: var(--color-input-bg);
  border: 1px solid var(--color-grey-graphic);
  padding-block: 0.5rem;
  padding-inline: 0.5rem 1rem;

  label {
    &::after {
      content: '';
      position: absolute;
      inset: 0;
    }
  }

  &:not(:disabled, :focus-visible):hover {
    border-color: var(--focus-color);
  }
}

.radio-variant--tile {
  position: relative;

  input[type='radio'] {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    z-index: -1;

    &::before,
    &::after {
      content: none;
    }

    &:focus-visible + label {
      outline: 2px solid var(--focus-color);
      outline-offset: 2px;
    }

    &:checked + label {
      color: var(--color-accent-text);
      border-color: var(--color-accent-graphic);

      .iconify {
        color: var(--color-accent-graphic);
      }

      @media (forced-colors: active) {
        color: Highlight;
        border-color: Highlight;
      }
    }
  }

  label {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    padding-block: 0.5rem;
    padding-inline: 1rem;
    border: 2px solid var(--color-grey-light);
    border-radius: var(--radius-md);
    background-color: var(--color-card-bg);
    font-size: var(--font-size-sm);
    cursor: pointer;
    transition-property: background-color, border-color, opacity;
    transition-duration: var(--duration-sm);

    .iconify {
      color: var(--color-grey-text);
    }

    &:not(.disabled):hover {
      background-color: var(--color-white);
    }
  }
}

.radio-wrapper .radio-description {
  flex-basis: 100%;
  margin-block: 0.25rem 0;
  padding-inline-start: 1.75rem;
  font-size: var(--font-size-xs);
  color: var(--color-grey-text);
}

.radio-variant--3d .radio-description {
  padding-inline-start: 2rem;
}

.radio-variant--tile .radio-description {
  padding-inline-start: 0;
}

.radio-wrapper:has(.radio-description) {
  flex-wrap: wrap;
}

.radio-variant--card {
  position: relative;
  display: grid;
  grid-template-columns: auto 1fr;
  align-content: start;
  column-gap: 0.75rem;
  row-gap: 0.5rem;
  block-size: 100%;
  padding: 1.25rem;
  border: 1px solid var(--color-grey-light);
  border-radius: var(--radius-lg);
  background-color: var(--color-card-bg);
  transition-property: background-color, border-color, opacity;
  transition-duration: var(--duration-sm);

  input[type='radio'] {
    align-self: center;
    width: 1.25rem;
    height: 1.25rem;

    &:focus-visible {
      outline: none;
    }
  }

  label {
    padding-inline-start: 0;
    font-size: var(--font-size-md);
    font-weight: var(--font-weight-semibold);
    cursor: pointer;

    &::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
    }
  }

  .radio-description {
    grid-column: 2;
    margin: 0;
    padding: 0;
    font-size: var(--font-size-sm);
  }

  &:not(.disabled):hover {
    border-color: var(--color-accent-graphic);
  }

  &:has(:checked) {
    border-color: var(--color-accent-graphic);
    background-color: var(--color-accent-bg);

    .radio-description {
      color: var(--color-text);
    }

    @media (forced-colors: active) {
      border-color: Highlight;
    }
  }

  &:has(:focus-visible) {
    outline: 2px solid var(--focus-color);
    outline-offset: 2px;
  }
}

.radio-variant--3d {
  input[type='radio'] {
    width: 1.5rem;
    height: 1.5rem;

    &::after {
      width: 1rem;
      height: 1rem;
    }
  }
}
</style>
