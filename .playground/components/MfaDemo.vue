<script setup lang="ts">
const {
  openMfaEnableDialog,
  openMfaReplaceDialog,
  openMfaDisableDialog,
  openMfaRecoveryCodesDialog,
} = useMfaDialog();
</script>

<template>
  <div class="mfa-demo">
    <p>
      The dialogs talk to mock Fortify endpoints of this demo. Every password
      and code is accepted except <code>000000</code>, which shows the
      validation error. "Use another app" is what
      <code>MfaSettings</code> offers an account that must keep MFA when
      <code>cardanAuth.mfaReplace</code> is on: the same setup steps, started
      with <code>force</code>, for an API that keeps the current app working
      until the new one is confirmed.
    </p>

    <div class="mfa-demo-buttons">
      <Button
        variant="outline"
        size="lg"
        icon="material-symbols:shield-lock-outline-rounded"
        label="Enable MFA"
        @click="openMfaEnableDialog()"
      />

      <Button
        variant="outline"
        size="lg"
        icon="material-symbols:shield-lock-outline-rounded"
        label="Disable MFA"
        @click="openMfaDisableDialog()"
      />

      <Button
        variant="outline"
        size="lg"
        icon="material-symbols:lock-reset"
        label="Use another app"
        @click="openMfaReplaceDialog()"
      />

      <Button
        variant="outline"
        size="lg"
        icon="material-symbols:refresh-rounded"
        label="Regenerate recovery codes"
        @click="openMfaRecoveryCodesDialog()"
      />
    </div>

    <MfaDialog />

    <MfaRecoveryCodesDialog />

    <PasswordConfirmationDialog />
  </div>
</template>

<style>
.mfa-demo {
  .mfa-demo-buttons {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 1rem;
    margin-block-start: 2rem;
  }
}
</style>
