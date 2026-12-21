<script setup lang="ts">
/**
 * A button that opens a list of links or buttons: an APG disclosure, no menu
 * roles. It leaves the pattern in one place: focus moves to its first item
 * when it opens.
 */
const {
  fontSize = undefined,
  iconSize = undefined,
  label = undefined,
  hideLabel = true,
  list = undefined,
  borderRadius = 'md',
  icon = 'material-symbols:more-horiz',
  iconPos = 'start',
  buttonVariant = 'outline',
  size = 'md',
  placement = 'bottom',
  span = undefined,
  maxWidth = undefined,
  ariaDescribedby = undefined,
  loading = false,
  id = useId(),
} = defineProps<{
  fontSize?: FontSize;
  iconSize?: FontSize;
  borderRadius?: string;
  label?: string;
  hideLabel?: boolean;
  list?: MenuItem[];
  icon?: string;
  iconPos?: 'start' | 'end';
  buttonVariant?: ButtonVariant;
  size?: ButtonSize;
  placement?: 'bottom' | 'top' | 'left' | 'right';
  span?: 'bottom' | 'top' | 'left' | 'right';
  maxWidth?: number | 'none';
  disabled?: boolean;
  loading?: boolean;
  showArrowIcon?: boolean;
  ariaDescribedby?: string;
  id?: string;
}>();

const computedStyle = computed(() => ({
  '--popover-font-size': fontSize && `var(--font-size-${fontSize})`,
  '--popover-icon-size': iconSize && `var(--font-size-${iconSize})`,
  '--popover-radius': `var(--radius-${['xxs', 'xs'].includes(size) ? 'sm' : borderRadius})`,
}));

const contentStyle = computed(() => ({
  '--popover-max-width':
    maxWidth === undefined
      ? undefined
      : maxWidth === 'none'
        ? 'none'
        : `${maxWidth}px`,
}));

const popoverContentRef = useTemplateRef<HTMLDivElement | null>(
  'popoverContent',
);
const triggerRef = useTemplateRef<HTMLButtonElement>('popoverTrigger');

const SLIDE_IN_PX = 8;

function onToggle(event: Event) {
  if ((event as ToggleEvent).newState === 'open') {
    nextTick(() => {
      // Focus already in it stays: the event comes a task after the trigger
      // opened it, so a key may have moved focus in first
      const content = popoverContentRef.value;
      if (content?.contains(document.activeElement)) return;
      const first = firstFocusable(content);
      if (!first) return;

      // A plain focus() makes Chromium scroll a menu above its trigger to the
      // middle of the viewport, page and trigger along
      first.focus({ preventScroll: true });
      const { top, bottom } = first.getBoundingClientRect();
      if (top < SLIDE_IN_PX || bottom > window.innerHeight - SLIDE_IN_PX) {
        first.scrollIntoView({ block: 'nearest' });
      }
    });
  } else {
    unpark();
  }
}

// Safari does not focus a clicked trigger, so the browser has nothing to give
// focus back to: focus in the panel goes to the trigger before it hides
function onBeforeToggle(event: Event) {
  if ((event as ToggleEvent).newState !== 'closed') return;
  if (popoverContentRef.value?.contains(document.activeElement)) focusTrigger();
}

function focusTrigger() {
  triggerRef.value?.focus({ preventScroll: true });
}

const { onPress, onFocusOut, unpark } = useFocusLeave({
  elements: () => [popoverContentRef.value, triggerRef.value],
  close: hidePopover,
});

const route = useRoute();
watch(
  () => route.path,
  () => {
    if (popoverContentRef.value?.matches(':popover-open')) hidePopover();
  },
);

function handleMenuClick(item: MenuItem) {
  emit('click', item);
  // Safari does not focus a clicked item, so focus fell around the panel
  // (`main`); focus the click's handler moved elsewhere is left alone
  const content = popoverContentRef.value;
  if (content && document.activeElement?.contains(content)) focusTrigger();
  hidePopover();
}

function ignoreWhileLoading(event: Event) {
  if (loading) event.preventDefault();
}

function hidePopover() {
  popoverContentRef.value?.hidePopover();
}

function focusElement() {
  triggerRef.value?.focus();
}

defineExpose({ triggerRef, focusElement, hidePopover });

const emit = defineEmits<{
  click: [event: MenuItem];
}>();
</script>

<template>
  <div class="popover-wrapper">
    <button
      ref="popoverTrigger"
      type="button"
      :popovertarget="id"
      :disabled="disabled"
      :aria-disabled="loading || undefined"
      :aria-busy="loading || undefined"
      :class="[
        'popover-trigger',
        `popover-trigger-variant--${buttonVariant}`,
        `popover-trigger-size--${size}`,
        `popover-icon-position--${iconPos}`,
      ]"
      :style="computedStyle"
      :aria-describedby="ariaDescribedby"
      @mousedown="onPress"
      @focusout="onFocusOut"
      @click="ignoreWhileLoading"
    >
      <Icon v-if="loading" name="svg-spinners:90-ring-with-bg" />
      <Icon v-else :name="icon" />

      <template v-if="label">
        <span
          :id="'popover-label-' + id"
          :class="hideLabel ? 'visuallyhidden' : undefined"
          class="popover-label"
        >
          {{ label }}
        </span>

        <Icon
          v-if="!hideLabel && showArrowIcon"
          name="material-symbols:keyboard-arrow-down-rounded"
        />
      </template>

      <span v-else :id="'popover-label-' + id" class="visuallyhidden">
        {{ $t('aria.popover') }}
      </span>
    </button>

    <div
      :id="id"
      ref="popoverContent"
      popover
      class="popover-content-wrapper"
      :data-placement="placement"
      :data-span="span"
      :style="contentStyle"
      @beforetoggle="onBeforeToggle"
      @toggle="onToggle"
      @mousedown="onPress"
      @focusout="onFocusOut"
    >
      <div class="popover-content">
        <slot name="default" />

        <MenuList
          v-if="list?.length"
          :list="list"
          button-size="lg"
          font-size="sm"
          icon-size="lg"
          :aria-labelledby="'popover-label-' + id"
          @click="handleMenuClick($event)"
        >
          <template #menu-list-item="{ item }">
            <slot name="menu-list-item" :item="item" />
          </template>
        </MenuList>

        <slot name="content" />
      </div>
    </div>
  </div>
</template>

<style>
.popover-trigger {
  flex-grow: 1;
  display: inline-flex;
  gap: var(--space-xxs);
  align-items: center;
  justify-content: center;
  white-space: nowrap;
  border: 1px solid transparent;
  border-radius: var(--popover-radius);
  transition-property: color, background-color, opacity;
  transition-duration: var(--duration-sm);
  font-size: var(--popover-font-size);
  outline: 2px solid transparent;
  outline-offset: 2px;

  &:focus-visible {
    outline-color: var(--focus-color);
  }

  &:disabled,
  &[aria-disabled='true'] {
    opacity: 35%;
  }

  &:not(:disabled, [aria-disabled='true']):hover {
    background-color: color-mix(
      in srgb,
      var(--color-grey-bg) 95%,
      var(--color-black)
    );
  }
}

:where(.popover-content-wrapper) {
  --divider-bleed: 0px;
}

.popover-content-wrapper {
  position-area: var(--popover-placement, block-end);
  position-try-fallbacks:
    flip-block,
    flip-inline,
    flip-block flip-inline;
  position-try-order: most-block-size;
  margin: 0;
  inset: auto;
  max-inline-size: var(--popover-max-width, none);
  border: 1px solid var(--popover-border-color);
  border-radius: var(--radius-md);
  background-color: var(--color-card-bg);
  transition-property: display, overlay, opacity, translate;
  transition-duration: 0s;
  transition-behavior: allow-discrete;

  &:popover-open {
    opacity: 1;
    translate: none;
    transition-duration: var(--duration-sm);

    @starting-style {
      opacity: 0;
    }
  }

  p {
    &:first-child {
      margin-block-start: 0;
    }
    &:last-child {
      margin-block-end: 0;
    }
  }

  .menu-list-nav {
    --menu-list-divider-space: var(--space-xs);

    padding: var(--space-xxs);

    .menu-list {
      min-width: 240px;
    }

    .menu-list-item {
      > .button {
        border-radius: var(--radius-md);
      }

      + .menu-list-item {
        margin-block-start: var(--space-xxs);
      }
    }
  }
}

.popover-content-wrapper[data-placement='top'] {
  --popover-placement: block-start;
  margin-block: var(--space-xs);

  &:popover-open {
    @starting-style {
      translate: 0 0.5rem;
    }
  }

  &[data-span='left'] {
    position-area: var(--popover-placement) span-inline-start;
  }
  &[data-span='right'] {
    position-area: var(--popover-placement) span-inline-end;
  }
}

.popover-content-wrapper[data-placement='bottom'] {
  --popover-placement: block-end;
  margin-block: var(--space-xs);

  &:popover-open {
    @starting-style {
      translate: 0 -0.5rem;
    }
  }

  &[data-span='left'] {
    position-area: var(--popover-placement) span-inline-start;
  }
  &[data-span='right'] {
    position-area: var(--popover-placement) span-inline-end;
  }
}

.popover-content-wrapper[data-placement='left'] {
  --popover-placement: inline-start;
  margin-inline-end: var(--space-xs);

  &:popover-open {
    @starting-style {
      translate: 0.5rem 0;
    }
  }

  &[data-span='top'] {
    position-area: var(--popover-placement) span-block-start;
  }
  &[data-span='bottom'] {
    position-area: var(--popover-placement) span-block-end;
  }
}

.popover-content-wrapper[data-placement='right'] {
  --popover-placement: inline-end;
  margin-inline-start: var(--space-xs);

  &:popover-open {
    @starting-style {
      translate: -0.5rem 0;
    }
  }

  &[data-span='top'] {
    position-area: var(--popover-placement) span-block-start;
  }
  &[data-span='bottom'] {
    position-area: var(--popover-placement) span-block-end;
  }
}

.popover-icon-position--start {
  flex-direction: row;
}

.popover-icon-position--end {
  flex-direction: row-reverse;
}

.popover-trigger-variant--outline {
  background-color: var(--color-input-bg);
  border-color: var(--popover-border-color);

  &:not(:disabled, [aria-disabled='true']):hover {
    background-color: var(--color-grey-bg);
  }
}

.popover-trigger-variant--primary {
  --focus-color: var(--color-accent-text);
  color: var(--color-on-accent);
  background-color: var(--color-accent);

  &:not(:disabled, [aria-disabled='true']):hover {
    background-color: var(--color-accent-hover);
  }
}

.popover-trigger-variant--secondary {
  color: var(--color-text);
  background-color: var(--color-grey-bg);

  &:not(:disabled, [aria-disabled='true']):hover {
    background-color: color-mix(
      in srgb,
      var(--color-grey-bg) 95%,
      var(--color-black)
    );
  }
}

.popover-trigger-variant--ghost {
  color: var(--color-text);
  background-color: transparent;

  &:not(:disabled, [aria-disabled='true']):hover {
    background-color: var(--color-ghost-hover-bg);
  }
}

.popover-trigger-size--xxs {
  position: relative;
  height: 1.25rem;
  min-width: 1.25rem;
  font-size: var(--popover-font-size, var(--font-size-xs));
  --popover-trigger-padding-inline: 0.125rem;
  padding-inline: var(--popover-trigger-padding-inline);

  /* Enlarge the click target to at least 24×24px (WCAG 2.5.8) */
  &::after {
    content: '';
    position: absolute;
    inset: -50%;
    margin: auto;
    min-width: 1.5rem;
    min-height: 1.5rem;
    max-width: 100%;
    max-height: 100%;
  }

  .popover-label {
    padding-inline: 0.1rem;
  }

  .iconify {
    font-size: var(--popover-icon-size, var(--font-size-sm));
  }
}

.popover-trigger-size--xs {
  height: 1.5rem;
  min-width: 1.5rem;
  font-size: var(--popover-font-size, var(--font-size-sm));
  --popover-trigger-padding-inline: var(--space-xxs);
  padding-inline: var(--popover-trigger-padding-inline);

  .popover-label {
    padding-inline: var(--space-sm);
  }

  .iconify {
    font-size: var(--popover-icon-size, var(--font-size-md));
  }
}

.popover-trigger-size--sm {
  height: 2rem;
  min-width: 2rem;
  font-size: var(--popover-font-size, var(--font-size-sm));
  --popover-trigger-padding-inline: 0.35rem;
  padding-inline: var(--popover-trigger-padding-inline);

  .popover-label {
    padding-inline: 0.1rem;
  }

  .iconify {
    font-size: var(--popover-icon-size, var(--font-size-md));
  }
}

.popover-trigger-size--md {
  height: 2.5rem;
  min-width: 2.5rem;
  font-size: var(--popover-font-size, var(--font-size-md));
  --popover-trigger-padding-inline: var(--space-xs);
  padding-inline: var(--popover-trigger-padding-inline);

  .popover-label {
    padding-inline: 0.2rem;
  }

  .iconify {
    font-size: var(--popover-icon-size, var(--font-size-lg));
  }
}

.popover-trigger-size--lg {
  height: 2.75rem;
  min-width: 2.75rem;
  font-size: var(--popover-font-size, var(--font-size-md));
  --popover-trigger-padding-inline: var(--space-xs);
  padding-inline: var(--popover-trigger-padding-inline);

  .popover-label {
    padding-inline: 0.2rem;
  }

  .iconify {
    font-size: var(--popover-icon-size, var(--font-size-lg));
  }
}

.popover-trigger-size--xl {
  height: 3rem;
  min-width: 3rem;
  font-size: var(--popover-font-size, var(--font-size-lg));
  --popover-trigger-padding-inline: var(--space-sm);
  padding-inline: var(--popover-trigger-padding-inline);

  .popover-label {
    padding-inline: var(--space-xxs);
  }

  .iconify {
    font-size: var(--popover-icon-size, var(--font-size-xxl));
  }
}
</style>
