<script setup lang="ts">
/**
 * MFA on or off and new recovery codes, for an account settings page, by the
 * payload's `mfa_enabled` or the `enabled` prop. A user required to have MFA
 * who switches it off goes straight on to the setup page; with `cardanAuth.mfaReplace` they move to
 * another app in the dialog instead, and with `mfaRequiredNotice` they get a
 * notice and no button. When a dialog closes with its button gone
 * (Enable became Disable), focus goes to the status line. When the user cannot
 * be read after a change, it says the status is not known and offers to look again.
 */
const route = useRoute();
const { refreshIdentity } = useAuth();
const { loadingDisableMfa, mfaStatusUnknown } = useMfa();
const { mfaReplace, mfaRequiredNotice } = useCardanAuthConfig();

const { enabled = undefined } = defineProps<{
  /**
   * Whether MFA is on, for an API whose user payload names it otherwise
   * (Auditor API's `2fa-status`); unset, the payload's `mfa_enabled`. Only
   * this component reads it: the setup reminder keeps `mfa_enabled`. Derive
   * it from `useAuth().user`, which the layer reads again after every change.
   */
  enabled?: boolean;
}>();

const reminder = useMfaSetupReminder();
const { mfaRequired, mfaExempt } = reminder;
const mfaEnabled = computed(() => enabled ?? reminder.mfaEnabled.value);
provide(mfaEnabledKey, mfaEnabled);

const {
  openMfaEnableDialog,
  openMfaReplaceDialog,
  openMfaDisableDialog,
  openMfaRecoveryCodesDialog,
  closeMfaDialog,
  loadingMfaRecoveryCodesDialog,
  loadingMfaDisableDialog,
} = useMfaDialog();

const mustKeepMfa = computed(() => mfaRequired.value && !mfaExempt.value);
const replacesMfa = computed(() => mustKeepMfa.value && mfaReplace);
const resetsMfa = computed(
  () => mustKeepMfa.value && !mfaReplace && !mfaRequiredNotice,
);
const showsNotice = computed(
  () => mustKeepMfa.value && !mfaReplace && mfaRequiredNotice,
);

const settingsRef = useTemplateRef<HTMLElement>('settings');
const statusRef = useTemplateRef<HTMLElement>('status');
let leaving = false;

function focusStatusIfLost() {
  const active = document.activeElement;
  const lost =
    !active ||
    active === document.body ||
    !!active.closest('dialog:not([open])');
  if (lost && !leaving) statusRef.value?.focus();
}

// `close` does not bubble: caught on its way down to any of the dialogs
onMounted(() =>
  settingsRef.value?.addEventListener('close', focusStatusIfLost, true),
);
onBeforeUnmount(() =>
  settingsRef.value?.removeEventListener('close', focusStatusIfLost, true),
);

const checkingStatus = ref(false);
const statusError = ref<ApiErrorData | null>(null);

async function checkStatus() {
  statusError.value = null;
  checkingStatus.value = true;

  try {
    await refreshIdentity();
  } catch (error) {
    statusError.value = extractApiError(error);
    return;
  } finally {
    checkingStatus.value = false;
  }

  emit('refresh');
  await nextTick();
  statusRef.value?.focus();
}

async function handleRefresh() {
  emit('refresh');

  if (resetsMfa.value && loadingDisableMfa.value) {
    leaving = true;
    closeMfaDialog();
    await navigateTo({
      path: '/mfa-setup',
      query: { redirect: route.fullPath },
    });
  }
}

const emit = defineEmits<{
  /** MFA was turned on or off: re-sync any copy of the user your app keeps. */
  refresh: [];
}>();
</script>

<template>
  <div ref="settings" class="mfa-settings">
    <p
      ref="status"
      class="mfa-settings-status"
      :class="{ 'is-enabled': mfaEnabled && !mfaStatusUnknown }"
      tabindex="-1"
    >
      <Icon
        :name="
          mfaEnabled && !mfaStatusUnknown
            ? 'material-symbols:check-circle-outline-rounded'
            : 'material-symbols:info-outline-rounded'
        "
      />
      <template v-if="mfaStatusUnknown">{{
        $t('mfa.status-unknown')
      }}</template>
      <template v-else>{{
        mfaEnabled ? $t('mfa.status-on') : $t('mfa.status-off')
      }}</template>
    </p>

    <template v-if="mfaStatusUnknown">
      <ErrorMessage :data="statusError" />

      <ButtonGroup class="mfa-settings-actions">
        <Button
          variant="secondary"
          icon="material-symbols:refresh-rounded"
          :label="$t('unreachable.retry')"
          :loading="checkingStatus"
          @click="checkStatus"
        />
      </ButtonGroup>
    </template>

    <template v-else>
      <p v-if="mfaEnabled" class="mfa-settings-description">
        {{ $t('mfa.recovery-codes-lost') }}
      </p>

      <p v-if="mfaEnabled && showsNotice" class="mfa-settings-description">
        {{ $t('mfa.required-notice') }}
      </p>

      <p v-else-if="mfaEnabled && mustKeepMfa" class="mfa-settings-description">
        {{
          replacesMfa
            ? $t('mfa.replace-app-description')
            : $t('mfa.change-app-description')
        }}
      </p>

      <ButtonGroup class="mfa-settings-actions">
        <template v-if="mfaEnabled">
          <Button
            variant="secondary"
            icon="material-symbols:refresh-rounded"
            :label="$t('mfa.recovery-codes-regenerate')"
            :loading="loadingMfaRecoveryCodesDialog"
            @click="openMfaRecoveryCodesDialog"
          />

          <Button
            v-if="replacesMfa"
            variant="secondary"
            icon="material-symbols:lock-reset"
            :label="$t('mfa.replace')"
            @click="openMfaReplaceDialog"
          />

          <Button
            v-else-if="!showsNotice"
            variant="danger"
            :icon="
              resetsMfa
                ? 'material-symbols:lock-reset'
                : 'material-symbols:lock-open-outline'
            "
            :label="resetsMfa ? $t('mfa.reset') : $t('mfa.disable')"
            :loading="loadingMfaDisableDialog"
            @click="openMfaDisableDialog"
          />
        </template>

        <Button
          v-else
          variant="black"
          icon="material-symbols:lock-outline"
          :label="$t('mfa.enable')"
          @click="openMfaEnableDialog"
        />
      </ButtonGroup>
    </template>

    <MfaDialog :show-disable-result="!resetsMfa" @refresh="handleRefresh" />

    <MfaRecoveryCodesDialog />

    <PasswordConfirmationDialog />
  </div>
</template>

<style>
.mfa-settings {
  max-width: 600px;

  .mfa-settings-status {
    display: flex;
    align-items: center;
    gap: var(--space-xs);
    font-weight: var(--font-weight-semibold);
    margin-block-start: 0;
    color: var(--color-text);
    /* Focused by script only; a ring in forced-colors mode still, as on AuthPage */
    outline: 1px solid transparent;

    .iconify {
      flex-shrink: 0;
      font-size: var(--font-size-lg);
    }

    &.is-enabled .iconify {
      color: var(--color-green-graphic);
    }
  }

  .mfa-settings-description {
    max-width: 67ch;
  }

  .mfa-settings-actions {
    --button-group-gap: var(--space-xl);
    margin-block-start: var(--space-xl);
  }
}
</style>
