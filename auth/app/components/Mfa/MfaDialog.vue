<script setup lang="ts">
const { showDisableResult = true } = defineProps<{
  /**
   * Show the "MFA is off" step after disabling. Off when the `refresh` handler
   * leaves right away: the dialog keeps loading until the handler closes it.
   */
  showDisableResult?: boolean;
}>();

const { mfaDialogRef, closeMfaDialog } = useMfaDialog();
const { ensurePasswordConfirmed } = usePasswordConfirmation();
const {
  mfaStep,
  loadingConfirmationCode,
  loadingDisableMfa,
  mfaCredentials,
  mfaReplacing,
  codeInputRef,
  mfaError,
  enableMfa,
  disableMfa,
  enterCode,
  resetMfa,
} = useMfa();

const dialogLabel = computed(() => {
  if (mfaStep.value === 4)
    return mfaReplacing.value ? 'mfa.replace-done' : 'mfa.done';
  if (mfaStep.value === 2 || mfaStep.value === 3) return 'mfa.app-config';

  return 'mfa.heading';
});

const stepRef = useTemplateRef<HTMLDivElement>('step');
useMfaStepFocus(stepRef);

const loadingEnable = ref(false);

async function handleEnableMfa() {
  loadingEnable.value = true;

  try {
    if (await ensurePasswordConfirmed()) await enableMfa();
  } finally {
    loadingEnable.value = false;
  }
}

onBeforeUnmount(resetMfa);

async function handleEnterCode() {
  const success = await enterCode();
  if (success) emit('refresh');
}

async function handleDisableMfa() {
  const success = await disableMfa({ showResult: showDisableResult });
  if (success) emit('refresh');
}

const emit = defineEmits<{
  /** MFA was turned on or off: re-sync any copy of the user your app keeps. */
  refresh: [];
}>();
</script>

<template>
  <Dialog
    ref="mfaDialogRef"
    :label="$t(dialogLabel)"
    class="mfa-dialog"
    :header-icon="
      mfaStep === 4
        ? 'material-symbols:check-circle-outline-rounded'
        : undefined
    "
    position="center"
    :click-outside="false"
    @close="resetMfa()"
  >
    <!-- The step's content takes focus, as the dialog's title cannot -->
    <div ref="step" class="mfa-dialog-step" tabindex="-1">
      <div v-if="mfaStep === 1" class="mfa-content">
        <p>
          {{
            mfaReplacing ? $t('mfa.replace-description') : $t('mfa.description')
          }}
        </p>

        <ErrorMessage :data="mfaError" />
      </div>

      <template v-if="mfaStep === 2">
        <MfaQr />

        <ErrorMessage :data="mfaError" />
      </template>

      <Form
        v-if="mfaStep === 3"
        id="mfa-code-confirmation-form"
        :autofocus-fn="() => codeInputRef?.focusElement()"
        @submit="handleEnterCode"
      >
        <MfaCode />
      </Form>

      <MfaEnableResult v-if="mfaStep === 4" />

      <div v-if="mfaStep === 5" class="mfa-content">
        <p>{{ $t('mfa.disable-description') }}</p>

        <ErrorMessage :data="mfaError" />
      </div>

      <MfaDisableResult v-if="mfaStep === 6" />
    </div>

    <hr class="mfa-dialog-divider" />

    <template #buttons>
      <Button
        v-if="mfaStep === 1"
        variant="black"
        :icon="
          mfaReplacing
            ? 'material-symbols:lock-reset'
            : 'material-symbols:lock-outline'
        "
        :label="mfaReplacing ? $t('mfa.replace') : $t('mfa.enable')"
        :loading="loadingEnable"
        @click="handleEnableMfa()"
      />

      <Button
        v-if="mfaStep === 2"
        variant="black"
        icon="material-symbols:arrow-right-alt"
        icon-pos="end"
        :label="$t('general.continue')"
        @click="mfaStep = 3"
      />

      <Button
        v-if="mfaStep === 3"
        type="submit"
        form="mfa-code-confirmation-form"
        variant="black"
        icon="material-symbols:check"
        :disabled="mfaCredentials.code.length !== 6"
        :loading="loadingConfirmationCode"
        :label="$t('general.confirm')"
      />

      <Button
        v-if="mfaStep === 4 || mfaStep === 6"
        variant="black"
        icon="material-symbols:check"
        :label="$t('general.done')"
        @click="closeMfaDialog()"
      />

      <Button
        v-if="mfaStep === 5"
        variant="danger"
        icon="material-symbols:lock-open-outline"
        :label="$t('mfa.disable')"
        :loading="loadingDisableMfa"
        @click="handleDisableMfa()"
      />
    </template>
  </Dialog>
</template>

<style>
.mfa-dialog {
  --dialog-max-width: 480px;

  /* Focused by script only, so no ring around the whole step; a ring in
     forced-colors mode still, as on AuthPage */
  .mfa-dialog-step {
    outline: 1px solid transparent;
  }

  .mfa-dialog-divider {
    block-size: 1px;
    background-color: var(--color-grey-light);
    margin-block: 1.5rem 0;
  }

  .mfa-code-confirmation {
    min-height: 200px;

    .mfa-code-input {
      margin-block-start: 1.5rem;
    }
  }

  .dialog-title-wrapper {
    .iconify {
      color: var(--color-green-graphic);
    }
  }

  .dialog-buttons {
    margin-block-start: 1.25rem;
  }

  .mfa-content {
    p {
      margin-block-end: var(--flow-xxl);
    }
  }
}
</style>
