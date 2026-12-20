<script setup lang="ts">
/**
 * A toggletip, not a hover tooltip: a button that shows its text in a live
 * region, with focus left on the button.
 */
const {
  label = undefined,
  fontSize = undefined,
  iconSize = undefined,
  iconColor = undefined,
  tabindex = undefined,
  maxWidth = 400,
  placement = 'top',
  span = undefined,
  hideLabel = true,
  icon = 'material-symbols:help-outline-rounded',
  id = useId(),
} = defineProps<{
  label?: string;
  fontSize?: FontSize;
  iconSize?: FontSize;
  iconColor?: string;
  placement?: 'bottom' | 'top' | 'left' | 'right';
  span?: 'bottom' | 'top' | 'left' | 'right';
  icon?: string;
  hideLabel?: boolean;
  tabindex?: string;
  maxWidth?: number | 'none';
  id?: string;
}>();

const computedStyle = computed(() => ({
  '--tooltip-font-size': fontSize && `var(--font-size-${fontSize})`,
  '--tooltip-icon-size': iconSize && `var(--font-size-${iconSize})`,
  '--tooltip-icon-color': iconColor && `var(--color-${iconColor})`,
}));

const contentStyle = computed(() => ({
  '--tooltip-max-width':
    maxWidth === undefined
      ? undefined
      : maxWidth === 'none'
        ? 'none'
        : `${maxWidth}px`,
}));

const tooltipContentRef = useTemplateRef<HTMLDivElement | null>(
  'tooltipContent',
);

const isOpen = ref(false);

function onToggle(event: Event) {
  isOpen.value = (event as ToggleEvent).newState === 'open';
  if (!isOpen.value) unpark();
}

const triggerRef = useTemplateRef<HTMLButtonElement>('trigger');

const { onPress, onFocusOut, unpark } = useFocusLeave({
  elements: () => [tooltipContentRef.value, triggerRef.value],
  close: () => tooltipContentRef.value?.hidePopover(),
  isOpen: () => !!tooltipContentRef.value?.matches(':popover-open'),
});
</script>

<template>
  <div class="tooltip-wrapper" aria-live="polite">
    <button
      ref="trigger"
      type="button"
      class="tooltip-trigger-button"
      :popovertarget="id"
      :style="computedStyle"
      :tabindex="tabindex"
      @focusout="onFocusOut"
    >
      <span
        v-if="label && hideLabel"
        :id="'tooltip-label-' + id"
        class="icon-only visuallyhidden"
      >
        {{ $t('aria.more-info-about', { label }) }}
      </span>

      <span v-else-if="label && !hideLabel" :id="'tooltip-label-' + id">
        {{ label }}
        <span class="visuallyhidden">({{ $t('aria.more-info') }})</span>
      </span>

      <span v-else class="visuallyhidden">{{ $t('aria.more-info') }}</span>

      <Icon :name="icon" />
    </button>

    <div
      :id="id"
      ref="tooltipContent"
      popover
      class="tooltip-content-wrapper"
      :data-placement="placement"
      :data-span="span"
      :style="contentStyle"
      @toggle="onToggle"
      @mousedown="onPress"
      @focusout="onFocusOut"
    >
      <div v-if="isOpen" class="tooltip-content">
        <slot />
      </div>
    </div>
  </div>
</template>

<style>
.tooltip-content-wrapper {
  --tooltip-gap: var(--space-md);

  position-area: var(--tooltip-placement, block-start);
  position-try-fallbacks:
    flip-block,
    flip-inline,
    flip-block flip-inline;
  position-try-order: most-block-size;
  margin: 0;
  inset: auto;
  max-inline-size: var(--tooltip-max-width, none);
  border: 1px solid var(--popover-border-color);
  border-radius: var(--radius-md);
  color: var(--color-text);
  background-color: var(--color-card-bg);
  transition-property: display, overlay, opacity, translate;
  transition-duration: 0s;
  transition-behavior: allow-discrete;

  &:popover-open {
    opacity: 1;
    translate: 0 0;
    transition-duration: var(--duration-sm);

    @starting-style {
      opacity: 0;
    }
  }
}

.tooltip-content {
  font-size: var(--font-size-sm);
  padding-block: var(--space-md);
  padding-inline: 1.35rem;

  p {
    &:first-child {
      margin-block-start: 0;
    }
    &:last-child {
      margin-block-end: 0;
    }
  }
}

.tooltip-content-wrapper[data-placement='top'] {
  --tooltip-placement: block-start;
  margin-block-end: var(--tooltip-gap);

  &:popover-open {
    @starting-style {
      translate: 0 0.5rem;
    }
  }

  &[data-span='left'] {
    position-area: var(--tooltip-placement) span-inline-start;
  }
  &[data-span='right'] {
    position-area: var(--tooltip-placement) span-inline-end;
  }
}

.tooltip-content-wrapper[data-placement='bottom'] {
  --tooltip-placement: block-end;
  margin-block-start: var(--tooltip-gap);

  &:popover-open {
    @starting-style {
      translate: 0 -0.5rem;
    }
  }

  &[data-span='left'] {
    position-area: var(--tooltip-placement) span-inline-start;
  }
  &[data-span='right'] {
    position-area: var(--tooltip-placement) span-inline-end;
  }
}

.tooltip-content-wrapper[data-placement='left'] {
  --tooltip-placement: inline-start;
  margin-inline-end: var(--tooltip-gap);

  &:popover-open {
    @starting-style {
      translate: 0.5rem 0;
    }
  }

  &[data-span='top'] {
    position-area: var(--tooltip-placement) span-block-start;
  }
  &[data-span='bottom'] {
    position-area: var(--tooltip-placement) span-block-end;
  }
}

.tooltip-content-wrapper[data-placement='right'] {
  --tooltip-placement: inline-end;
  margin-inline-start: var(--tooltip-gap);

  &:popover-open {
    @starting-style {
      translate: -0.5rem 0;
    }
  }

  &[data-span='top'] {
    position-area: var(--tooltip-placement) span-block-start;
  }
  &[data-span='bottom'] {
    position-area: var(--tooltip-placement) span-block-end;
  }
}

.tooltip-trigger-button {
  position: relative;
  display: flex;
  gap: var(--flow-sm);
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  /* The 24×24px target (WCAG 2.5.8) is the button's own box, which the margin
     keeps out of the layout: axe-core measures no pseudo-element */
  min-inline-size: 1.5rem;
  min-block-size: 1.5rem;
  margin: calc(var(--space-xxs) * -1);
  padding: var(--space-xxs);
  color: inherit;
  font-size: var(--tooltip-font-size, inherit);
  transition: color var(--duration-sm);

  &:focus-visible {
    border-radius: var(--radius-sm);

    &:has(.icon-only.visuallyhidden) {
      border-radius: var(--radius-full);
    }
    outline-offset: -2px;
  }

  .iconify {
    flex-shrink: 0;
    color: var(--tooltip-icon-color, var(--color-grey-text));
    font-size: var(--tooltip-icon-size, inherit);
    transition: color var(--duration-sm);
  }

  &:hover {
    cursor: help;

    .iconify {
      color: var(--color-text);
    }
  }
}
</style>
