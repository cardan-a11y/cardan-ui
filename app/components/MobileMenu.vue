<script setup lang="ts">
/**
 * A button and the modal menu it opens. On the dialog's class:
 * `--mobile-menu-padding-inline` (the content's padding at the screen's edge,
 * with the safe area, and a `.mobile-nav` in the slot) and
 * `--mobile-menu-nav-padding-inline` (that `.mobile-nav` alone).
 */
defineOptions({ inheritAttrs: false });

const { isMediumScreen, isLargeScreen, isExtraLargeScreen } = useScreenSize();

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
  closeOnDesktop = true,
  closeOnNavigate = true,
  breakpoint = false,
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
  /** Without a `breakpoint`: close when the window reaches 1024px */
  closeOnDesktop?: boolean;
  /** Close when the route's path changes, such as after a link in the menu */
  closeOnNavigate?: boolean;
  /**
   * The width from which the menu is gone: its button (or `trigger` slot) is
   * hidden and an open menu closes. `false` keeps the button at every width.
   */
  breakpoint?: MobileMenuBreakpoint | false;
}>();

const dialogTriggerRef = useTemplateRef<ButtonComponent>('dialogTrigger');
const dialogElementRef = useTemplateRef<HTMLDialogElement>('dialogElement');
const isVisible = ref(false);

const backdrop = useBackdropClick(() => {
  if (clickOutside) closeDialog();
});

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

  dialogElementRef.value?.showModal();
  isVisible.value = true;
}

async function focusDialogTrigger() {
  await nextTick();
  if (document.activeElement && document.activeElement !== document.body) {
    return;
  }

  dialogTriggerRef.value?.focusElement();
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

const breakpointScreens = {
  md: isMediumScreen,
  lg: isLargeScreen,
  xl: isExtraLargeScreen,
};

const isPastBreakpoint = computed(() =>
  breakpoint
    ? breakpointScreens[breakpoint].value
    : closeOnDesktop && isLargeScreen.value,
);

watch(isPastBreakpoint, (past) => {
  if (past && isVisible.value) closeDialog();
});

const emit = defineEmits<{
  click: [item: MenuItem];
}>();
</script>

<template>
  <div
    :class="[
      'mobile-menu-wrapper',
      breakpoint && `mobile-menu-wrapper--until-${breakpoint}`,
    ]"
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

/* The widths of useScreenSize(), in CSS: no button on the server's first paint */
@media (width >= 768px) {
  .mobile-menu-wrapper--until-md {
    display: none;
  }
}

@media (width >= 1024px) {
  .mobile-menu-wrapper--until-lg {
    display: none;
  }
}

@media (width >= 1280px) {
  .mobile-menu-wrapper--until-xl {
    display: none;
  }
}

body:has(.mobile-dialog[open]) {
  overflow: hidden;
}

/* The dialog scrolls: Tab brings a link into view with its focus ring, 2px outside it, and a little air.
   No specificity: a project's own scroll-padding wins in any stylesheet order */
:where(.mobile-dialog) {
  scroll-padding-block: 0.5rem;
}

.mobile-dialog {
  --mobile-menu-padding-inline: var(--app-padding-inline);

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
    padding-block: var(--space-xxxxl);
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
   padding, at the dialog's edge; no specificity, so a project's padding wins */
:where(.mobile-dialog-position--inline-start)
  > :where(.vue-focus-loop)
  > :where(div)
  > :where(.dialog-content) {
  padding-inline-end: min(var(--mobile-menu-padding-inline), var(--space-xxs));
}

:where(.mobile-dialog-position--inline-end)
  > :where(.vue-focus-loop)
  > :where(div)
  > :where(.dialog-content) {
  padding-inline-start: min(
    var(--mobile-menu-padding-inline),
    var(--space-xxs)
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
