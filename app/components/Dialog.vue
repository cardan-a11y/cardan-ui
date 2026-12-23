<script setup lang="ts">
const {
  id = useId(),
  disableEscape = false,
  clickOutside = true,
  position = 'center',
  closeButtonVariant = 'ghost',
  closeButtonRadius = 'full',
  closeButtonIconSize = undefined,
  label = undefined,
  ariaLabel = undefined,
  role = undefined,
  headerIcon = undefined,
  focusCancel = false,
  hideCloseButton = false,
  closeDisabled = false,
} = defineProps<{
  label?: string;
  ariaLabel?: string;
  id?: string;
  /**
   * Keeps Escape from closing it, best effort: Chrome closes it on a second
   * Escape without a click or key between, so a required step handles `close`.
   */
  disableEscape?: boolean;
  clickOutside?: boolean;
  position?: DialogPosition;
  closeButtonVariant?: ButtonVariant;
  closeButtonRadius?: BorderRadius;
  closeButtonIconSize?: FontSize;
  role?: 'dialog' | 'alertdialog';
  headerIcon?: string;
  /** Focus starts on Cancel, the least destructive action of an alertdialog */
  focusCancel?: boolean;
  /** No Close button: for a dialog whose own buttons are the only ways out, with `disable-escape` */
  hideCloseButton?: boolean;
  /** Cancel and the close button are `aria-disabled` and do nothing; `disable-escape` and `click-outside` hold the other ways out */
  closeDisabled?: boolean;
}>();

const dialogTemplateRef = useTemplateRef<HTMLDialogElement>('dialog');
const isVisible = ref(false);

const backdrop = useBackdropClick(() => {
  if (clickOutside) closeDialog();
});

const focusClicked = useClickedFocus();

let closing: Promise<void> | undefined;
let openAfterClose = false;

/** Opens the dialog; during its exit animation, once that has played */
function openDialog() {
  if (closing) {
    openAfterClose = true;
    return;
  }
  openAfterClose = false;

  const dialog = dialogTemplateRef.value;
  if (!dialog || dialog.open) return;

  focusClicked();
  dialog.showModal();
  isVisible.value = true;
}

/** Closes after the exit animation; resolves once the dialog has closed */
function closeDialog(): Promise<void> {
  openAfterClose = false;
  if (closing) return closing;

  const dialog = dialogTemplateRef.value;
  if (!dialog?.open) return Promise.resolve();

  dialog.setAttribute('closing', '');

  // Not `animationend`: it never fires for a cancelled animation, and a
  // child's bubbles up early
  closing = Promise.allSettled(
    dialog.getAnimations().map((a) => a.finished),
  ).then(() => {
    dialog.removeAttribute('closing');
    isVisible.value = false;
    dialog.close();
    closing = undefined;
    if (openAfterClose) openDialog();
  });

  return closing;
}

function closeByButton() {
  if (!closeDisabled) void closeDialog();
}

function handleClose() {
  if (!dialogTemplateRef.value?.open) {
    isVisible.value = false;
  }
}

function preventEscape(event: Event) {
  if (event.target !== event.currentTarget) return;

  if (disableEscape) {
    event.preventDefault();
    return;
  }

  openAfterClose = false;
  isVisible.value = false;
}

defineExpose({
  openDialog,
  closeDialog,
  isVisible,
});
</script>

<template>
  <dialog
    ref="dialog"
    :aria-label="ariaLabel"
    :aria-labelledby="label ? id : undefined"
    :class="['dialog', `dialog-position--${position}`]"
    :role="role"
    @cancel="preventEscape"
    @pointerdown="backdrop.onPointerdown"
    @click="backdrop.onClick"
    @close="handleClose"
  >
    <FocusLoop :is-visible="isVisible" :modal="false">
      <div class="dialog-header-wrapper">
        <div class="dialog-header">
          <h1 v-if="label" :id="id" class="dialog-title-wrapper">
            <Icon v-if="headerIcon" :name="headerIcon" />
            <span class="dialog-title">{{ label }}</span>
          </h1>

          <Button
            v-if="!hideCloseButton"
            icon="material-symbols:close-rounded"
            :variant="closeButtonVariant"
            :radius="closeButtonRadius"
            :icon-size="closeButtonIconSize"
            size="md"
            :label="$t('general.close')"
            hide-label
            class="close-button"
            :aria-disabled="closeDisabled"
            @click="closeByButton"
          />
        </div>

        <slot name="header" v-bind="{ closeDialog }" />
      </div>

      <div v-if="$slots.default" class="dialog-content">
        <slot name="default" v-bind="{ closeDialog }" />
      </div>

      <div v-if="$slots.buttons" class="dialog-buttons">
        <Button
          :label="$t('general.cancel')"
          variant="outline"
          :autofocus="focusCancel || undefined"
          :aria-disabled="closeDisabled"
          @click="closeByButton"
        />

        <slot name="buttons" v-bind="{ closeDialog }" />
      </div>
    </FocusLoop>
  </dialog>
</template>

<style>
@import '../assets/css/keyframes/fade.css';

html:has(.dialog[open]) {
  overflow: hidden;
}

.light-mode {
  .dialog {
    --color-dialog-border: transparent;
    --color-select-bg: var(--color-bg);
  }
}

/* The dialog scrolls: Tab brings a field into view with its focus ring, 2px outside it, and a little air.
   No specificity: a project's own scroll-padding, for a sticky part inside, wins in any stylesheet order */
:where(.dialog) {
  scroll-padding-block: 0.5rem;
}

.dialog {
  --color-dialog-border: var(--card-border-color);
  --dialog-padding-inline: var(--space-xl);
  --dialog-padding-block: var(--space-xl);
  --color-input-bg: transparent;
  --markdown-editor-toolbar-position: static;

  border-radius: 0;
  padding: 0;

  color: var(--color-text);
  background-color: var(--color-dialog-bg);
  border: none;
  outline: 1px solid transparent;

  &::backdrop {
    background-color: var(--color-backdrop);
  }

  /* Child combinators through FocusLoop, so nothing here reaches the slots' content beyond the buttons slot's own Buttons, such as a nested Dialog or a heading; `:where()` keeps the specificity the projects override */
  > :where(.vue-focus-loop) > :where(div) > .dialog-header-wrapper {
    padding-block-start: var(--dialog-padding-block);
    padding-block-end: var(--space-xl);
    padding-inline: var(--dialog-padding-inline);
    padding-inline-end: calc(2.75rem + var(--dialog-padding-inline));

    > .dialog-header {
      display: flex;
      align-items: center;
    }
  }

  > :where(.vue-focus-loop)
    > :where(div)
    > :where(.dialog-header-wrapper)
    > :where(.dialog-header) {
    > h1 {
      margin-block: 0;
      font-size: var(--font-size-lg);
    }

    > .dialog-title-wrapper {
      display: flex;
      align-items: center;
      gap: var(--space-xs);

      > .iconify {
        font-size: larger;
        flex-shrink: 0;
      }
    }

    > .close-button {
      z-index: 9;
      position: absolute;
      right: 1rem;
      top: 1rem;
    }
  }

  > :where(.vue-focus-loop) > :where(div) > .dialog-content {
    padding-inline: var(--dialog-padding-inline);
  }

  > :where(.vue-focus-loop) > :where(div) > .dialog-buttons {
    padding-inline: var(--dialog-padding-inline);
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-sm);

    > .button {
      flex: 1;
      min-width: fit-content;
    }
  }
}

:where(.dialog) {
  --divider-bleed: var(--dialog-padding-inline);
}

/* Zero specificity: `--dialog-max-width` on a dialog's class always wins */
:where(.dialog-position--center) {
  --dialog-max-width: fit-content;
}

:where(.dialog-position--inline-start, .dialog-position--inline-end) {
  --dialog-max-width: 800px;
}

.dialog-position--center {
  --dialog-padding-inline: var(--space-lg);
  --dialog-padding-block: var(--space-xl) var(--space-lg);
  width: var(--dialog-max-width);
  border: 2px solid var(--color-dialog-border);
  border-radius: var(--radius-lg);
  padding-block: var(--dialog-padding-block);

  &[open] {
    animation: cardan-fade-in var(--duration-md) forwards;

    &::backdrop {
      animation: cardan-fade-in var(--duration-md) forwards;
    }
  }

  &[closing] {
    display: block;
    animation: cardan-fade-out var(--duration-md) forwards;

    &::backdrop {
      animation: cardan-fade-out var(--duration-md) forwards;
    }
  }
}

.dialog-position--inline-start,
.dialog-position--inline-end {
  border: none;
  width: 100%;
  min-height: 100dvh;
  max-width: min(100vw, var(--dialog-max-width));
  padding-block-end: var(--dialog-padding-block);

  &[open] {
    &::backdrop {
      animation: cardan-fade-in var(--duration-md) forwards;
    }
  }

  &[closing] {
    display: block;

    &::backdrop {
      animation: cardan-fade-out var(--duration-md) forwards;
    }
  }
}

.dialog-position--inline-start {
  margin: 0 auto 0 0;
  border-inline-end: 1px solid var(--color-dialog-border);

  &[open] {
    animation: cardan-slide-fade-in-left var(--duration-md);
  }

  &[closing] {
    animation: cardan-slide-fade-out-left var(--duration-md) forwards;
  }
}

.dialog-position--inline-end {
  margin: 0 0 0 auto;
  border-inline-start: 1px solid var(--color-dialog-border);

  &[open] {
    animation: cardan-slide-fade-in-right var(--duration-md);
  }

  &[closing] {
    animation: cardan-slide-fade-out-right var(--duration-md) forwards;
  }
}

.dialog-position--block-start {
  inset: 0 0 0 auto;
  margin: 0;

  max-width: 100%;
  border: none;
  border-block-end: 1px solid var(--color-dialog-border);
  width: 100%;

  &[open] {
    animation: cardan-slide-in-top var(--duration-md);

    &::backdrop {
      animation: cardan-fade-in var(--duration-md) forwards;
    }
  }

  &[closing] {
    display: block;
    animation: cardan-slide-out-top var(--duration-md) forwards;

    &::backdrop {
      animation: cardan-fade-out var(--duration-md) forwards;
    }
  }
}

.dialog-position--block-end {
  inset: auto 0 0 0;
  margin: 0;
  max-width: 100%;
  border: none;
  border-block-start: 1px solid var(--color-dialog-border);
  width: 100%;
  padding-block-end: calc(
    var(--dialog-padding-block-end, var(--space-xl)) +
      env(safe-area-inset-bottom, 0px)
  );

  &[open] {
    animation: cardan-slide-in-bottom var(--duration-sm);

    &::backdrop {
      animation: cardan-fade-in var(--duration-sm) forwards;
    }
  }

  &[closing] {
    display: block;
    animation: cardan-slide-out-bottom var(--duration-md) forwards;

    &::backdrop {
      animation: cardan-fade-out var(--duration-md) forwards;
    }
  }
}

@keyframes cardan-slide-fade-in-left {
  from {
    transform: translateX(-4rem);
    opacity: 0;
  }
  to {
    transform: translateX(0rem);
    opacity: 1;
  }
}

@keyframes cardan-slide-fade-out-left {
  from {
    transform: translateX(0rem);
    opacity: 1;
  }
  to {
    transform: translateX(-4rem);
    opacity: 0;
  }
}

@keyframes cardan-slide-fade-in-right {
  from {
    transform: translateX(4rem);
    opacity: 0;
  }
  to {
    transform: translateX(0rem);
    opacity: 1;
  }
}

@keyframes cardan-slide-fade-out-right {
  from {
    transform: translateX(0rem);
    opacity: 1;
  }
  to {
    transform: translateX(4rem);
    opacity: 0;
  }
}

@keyframes cardan-slide-in-bottom {
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(0);
  }
}

@keyframes cardan-slide-out-top {
  from {
    transform: translateY(0);
  }
  to {
    transform: translateY(-100%);
  }
}

@keyframes cardan-slide-in-top {
  from {
    transform: translateY(-100%);
  }
  to {
    transform: translateY(0);
  }
}

@keyframes cardan-slide-out-bottom {
  from {
    transform: translateY(0);
  }
  to {
    transform: translateY(100%);
  }
}
</style>
