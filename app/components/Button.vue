<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue';
import type { RouteLocationRaw } from 'vue-router';
import { NuxtLink } from '#components';
import { isExternalUrl } from '../utils/url';

const {
  label = undefined,
  ariaLabel = undefined,
  fontSize = undefined,
  fontWeight = undefined,
  iconSize = undefined,
  radius = undefined,
  href = undefined,
  to = undefined,
  title = undefined,
  target = undefined,
  icon = undefined,
  download = undefined,
  hideExternalIcon = false,
  stretched = false,
  loading = false,
  disabled = false,
  ariaDisabled = false,
  ariaDescribedby = undefined,
  disabledTooltipText = undefined,
  tooltipText = undefined,
  tooltipIsName = false,
  external = false,
  iconPos = 'start',
  exact = true,
  variant = 'secondary',
  size = 'md',
  type = 'button',
} = defineProps<{
  label?: string;
  ariaLabel?: string;
  icon?: string;
  iconPos?: 'start' | 'end';
  to?: RouteLocationRaw;
  href?: string;
  /** `_blank` by default for an address on another origin; `_self` keeps such a link in this window */
  target?: string;
  title?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  fontSize?: FontSize;
  /** The text's weight, medium by default; a current tab or menu item stays semibold */
  fontWeight?: FontWeight;
  iconSize?: FontSize;
  radius?: BorderRadius;
  hideLabel?: boolean;
  disabled?: boolean;
  /**
   * Read and shown as unavailable, but focusable, where `disabled` takes it out
   * of the Tab order: a submit button does not submit and a link keeps its href
   * but is not followed (not on a middle-click either; the context menu still
   * opens it), yet a click, Enter or Space still emits `click`, so a
   * press can say why nothing happens. For a button the user should find and
   * learn why it is unavailable, such as a form's submit button; the reason
   * goes in its description (`aria-describedby`) or text next to it
   */
  ariaDisabled?: boolean;
  ariaDescribedby?: string;
  /**
   * Why the button is unavailable, in a tooltip that shows on hover, on focus
   * and on a press, and is the button's description for a screen reader. Only
   * with `disabled` or `aria-disabled`. The button stays focusable with either,
   * since a natively disabled button takes no focus and no hover; with
   * `disabled` a press emits no `click`
   */
  disabledTooltipText?: string;
  /**
   * A short text in the same tooltip while the button is available, shown on
   * hover and on focus, and the button's description: the shortcut of a
   * toolbar button, never what the button needs to be understood, but for an
   * icon-only button's name with `tooltip-is-name`
   */
  tooltipText?: string;
  /**
   * The `tooltip-text` starts with the button's name, for an icon-only button:
   * it is shown, not read as the description. Give the shortcut in
   * `aria-keyshortcuts`
   */
  tooltipIsName?: boolean;
  loading?: boolean;
  download?: boolean;
  external?: boolean;
  /**
   * A link is the current one only on its own page. With `:exact="false"` it
   * is also current on every page whose path starts with its own (`/account`
   * on `/account/password`), for a navigation link to a section: styled as
   * current, with `aria-current="true"` where its own page has
   * `aria-current="page"`
   */
  exact?: boolean;
  hideExternalIcon?: boolean;
  /**
   * For a link (`to` or `href`) that is a whole card or table cell: the link
   * gives up its own `position: relative`, and its `::after` covers its
   * nearest positioned ancestor, so a click anywhere on it follows the link.
   * A Card or a `th`/`td` with one inside positions itself and draws the ring
   * and hover; any other control in it stays clickable. In a Card (not in a
   * cell) a `link` link reads as the card's title: the text's colour and no
   * underline, also on hover, where the card's background is the feedback
   * (forced colors keep the underline), and an icon outside a control lets the click through to
   * it. Put the link in the heading, so the heading's text is its name:
   *
   * ```vue
   * <Card>
   *   <h3><Button to="/audits/12" label="Audit 12" variant="link" stretched /></h3>
   *   <p>…</p>
   * </Card>
   * ```
   *
   * Text the link covers cannot be selected with the pointer. In development it
   * warns when the ancestor it covers is not a Card or a table cell
   */
  stretched?: boolean;
  type?: 'button' | 'submit' | 'reset';
}>();

const computedStyle = computed(() => ({
  '--button-radius': radius && `var(--radius-${radius})`,
  '--button-font-size': fontSize && `var(--font-size-${fontSize})`,
  '--button-font-weight': fontWeight && `var(--font-weight-${fontWeight})`,
  '--button-icon-size': iconSize && `var(--font-size-${iconSize})`,
}));

const { t } = useI18n();

const { origin } = useRequestURL();
const windowTarget = computed(() => {
  if (target || download) return target;
  const address = to || href;
  return typeof address === 'string' && isExternalUrl(address, origin)
    ? '_blank'
    : undefined;
});

const opensNewWindow = computed(
  () => !download && windowTarget.value === '_blank',
);

const computedAriaLabel = computed(() =>
  ariaLabel && opensNewWindow.value
    ? `${ariaLabel} (${t('aria.open-new-window')})`
    : ariaLabel,
);

const linkTarget = to || href;
const isSamePageAnchor =
  typeof linkTarget === 'string' && linkTarget.startsWith('#');
const isPageLink = !!linkTarget && !isSamePageAnchor;
const linkState = isPageLink
  ? NuxtLink.useLink({
      to: toRef(() => to || href || ''),
      external: toRef(() => external),
    })
  : undefined;

const isDisabledActive = computed(
  () => disabled && !!linkState?.isActive.value,
);
const isDisabledCurrent = computed(
  () => disabled && !!linkState?.isExactActive.value,
);

const route = useRoute();

// By path, since Vue Router's `isActive` only knows a page under a parent route
const isCurrentSection = computed(() => {
  if (exact || !linkState || linkState.isExactActive.value) return false;
  const section = linkState.route.value.path.replace(/\/$/, '');
  return route.path.startsWith(`${section}/`);
});

/** Styled as current: its own page, or with `exact` off a page under it */
const isCurrent = computed(
  () =>
    !!linkState?.isExactActive.value ||
    (!exact && (!!linkState?.isActive.value || isCurrentSection.value)),
);

const ariaCurrent = computed(() => {
  if (isDisabledCurrent.value) return { 'aria-current': 'page' as const };
  if (isCurrentSection.value) return { 'aria-current': 'true' as const };
  return {};
});

const showExternalIcon = computed(() => {
  return !hideExternalIcon && windowTarget.value === '_blank';
});

const isStretched = computed(() => stretched && !!(to || href));

if (import.meta.dev || import.meta.test) {
  onMounted(() => {
    if (!isStretched.value) return;
    const covered = coveredElement(buttonElement());
    if (!covered?.matches('.card, th, td')) {
      console.warn(
        `[Button] a stretched link covers ${covered ? `<${covered.localName}>` : 'the page'}, not a Card or a table cell: put it in one, or leave out stretched`,
      );
    }
  });
}

function coveredElement(link: HTMLElement | undefined) {
  for (let el = link?.parentElement; el; el = el.parentElement) {
    if (el.matches('.card, th, td')) return el;
    if (el === document.body) return undefined;
    const { position } = getComputedStyle(el);
    if (position && position !== 'static') return el;
  }
  return undefined;
}

const tooltipId = useId();
const tooltipRef = useTemplateRef<HTMLElement>('tooltip');

const hasTooltip = computed(
  () => !!disabledTooltipText && !loading && (disabled || ariaDisabled),
);
const isUnavailable = computed(
  () => !loading && (hasTooltip.value || (ariaDisabled && !disabled)),
);
const tooltip = computed(() =>
  hasTooltip.value ? disabledTooltipText : tooltipText || undefined,
);
const describedBy = computed(
  () =>
    [
      ariaDescribedby,
      tooltip.value && !(tooltipIsName && !hasTooltip.value) && tooltipId,
    ]
      .filter(Boolean)
      .join(' ') || undefined,
);

function isTooltipOpen() {
  return !!tooltipRef.value?.matches(':popover-open');
}

function showTooltip() {
  if (!tooltipRef.value || isTooltipOpen()) return;
  tooltipRef.value.showPopover?.();
  document.addEventListener('pointerdown', onOutsidePress);
  // On the document: a tooltip opened by hover closes on Escape too (WCAG 1.4.13)
  document.addEventListener('keydown', onKeydown, true);
}

function hideTooltip() {
  document.removeEventListener('pointerdown', onOutsidePress);
  document.removeEventListener('keydown', onKeydown, true);
  if (isTooltipOpen()) tooltipRef.value?.hidePopover();
}

// A touch screen has no hover to end, and Safari does not focus a pressed button
function onOutsidePress(event: Event) {
  if (!buttonElement()?.contains(event.target as Node)) hideTooltip();
}

// The tooltip stays for a keyboard user while the focus is on the button
function onMouseLeave() {
  if (!buttonElement()?.matches(':focus-visible')) hideTooltip();
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !isTooltipOpen()) return;
  hideTooltip();
  // Closes the tooltip only, not the dialog around the button
  event.preventDefault();
  event.stopPropagation();
}

watch(tooltip, (text) => {
  if (!text) hideTooltip();
});
onBeforeUnmount(hideTooltip);

function handleClick(event: Event) {
  if (loading) {
    event.preventDefault();
    return;
  }
  // No submit or navigation, but the press is still the parent's to answer
  if (ariaDisabled || hasTooltip.value) event.preventDefault();

  if (hasTooltip.value) showTooltip();
  if (disabled) return;

  emit('click');
}

// A middle-click would open an unavailable link in a new tab
function handleAuxClick(event: MouseEvent) {
  if (ariaDisabled || loading) event.preventDefault();
}
const buttonRef = useTemplateRef<HTMLButtonElement | ComponentPublicInstance>(
  'button',
);

function buttonElement() {
  const target = buttonRef.value;
  const element = target instanceof HTMLElement ? target : target?.$el;
  return element as HTMLElement | undefined;
}

function focusElement() {
  buttonElement()?.focus();
}

defineExpose({ focusElement });

const emit = defineEmits<{
  click: [];
}>();
</script>

<template>
  <NuxtLink
    v-if="to || href"
    ref="button"
    :to="disabled ? undefined : to || href"
    :prefetch="disabled ? false : undefined"
    :role="disabled ? 'link' : undefined"
    :aria-disabled="disabled || loading || ariaDisabled || undefined"
    :aria-describedby="describedBy"
    :tabindex="disabled && hasTooltip ? 0 : undefined"
    v-bind="ariaCurrent"
    :aria-busy="loading || undefined"
    :target="windowTarget"
    :external="external"
    :download="download ? '' : undefined"
    :aria-label="computedAriaLabel"
    :class="[
      'button',
      `button-size--${size}`,
      `button-variant--${variant}`,
      `icon-position--${iconPos}`,
      hideLabel && 'button--icon-only',
      loading && 'button--loading',
      (loading || disabled || ariaDisabled) && 'disabled',
      isUnavailable && 'button--unavailable',
      tooltip && 'button--has-tooltip',
      isDisabledActive && 'router-link-active',
      (isDisabledCurrent || isCurrentSection) && 'router-link-exact-active',
      isCurrent && 'button--current',
      isStretched && 'button--stretched',
    ]"
    :style="computedStyle"
    @click.capture="handleClick"
    @auxclick.capture="handleAuxClick"
    @mouseenter="showTooltip"
    @mouseleave="onMouseLeave"
    @focus="showTooltip"
    @blur="hideTooltip"
  >
    <template v-if="loading">
      <Icon name="svg-spinners:90-ring-with-bg" />
      <span class="visuallyhidden">
        {{ $t('general.loading') }}
      </span>
    </template>

    <template v-else>
      <slot v-if="!showExternalIcon" name="icon" />
      <Icon v-if="icon" :name="icon" />
    </template>

    <span v-if="label" :class="['button-text', hideLabel && 'visuallyhidden']">
      {{ label }}
    </span>

    <template v-if="showExternalIcon">
      <Icon name="material-symbols:open-in-new-rounded" class="external-link" />
    </template>

    <template v-if="label && $slots.default">{{ ' ' }}</template>
    <slot name="default" />

    <span v-if="opensNewWindow" class="visuallyhidden">
      ({{ $t('aria.open-new-window') }})
    </span>

    <!-- Inside the button, so a pointer on the tooltip is still on the button;
         aria-hidden keeps it out of the name, the description reads it, unless it is the name -->
    <span
      v-if="tooltip"
      :id="tooltipId"
      ref="tooltip"
      popover="manual"
      aria-hidden="true"
      class="button-tooltip"
    >
      {{ tooltip }}
    </span>
  </NuxtLink>

  <button
    v-else
    ref="button"
    :type="type"
    :disabled="disabled && !hasTooltip"
    :aria-disabled="loading || ariaDisabled || hasTooltip || undefined"
    :aria-describedby="describedBy"
    :aria-busy="loading || undefined"
    :aria-label="ariaLabel"
    :class="[
      'button',
      `button-size--${size}`,
      `button-variant--${variant}`,
      `icon-position--${iconPos}`,
      hideLabel && 'button--icon-only',
      loading && 'button--loading',
      (loading || ariaDisabled || hasTooltip) && 'disabled',
      isUnavailable && 'button--unavailable',
      tooltip && 'button--has-tooltip',
    ]"
    :style="computedStyle"
    :title="disabled ? undefined : title"
    @click="handleClick"
    @mouseenter="showTooltip"
    @mouseleave="onMouseLeave"
    @focus="showTooltip"
    @blur="hideTooltip"
  >
    <template v-if="loading">
      <Icon name="svg-spinners:90-ring-with-bg" />
      <span class="visuallyhidden">
        {{ $t('general.loading') }}
      </span>
    </template>

    <template v-else>
      <slot name="icon" />
      <Icon v-if="icon" :name="icon" />
    </template>

    <span v-if="label" :class="['button-text', hideLabel && 'visuallyhidden']">
      {{ label }}
    </span>

    <template v-if="label && $slots.default">{{ ' ' }}</template>
    <slot name="default" />

    <!-- Inside the button, so a pointer on the tooltip is still on the button;
         aria-hidden keeps it out of the name, the description reads it, unless it is the name -->
    <span
      v-if="tooltip"
      :id="tooltipId"
      ref="tooltip"
      popover="manual"
      aria-hidden="true"
      class="button-tooltip"
    >
      {{ tooltip }}
    </span>
  </button>
</template>

<style>
.button {
  border-radius: var(--button-radius, var(--radius-md));
  -webkit-tap-highlight-color: transparent;
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--flow-md);
  font-weight: var(--button-font-weight, var(--font-weight-medium));
  font-size: var(--button-font-size, var(--font-size-sm));
  color: var(--button-text-color);
  background-color: var(--button-bg-color, transparent);
  border: 1px solid var(--button-border-color, transparent);
  transition-property: color, border-color, background-color, opacity;
  transition-duration: var(--duration-sm);
  text-decoration: none;
  outline: 2px solid transparent;
  outline-offset: 2px;

  &:focus-visible {
    outline-color: var(--focus-color);
    text-decoration: none;
  }

  &[disabled],
  &.disabled {
    pointer-events: none;
    cursor: default;
    opacity: 35%;
  }

  .iconify {
    font-size: var(--button-icon-size, larger);
    flex-shrink: 0;
    transition-duration: var(--duration-xs);
  }
}

.icon-position--start {
  flex-direction: row;
}

.icon-position--end {
  flex-direction: row-reverse;
}

.button-size--xs {
  font-size: var(--button-font-size, var(--font-size-xs));
  min-height: 1.5rem;
  padding-inline: var(--space-xs);

  .iconify {
    font-size: var(--button-icon-size, var(--font-size-sm));
  }
}

.button-size--xxs {
  font-size: var(--button-font-size, var(--font-size-xs));
  min-height: 1.25rem;
  padding-inline: var(--space-xxs);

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

  .iconify {
    font-size: var(--button-icon-size, larger);
  }
}

.button-size--sm {
  font-size: var(--button-font-size, var(--font-size-sm));
  min-height: 2rem;
  padding-inline: 0.65rem;

  .iconify {
    font-size: var(--button-icon-size, larger);
  }
}

.button-size--md {
  font-size: var(--button-font-size, var(--font-size-md));
  min-height: 2.5rem;
  padding-inline: var(--space-md);

  .iconify {
    font-size: var(--button-icon-size, larger);
  }
}

.button-size--lg {
  font-size: var(--button-font-size, var(--font-size-md));
  min-height: 2.75rem;
  padding-inline: var(--space-md);

  .iconify {
    font-size: var(--button-icon-size, larger);
  }
}

.button-size--xl {
  font-size: var(--button-font-size, var(--font-size-lg));
  min-height: 3rem;
  padding-inline: var(--space-lg);

  .iconify {
    font-size: var(--button-icon-size, larger);
  }
}

.button-size--xxl {
  font-size: var(--button-font-size, var(--font-size-md));
  min-height: 3.5rem;
  padding-inline: var(--space-xl);

  .iconify {
    font-size: var(--button-icon-size, larger);
  }
}

.button-variant--primary {
  --focus-color: var(--color-accent-text);
  --button-text-color: var(--color-on-accent);
  --button-bg-color: var(--color-accent);

  &:not(:disabled, .disabled):hover {
    background-color: var(--color-accent-hover);
  }
}

.button-variant--danger {
  --button-text-color: var(--color-red-text);
  --button-bg-color: var(--color-red-bg);

  &:not(:disabled, .disabled):hover {
    border-color: var(--color-red-graphic);
  }
}

.button-variant--green {
  --button-text-color: var(--color-white);
  --button-bg-color: var(--color-green);

  &:not(:disabled, .disabled):hover {
    background-color: color-mix(
      in srgb,
      var(--color-green) 85%,
      var(--color-black)
    );
  }
}

.button-variant--black {
  --button-text-color: var(--color-white);
  --button-bg-color: var(--color-text);

  &:not(:disabled, .disabled):hover {
    background-color: color-mix(
      in srgb,
      var(--color-text) 90%,
      var(--color-bg)
    );
  }
}

.button-variant--3d {
  --button-shadow-offset: 4px 4px 0 0 var(--color-accent-graphic);
  --button-shadow-offset-hover: 6px 6px 0 0 var(--color-accent-graphic);

  --button-text-color: var(--color-white);
  --button-bg-color: var(--color-text);
  transition-property: background-color, box-shadow;
  box-shadow: var(--button-shadow-offset);

  .icon svg {
    width: 1.25em;
    height: 1.25em;
  }

  &:not(:focus-visible, :disabled, .disabled):hover {
    box-shadow: var(--button-shadow-offset-hover);
    background-color: var(--color-black);
  }
  &:focus-visible {
    box-shadow: -4px -4px 0px 0 transparent;
    background-color: color-mix(
      in srgb,
      var(--color-black) 90%,
      var(--color-white)
    );
  }
}

.button-variant--white {
  --button-text-color: var(--color-text);
  --button-bg-color: var(--color-white);

  .icon svg {
    width: 1.25em;
    height: 1.25em;
  }

  &:not(:disabled, .disabled):hover {
    color: var(--color-white);
    background-color: var(--color-text);
  }
}

.button-variant--secondary {
  --button-text-color: var(--color-text);
  --button-bg-color: var(--color-grey-light);

  &:not(:disabled, .disabled):hover {
    background-color: color-mix(
      in srgb,
      var(--color-grey-light) 95%,
      var(--color-black)
    );
  }
}

.button-variant--ghost {
  --button-text-color: var(--color-text);
  --button-bg-color: transparent;

  &:not(:disabled, .disabled, .button--current):hover {
    background-color: var(--color-ghost-hover-bg, var(--color-grey-light));
  }

  &.button--current {
    text-decoration: underline;
    color: var(--color-accent-text);
  }
}

.button-variant--ghost-green {
  padding-inline: 0;
  --button-text-color: var(--color-green-text);
  --button-bg-color: transparent;
  text-underline-offset: 0.25em;

  &:not(:disabled, .disabled):hover {
    text-decoration: underline;
  }

  &.button--current {
    text-decoration: underline;
  }
}

.button-variant--ghost-red {
  --button-text-color: var(--color-red-text);
  --button-bg-color: transparent;

  &:not(:disabled, .disabled):hover {
    background-color: var(--color-red-bg);
  }

  &.button--current {
    text-decoration: underline;
  }
}

.button-variant--tab {
  --button-text-color: var(--color-text);
  --button-bg-color: transparent;
  border-radius: var(--radius-md) var(--radius-md) 0 0;
  padding-block: var(--space-xs) 0.65rem;

  &:not(:disabled, .disabled, .button--current):hover {
    background-color: var(--color-grey-bg);
  }

  &.router-link-exact-active {
    background-color: var(--color-card-bg);
    border-color: var(--color-accent-bg);
    border-block-end-color: transparent;
    color: var(--color-accent-text);
    font-weight: var(--font-weight-semibold);
  }
}

.button-variant--outline {
  --button-text-color: var(--color-text);
  --button-bg-color: var(--color-input-bg);
  --button-border-color: var(--color-grey-light);

  &:not(:disabled, .disabled):hover {
    background-color: var(--color-grey-bg);
  }

  &.button--current {
    text-decoration: underline;
    color: var(--color-accent-text);
  }
}

.button-variant--outline-green {
  --button-text-color: var(--color-green-text);
  --button-bg-color: transparent;
  --button-border-color: var(--color-green-graphic);

  &:not(:disabled, .disabled):hover {
    background-color: var(--color-green-bg);
  }
}

.button-variant--outline-red {
  --button-text-color: var(--color-red-text);
  --button-bg-color: transparent;
  --button-border-color: var(--color-red-graphic);

  &:not(:disabled, .disabled):hover {
    background-color: var(--color-red-bg);
  }
}

.button-variant--link {
  border-radius: 0;
  overflow-wrap: anywhere;
  min-height: 0;
  height: auto;
  font-size: var(--button-font-size, inherit);
  display: inline-flex;
  justify-content: start;
  align-items: center;
  text-decoration: underline;
  text-underline-offset: 0.25em;
  --button-bg-color: transparent;
  padding-inline: 0;

  &:has(.external-link) {
    display: inline;

    .iconify {
      font-size: var(--button-icon-size, inherit);
      width: 1em;
      height: 1em;
      margin-bottom: -0.125em;
      margin-inline-start: 0.25em;
    }
  }

  &:hover {
    color: var(--color-accent-text);
  }

  &.button--current {
    color: var(--color-accent-text);
  }
}

.button-variant--menu {
  width: 100%;
  font-weight: var(--button-font-weight, var(--font-weight-medium));
  --button-text-color: var(--color-text);
  justify-content: space-between;
  --button-bg-color: transparent;
  white-space: nowrap;
  gap: var(--space-xl);

  &:has(> .iconify) {
    flex-direction: row-reverse;
  }

  .iconify {
    font-size: var(--button-icon-size, inherit);
    color: var(--color-grey-graphic);
  }

  &:disabled {
    opacity: 1;
    color: var(--color-grey-bg);

    .iconify {
      opacity: 0.35;
    }
  }

  &:not(:disabled, .disabled, .button--current):hover {
    background-color: var(--color-grey-bg);

    .iconify {
      color: var(--color-grey-text);
    }
  }

  &.button--current {
    font-weight: var(--font-weight-semibold);
    background-color: var(--color-accent-bg);
    color: var(--color-accent-text);

    .iconify {
      color: var(--color-accent-graphic);
    }
  }
}

.button-variant--sidebar {
  display: flex;
  gap: var(--space-xs);
  padding-inline: 0;
  font-weight: var(--button-font-weight, var(--font-weight-medium));
  justify-content: start;
  --button-bg-color: transparent;
  transition-duration: 0s;

  .iconify {
    transition-duration: 0s;
    color: inherit;
  }

  &:not(:disabled, .disabled):hover {
    color: var(--color-accent-text-hover);
  }

  &.router-link-exact-active {
    color: var(--color-accent-text);
  }

  .button-text {
    --button-underline-thickness: 1.5px;
    text-underline-offset: 0.25em;
  }

  @media not (pointer: fine) {
    &.router-link-exact-active .button-text {
      text-decoration: underline;
      text-decoration-thickness: var(--button-underline-thickness);
    }
  }

  /* Forced colors drop the gradient: the underline marks hover and the current page */
  @media (forced-colors: active) {
    &:not(:disabled, .disabled):hover .button-text,
    &.router-link-exact-active .button-text {
      text-decoration: underline;
    }

    &.router-link-exact-active .button-text {
      text-decoration-thickness: 3px;
    }
  }

  @media (pointer: fine) {
    .button-text {
      background-image: linear-gradient(currentColor);
      background-repeat: no-repeat;
      background-size: 0% var(--button-underline-thickness);
      background-position: right bottom;
    }

    &:not(:disabled, .disabled):hover .button-text {
      background-position: left bottom;
      background-size: 100% var(--button-underline-thickness);
    }

    &.router-link-exact-active .button-text {
      background-size: 100% var(--button-underline-thickness);
    }

    @media (prefers-reduced-motion: no-preference) {
      .button-text {
        transition: background-size var(--duration-sm) ease-in-out;
      }
    }
  }
}

.button-variant--topbar {
  --button-color: var(--color-text);
  --button-hover-color: var(--color-text);
  --button-active-color: var(--color-text);
  --button-underline-color: var(--color-text);
  --button-underline-thickness: 1.5px;

  display: flex;
  max-width: max-content;
  padding-inline: 0;
  font-weight: var(--button-font-weight, var(--font-weight-medium));
  --button-text-color: var(--button-color);
  justify-content: start;
  --button-bg-color: transparent;
  transition-duration: 0s;

  .iconify {
    color: var(--color-text);
  }

  &:hover {
    color: var(--button-hover-color);

    .iconify {
      color: var(--button-hover-color);
    }
  }

  &.router-link-exact-active {
    --button-underline-color: var(--button-active-color);
    color: var(--button-active-color);

    .iconify {
      color: var(--button-active-color);
    }
  }

  @media (pointer: coarse) {
    text-underline-offset: 0.25em;

    &.router-link-exact-active {
      text-decoration: underline;
      text-decoration-thickness: var(--button-underline-thickness);
    }
  }

  @media (pointer: fine) {
    border-radius: 0;
    background-image: linear-gradient(var(--button-underline-color));
    background-repeat: no-repeat;
    background-size: 0% var(--button-underline-thickness);
    background-position: calc(100% - 0.25rem) bottom;

    &:hover {
      background-position: 0.25rem bottom;
      background-size: calc(100% - 0.5rem) var(--button-underline-thickness);
    }

    &.router-link-exact-active {
      background-size: calc(100% - 0.5rem) var(--button-underline-thickness);
    }

    &:focus-visible {
      border-radius: var(--radius-xs);
    }

    @media (prefers-reduced-motion: no-preference) {
      transition-timing-function: ease-in-out;
      transition:
        color var(--duration-sm),
        background-size var(--duration-sm),
        border-color var(--duration-sm) var(--duration-sm);

      &:hover {
        transition:
          color var(--duration-sm),
          background-size var(--duration-sm),
          border-color var(--duration-sm);
      }
    }
  }
}

/* Dims its resting colours, also on an active link, not the button itself,
   so its focus ring keeps its contrast */
.button.button--unavailable,
.button.button--loading {
  opacity: 1;
  color: color-mix(
    in srgb,
    var(--button-text-color, currentColor) 60%,
    transparent
  );
  background-color: color-mix(
    in srgb,
    var(--button-bg-color, transparent) 35%,
    transparent
  );
  border-color: color-mix(
    in srgb,
    var(--button-border-color, transparent) 35%,
    transparent
  );
  box-shadow: none;

  .iconify {
    color: inherit;
  }

  @media (forced-colors: active) {
    color: GrayText;
    border-color: GrayText;
  }
}

/* Takes a press, which may say why nothing happens */
.button.button--unavailable {
  pointer-events: auto;
}

.button--icon-only {
  aspect-ratio: 1;
  padding: 0;
}

/* The ring is the ::after's, which a Card or a cell shapes, and only while
   focused: a transparent outline at rest would show in forced colors */
.button.button--stretched {
  position: static;
  outline-style: none;

  &::after {
    content: '';
    position: absolute;
    inset: var(--button-stretched-inset, 0);
    margin: 0;
    min-width: 0;
    min-height: 0;
    max-width: none;
    max-height: none;
    border-radius: var(--button-stretched-radius, 0);
    outline-offset: var(--button-stretched-ring-offset, 2px);
  }

  &:focus-visible::after {
    outline: 2px solid var(--focus-color);
  }
}

.button--has-tooltip {
  anchor-name: --button-tooltip;
  anchor-scope: --button-tooltip;
}

.button-tooltip {
  --button-tooltip-gap: var(--space-xs);

  position-anchor: --button-tooltip;
  position-area: block-start;
  position-try-fallbacks: flip-block;
  inset: auto;
  margin-block: var(--button-tooltip-gap);
  margin-inline: var(--space-xs);
  max-inline-size: min(20rem, calc(100vw - 1rem));
  padding-block: var(--space-xs);
  padding-inline: var(--space-sm);
  overflow: visible;
  border: 1px solid var(--popover-border-color);
  border-radius: var(--radius-md);
  color: var(--color-text);
  background-color: var(--color-card-bg);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-regular);
  text-align: start;
  white-space: normal;
  cursor: default;

  /* Bridges the gap, so the pointer can move from the button onto the tooltip
     (WCAG 1.4.13) */
  &::before {
    content: '';
    position: absolute;
    inset-inline: 0;
    inset-block: calc(-1 * var(--button-tooltip-gap) - 1px);
    z-index: -1;
  }
}
</style>
