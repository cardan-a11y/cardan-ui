<script setup lang="ts">
/**
 * A radio with its label. `variant="outline"` puts both in a pill;
 * `variant="tile"` is the label alone as a bordered tile, the radio hidden
 * (focus shows on the tile), for a choice with an icon or a flag before its
 * text, such as the Academy's language and theme fields. `variant="card"`
 * is a bordered card with the radio, a bold label and its `instruction`,
 * clickable as a whole.
 */
const model = defineModel<boolean | string | number>();

const {
  id = useId(),
  variant = 'default',
  label = undefined,
  instruction = undefined,
  title = undefined,
  name = undefined,
  value = undefined,
  tabindex = undefined,
  lang = undefined,
} = defineProps<{
  label?: string;
  /** Under the label, and the radio's description */
  instruction?: string;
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
      :aria-describedby="instruction ? `instruction-${id}` : undefined"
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

    <p v-if="instruction" :id="`instruction-${id}`" class="instruction">
      {{ instruction }}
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
    padding-inline-start: var(--space-xs);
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
  padding-block: var(--space-xs);
  padding-inline: var(--space-xs) var(--space-md);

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
    gap: var(--flow-md);
    padding-block: var(--space-xs);
    padding-inline: var(--space-md);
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

.radio-wrapper .instruction {
  flex-basis: 100%;
  margin-block: var(--flow-xs) 0;
  padding-inline-start: 1.75rem;
  font-size: var(--font-size-xs);
  color: var(--color-grey-text);
}

.radio-variant--3d .instruction {
  padding-inline-start: var(--space-xxl);
}

.radio-variant--tile .instruction {
  padding-inline-start: 0;
}

.radio-wrapper:has(.instruction) {
  flex-wrap: wrap;
}

.radio-variant--card {
  position: relative;
  display: grid;
  grid-template-columns: auto 1fr;
  align-content: start;
  column-gap: var(--space-sm);
  row-gap: var(--space-xs);
  block-size: 100%;
  padding: var(--space-lg);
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

  .instruction {
    grid-column: 2;
    margin: 0;
    padding: 0;
    font-size: var(--font-size-sm);
  }

  &:not(:has(:checked), .disabled):hover {
    border-color: var(--color-grey-graphic);
  }

  &:has(:checked) {
    border-color: var(--color-accent-graphic);
    background-color: var(--color-accent-bg);

    .instruction {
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
