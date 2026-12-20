<script setup lang="ts">
// Imported: a project's own `useSessionTimeout` (the Academy's) would shadow the auto-import
import { useSessionTimeout } from '../composables/useSessionTimeout';

/**
 * The session's warning and its end (WCAG 2.2.1), from `useSessionTimeout()`:
 * an alertdialog with the time left and one button to stay signed in, then,
 * once the session has ended, one to sign in again, back to this page. Those
 * buttons are the only ways out: no Close button, Escape is held, and a close
 * the browser forces past that (Chrome, on a second Escape) opens it again at
 * once. `AuthHosts` mounts it; mount it yourself only without that.
 */

const ANNOUNCE_TIME_LEFT_AT_SECONDS = [60, 30];

const { state, secondsLeft, extending, errorData, extend, end } =
  useSessionTimeout();

const { t, locale } = useI18n();
const route = useRoute();
const sanctumConfig = useSanctumConfig();
const { createToast } = useToast();

const descriptionId = useId();
const dialogRef = useTemplateRef<DialogComponent>('dialog');
const extendButtonRef = useTemplateRef<ButtonComponent>('extendButton');
const signInButtonRef = useTemplateRef<ButtonComponent>('signInButton');

const announcement = ref('');

const expired = computed(() => state.value === 'expired');

const timeLeft = computed(() => formatTimeLeft(secondsLeft.value));

function formatTimeLeft(total: number) {
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;

  if (!minutes) return t('session.seconds', seconds);
  if (!seconds) return t('session.minutes', minutes);

  return t('session.minutes-and-seconds', {
    minutes: t('session.minutes', minutes),
    seconds: t('session.seconds', seconds),
  });
}

watch(
  state,
  (current) => {
    const dialog = dialogRef.value;
    if (!dialog) return;

    if (current === 'active') {
      announcement.value = '';
      void dialog.closeDialog();
      return;
    }

    announcement.value =
      current === 'expired' && dialog.isVisible
        ? `${t('session.expired.title')}. ${t('session.expired.text')}`
        : '';

    dialog.openDialog();
    focusButton();
  },
  { flush: 'post' },
);

function focusButton() {
  const button = expired.value ? signInButtonRef : extendButtonRef;
  button.value?.focusElement();
}

// A function: TS keeps the narrowing of `state.value` across the await below
const stillStands = () => state.value !== 'active';

// A close while the warning or the end still stands is one the browser forced
// past disable-escape: the dialog comes back, and its autofocus takes focus
async function handleClose() {
  errorData.value = undefined;
  if (!stillStands()) return;

  await nextTick();
  if (!stillStands() || dialogRef.value?.isVisible) return;

  dialogRef.value?.openDialog();
}

watch(secondsLeft, (left, before) => {
  if (state.value !== 'warning') return;

  if (
    ANNOUNCE_TIME_LEFT_AT_SECONDS.some((mark) => before > mark && left <= mark)
  ) {
    announcement.value = t('session.warning.time-left', {
      time: formatTimeLeft(left),
    });
  }
});

const unhookEnded = useNuxtApp().hook('cardan-auth:session-ended', (ended) => {
  if (!dialogRef.value?.isVisible) return;

  end();
  ended.announced = true;
});
onBeforeUnmount(unhookEnded);

async function staySignedIn() {
  if (!(await extend())) return;
  // Extended, yet still within the warning (an API that caps the session): the
  // dialog stays, with the new time left
  if (state.value !== 'active') return;

  await dialogRef.value?.closeDialog();
  createToast({ label: t('session.extended'), color: 'green' });
}

function signInAgain() {
  const { onAuthOnly, keepRequestedRoute } = sanctumConfig.redirect;
  const path = onAuthOnly || '/login';

  return navigateTo(
    signInAgainLocation(path, {
      from: route.fullPath,
      keepRoute: keepRequestedRoute,
      locale: locale.value,
    }),
    { external: true },
  );
}
</script>

<template>
  <Dialog
    ref="dialog"
    class="session-timeout-dialog"
    role="alertdialog"
    :label="expired ? $t('session.expired.title') : $t('session.warning.title')"
    :aria-describedby="descriptionId"
    :click-outside="false"
    disable-escape
    hide-close-button
    @close="handleClose"
  >
    <div class="session-timeout-content">
      <p v-if="expired" :id="descriptionId">
        {{ $t('session.expired.text') }}
      </p>

      <i18n-t
        v-else
        :id="descriptionId"
        scope="global"
        tag="p"
        keypath="session.warning.text"
      >
        <template #time>
          <strong class="session-timeout-time">{{ timeLeft }}</strong>
        </template>
      </i18n-t>

      <p class="visuallyhidden" aria-live="polite">{{ announcement }}</p>

      <ErrorMessage :data="errorData" />

      <Button
        v-if="expired"
        ref="signInButton"
        autofocus
        variant="black"
        icon="material-symbols:login-rounded"
        :label="$t('session.expired.sign-in')"
        @click="signInAgain"
      />

      <Button
        v-else
        ref="extendButton"
        autofocus
        variant="black"
        icon="material-symbols:update-rounded"
        :label="$t('session.warning.extend')"
        :loading="extending"
        @click="staySignedIn"
      />
    </div>
  </Dialog>
</template>

<style>
.session-timeout-dialog {
  --dialog-max-width: 440px;

  .session-timeout-content {
    display: grid;
    gap: var(--space-md);

    > p {
      margin-block: 0;
    }

    > .button {
      margin-block-start: var(--space-xs);
    }
  }

  .session-timeout-time {
    font-variant-numeric: tabular-nums;
  }
}
</style>
