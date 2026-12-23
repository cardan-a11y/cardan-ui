<script setup lang="ts">
/**
 * A button and the modal menu it opens. The menu closes when its button stops
 * being displayed, whatever hid it: with `shell` AppShell does, from its
 * `sidebar-beside`; else the project's own CSS on a class around it.
 * Where its button cannot take focus back (hidden, or the menu unmounted while
 * open), focus goes to the AppShell around it, so Tab goes on at the skip link.
 * On the dialog's class: `--mobile-menu-padding-inline` (the content's padding
 * at the screen's edge, with the safe area, and a `.mobile-nav` in the slot),
 * `--mobile-menu-padding-inline-inner` (at the dialog's other edge, 0.25rem at
 * most by default), `--mobile-menu-nav-padding-inline` (that `.mobile-nav`
 * alone), `--mobile-menu-padding-block` (one or two values, 4rem by default)
 * and `--mobile-menu-gap` (between the content's children).
 */
import { useResizeObserver } from '@vueuse/core';

defineOptions({ inheritAttrs: false });

const { isLargeScreen } = useScreenSize();

const {
  width = 360,
  position = 'inline-start',
  buttonVariant = 'ghost',
  buttonSize = 'md',
  buttonIconSize = 'lg',
  menuButtonSize = 'xl',
  icon = 'material-symbols:dehaze-rounded',
  hideButtonLabel = true,
  clickOutside = true,
  id = useId(),
  buttonFontSize = undefined,
  buttonIconPos = undefined,
  buttonLabel = undefined,
  label = undefined,
  navLabel = undefined,
  list = undefined,
  closeIcon = 'material-symbols:close-rounded',
  closeButtonVariant = 'ghost',
  closeButtonRadius = 'full',
  closeButtonSize = 'md',
  closeButtonIconSize = undefined,
  hideCloseButton = false,
  closeOnDesktop = false,
  closeOnNavigate = true,
  shell = false,
} = defineProps<{
  width?: number;
  position?: MobileMenuPosition;
  buttonVariant?: ButtonVariant;
  buttonSize?: ButtonSize;
  buttonFontSize?: FontSize;
  buttonIconSize?: FontSize;
  buttonIconPos?: 'start' | 'end';
  menuButtonSize?: ButtonSize;
  icon?: string;
  hideButtonLabel?: boolean;
  buttonLabel?: string;
  clickOutside?: boolean;
  label?: string;
  navLabel?: string;
  list?: MenuItem[];
  id?: string;
  closeIcon?: string;
  closeButtonVariant?: ButtonVariant;
  closeButtonRadius?: BorderRadius;
  closeButtonSize?: ButtonSize;
  closeButtonIconSize?: FontSize;
  hideCloseButton?: boolean;
  /** Also close when the window reaches 1024px, for a menu whose button stays displayed there; not with `shell` */
  closeOnDesktop?: boolean;
  /** Close when the route's path changes, such as after a link in the menu */
  closeOnNavigate?: boolean;
  /**
   * The menu of an AppShell with a `layout`: its button (or `trigger` slot)
   * is hidden where the shell shows the sidebar (`--app-menu-display`).
   */
  shell?: boolean;
}>();

const dialogTriggerRef = useTemplateRef<ButtonComponent>('dialogTrigger');
const dialogElementRef = useTemplateRef<HTMLDialogElement>('dialogElement');
const wrapperRef = useTemplateRef<HTMLDivElement>('wrapper');
const isVisible = ref(false);

const backdrop = useBackdropClick(() => {
  if (clickOutside) closeDialog();
});

const focusClicked = useClickedFocus();

let closing: Promise<void> | undefined;
let openAfterClose = false;

/** Closes after the exit animation; resolves once the menu has closed */
function closeDialog(): Promise<void> {
  openAfterClose = false;
  if (closing) return closing;

  const dialog = dialogElementRef.value;
  if (!dialog?.open) return Promise.resolve();

  dialog.setAttribute('closing', '');

  // Not `animationend`, as in Dialog: it never fires for a cancelled animation
  closing = Promise.allSettled(
    dialog.getAnimations().map((a) => a.finished),
  ).then(async () => {
    dialog.removeAttribute('closing');
    isVisible.value = false;
    await nextTick();
    dialog.close();
    closing = undefined;
    if (openAfterClose) openDialog();
  });

  return closing;
}

/** Opens the menu; during its exit animation, once that has played */
function openDialog() {
  if (closing) {
    openAfterClose = true;
    return;
  }
  openAfterClose = false;
  if (isVisible.value) return;

  focusClicked();
  dialogElementRef.value?.showModal();
  isVisible.value = true;
}

const focusIsLost = () =>
  !document.activeElement || document.activeElement === document.body;

function focusShell(shell: HTMLElement | null | undefined) {
  if (focusIsLost() && shell?.isConnected) shell.focus({ preventScroll: true });
}

const shellAround = (element: Element | null | undefined) =>
  element?.closest<HTMLElement>('.app-shell') ??
  element?.closest<HTMLElement>('[tabindex="-1"]');

async function focusDialogTrigger() {
  await nextTick();
  if (!focusIsLost()) return;

  dialogTriggerRef.value?.focusElement();
  focusShell(shellAround(wrapperRef.value));
}

function handleCancel(event: Event) {
  if (event.target !== event.currentTarget) return;

  openAfterClose = false;
  isVisible.value = false;
}

function handleClose() {
  const reopened = dialogElementRef.value?.open;
  if (reopened) return;

  isVisible.value = false;
  focusDialogTrigger();
}

defineExpose({
  openDialog,
  closeDialog,
  isVisible,
});

const route = useRoute();
watch(
  () => route.path,
  () => {
    if (closeOnNavigate) closeDialog();
  },
);

watch(
  () => isLargeScreen.value,
  (large) => {
    if (closeOnDesktop && !shell && large && isVisible.value) closeDialog();
  },
);

let shellOnUnmount: HTMLElement | null | undefined;
onBeforeUnmount(() => {
  shellOnUnmount = isVisible.value ? shellAround(wrapperRef.value) : undefined;
});
onUnmounted(() => focusShell(shellOnUnmount));

useResizeObserver(wrapperRef, () => {
  const isDisplayed = !!wrapperRef.value?.getClientRects().length;
  if (!isDisplayed && isVisible.value) closeDialog();
});

const emit = defineEmits<{
  click: [item: MenuItem];
}>();
</script>

<template>
  <div
    ref="wrapper"
    :class="['mobile-menu-wrapper', shell && 'mobile-menu-wrapper--shell']"
  >
    <slot
      v-if="$slots.trigger"
      name="trigger"
      v-bind="{ openDialog, closeDialog, isVisible, id }"
    />

    <Button
      v-else
      ref="dialogTrigger"
      :icon="icon"
      class="mobile-nav-toggle"
      :size="buttonSize"
      :font-size="buttonFontSize"
      :icon-size="buttonIconSize"
      :icon-pos="buttonIconPos"
      :variant="buttonVariant"
      :label="buttonLabel || $t('general.menu')"
      :hide-label="hideButtonLabel"
      :aria-controls="id"
      :aria-expanded="isVisible"
      @click="openDialog"
    />

    <Teleport to="#teleports">
      <dialog
        :id="id"
        ref="dialogElement"
        :class="['mobile-dialog', `mobile-dialog-position--${position}`]"
        v-bind="$attrs"
        :aria-label="label || $t('aria.mobile-menu')"
        :style="`--mobile-menu-width: ${width}px`"
        @pointerdown="backdrop.onPointerdown"
        @click="backdrop.onClick"
        @cancel="handleCancel"
        @close="handleClose"
      >
        <FocusLoop :is-visible="isVisible">
          <div class="dialog-content">
            <Button
              v-if="!hideCloseButton"
              :icon="closeIcon"
              :variant="closeButtonVariant"
              :radius="closeButtonRadius"
              :label="$t('aria.close-menu')"
              :size="closeButtonSize"
              :icon-size="closeButtonIconSize"
              hide-label
              class="close-button"
              @click="closeDialog"
            />

            <template v-if="list?.length">
              <h2 v-if="navLabel" class="nav-label">{{ navLabel }}</h2>

              <MenuList
                :list="list"
                :button-size="menuButtonSize"
                button-variant="sidebar"
                :aria-label="navLabel || $t('aria.mobile-menu')"
                @click="emit('click', $event)"
              />
            </template>

            <slot name="default" v-bind="{ closeDialog }" />
          </div>
        </FocusLoop>
      </dialog>
    </Teleport>
  </div>
</template>

<style>
@import '../assets/css/keyframes/fade.css';

.mobile-menu-wrapper--shell {
  display: var(--app-menu-display, block);
}

body:has(.mobile-dialog[open]) {
  overflow: hidden;
}

/* The dialog scrolls: Tab brings a link into view with its focus ring, 2px outside it, and a little air.
   No specificity: a project's own scroll-padding wins in any stylesheet order */
:where(.mobile-dialog) {
  scroll-padding-block: 0.5rem;
}

:where(.mobile-dialog) {
  --mobile-menu-padding-inline: var(--app-padding-inline);
}

.mobile-dialog {
  padding: 0;
  overscroll-behavior: contain;
  min-height: 100dvh;
  width: 100%;
  max-width: var(--mobile-menu-width, 360px);
  border: none;
  background-color: var(--color-dialog-bg);

  &::backdrop {
    background-color: var(--color-backdrop);
  }

  /* Child combinators through FocusLoop, so nothing here reaches a Dialog in the slot; `:where()` keeps the specificity the projects override */
  > :where(.vue-focus-loop) > :where(div) > .dialog-content {
    display: grid;
    min-height: 100svh;
    align-content: start;
    gap: var(--mobile-menu-gap, 0);
    padding-block: var(--mobile-menu-padding-block, var(--space-xxxxl));
    /* A Divider with bleed reaches past the side with the ring's room only: cut off, no scroll */
    overflow-x: clip;
  }

  > :where(.vue-focus-loop) > :where(div) > :where(.dialog-content) {
    > .close-button {
      background-color: transparent;
      z-index: 1;
      position: absolute;
      right: 1.25rem;
      top: 1.25rem;
    }

    > .nav-label {
      margin-inline-start: var(--space-xxl);
      margin-block-end: var(--space-md);
    }
  }

  .mobile-nav {
    padding-inline: var(
      --mobile-menu-nav-padding-inline,
      var(--mobile-menu-padding-inline)
    );
  }
}

:where(.mobile-dialog-position--inline-start) {
  --divider-bleed: calc(
    var(--mobile-menu-padding-inline) + env(safe-area-inset-left)
  );
}

:where(.mobile-dialog-position--inline-end) {
  --divider-bleed: calc(
    var(--mobile-menu-padding-inline) + env(safe-area-inset-right)
  );
}

/* Room for a focus ring 2px outside a link that runs to the side without
   padding, at the dialog's edge */
:where(.mobile-dialog-position--inline-start)
  > :where(.vue-focus-loop)
  > :where(div)
  > :where(.dialog-content) {
  padding-inline-end: var(
    --mobile-menu-padding-inline-inner,
    min(var(--mobile-menu-padding-inline), var(--space-xxs))
  );
}

:where(.mobile-dialog-position--inline-end)
  > :where(.vue-focus-loop)
  > :where(div)
  > :where(.dialog-content) {
  padding-inline-start: var(
    --mobile-menu-padding-inline-inner,
    min(var(--mobile-menu-padding-inline), var(--space-xxs))
  );
}

.mobile-dialog-position--inline-start {
  margin-inline-start: 0;
  border-inline-end: 1px solid var(--card-border-color);

  &[open] {
    animation: cardan-slide-in-left var(--duration-md) forwards;

    &::backdrop {
      animation: cardan-fade-in var(--duration-sm) forwards;
    }
  }

  &[closing] {
    display: block;
    animation: cardan-slide-out-left var(--duration-md) forwards;

    &::backdrop {
      animation: cardan-fade-out var(--duration-sm) forwards;
    }
  }

  > :where(.vue-focus-loop) > :where(div) > .dialog-content {
    padding-inline-start: calc(
      var(--mobile-menu-padding-inline) + env(safe-area-inset-left)
    );
  }
}

.mobile-dialog-position--inline-end {
  margin-inline-start: auto;
  margin-inline-end: 0;
  border-inline-start: 1px solid var(--card-border-color);

  &[open] {
    animation: cardan-slide-in-right var(--duration-md) forwards;

    &::backdrop {
      animation: cardan-fade-in var(--duration-sm) forwards;
    }
  }

  &[closing] {
    display: block;
    animation: cardan-slide-out-right var(--duration-md) forwards;

    &::backdrop {
      animation: cardan-fade-out var(--duration-sm) forwards;
    }
  }

  > :where(.vue-focus-loop) > :where(div) > .dialog-content {
    padding-inline-end: calc(
      var(--mobile-menu-padding-inline) + env(safe-area-inset-right)
    );
  }
}

@keyframes cardan-slide-in-left {
  from {
    transform: translateX(-100%);
  }
  to {
    transform: translateX(0);
  }
}

@keyframes cardan-slide-out-left {
  from {
    transform: translateX(0);
  }
  to {
    transform: translateX(-100%);
  }
}

@keyframes cardan-slide-in-right {
  from {
    transform: translateX(100%);
  }
  to {
    transform: translateX(0%);
  }
}

@keyframes cardan-slide-out-right {
  from {
    transform: translateX(0%);
  }
  to {
    transform: translateX(100%);
  }
}
</style>
