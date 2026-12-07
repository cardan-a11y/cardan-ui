/** Opens the two MFA dialogs in the right flow. */
export function useMfaDialog() {
  const { mfaStep, mfaError, mfaReplacing, recoveryCodes, resetMfa } = useMfa();
  const { isPasswordConfirmed, requestPasswordConfirmation } =
    usePasswordConfirmation();

  const loadingMfaRecoveryCodesDialog = useState(
    'cardan-auth:loading-mfa-recovery-codes-dialog',
    () => false,
  );

  const loadingMfaDisableDialog = useState(
    'cardan-auth:loading-mfa-disable-dialog',
    () => false,
  );

  const {
    dialogRef: mfaDialogRef,
    open: openMfaDialog,
    close: closeMfaDialog,
  } = useLayerDialog('auth:mfa');

  const {
    dialogRef: mfaRecoveryCodesDialogRef,
    open: openRecoveryCodesDialog,
    close: closeMfaRecoveryCodesDialog,
  } = useLayerDialog('auth:mfa-recovery-codes');

  /** Opens the dialog on the intro of turning MFA on. */
  function openMfaEnableDialog() {
    resetMfa();
    openMfaDialog();
  }

  /**
   * Opens the dialog on moving to another app, for an API whose `force` keeps
   * the current app until the new one is confirmed (`cardanAuth.mfaReplace`).
   */
  function openMfaReplaceDialog() {
    resetMfa();
    mfaReplacing.value = true;
    openMfaDialog();
  }

  /** Opens the dialog on turning MFA off, after the password. */
  async function openMfaDisableDialog() {
    if (loadingMfaDisableDialog.value) return;

    loadingMfaDisableDialog.value = true;
    const confirmed = await isPasswordConfirmed();
    loadingMfaDisableDialog.value = false;

    if (!confirmed && !(await requestPasswordConfirmation())) return;
    resetMfa();
    mfaStep.value = 5;
    openMfaDialog();
  }

  /** Opens the dialog on replacing the recovery codes, after the password. */
  async function openMfaRecoveryCodesDialog() {
    loadingMfaRecoveryCodesDialog.value = true;
    const confirmed = await isPasswordConfirmed();
    loadingMfaRecoveryCodesDialog.value = false;

    if (!confirmed && !(await requestPasswordConfirmation())) return;

    recoveryCodes.value = [];
    mfaError.value = null;
    openRecoveryCodesDialog();
  }

  return {
    mfaDialogRef,
    mfaRecoveryCodesDialogRef,
    loadingMfaRecoveryCodesDialog,
    loadingMfaDisableDialog,
    openMfaEnableDialog,
    openMfaReplaceDialog,
    openMfaDisableDialog,
    closeMfaDialog,
    openMfaRecoveryCodesDialog,
    closeMfaRecoveryCodesDialog,
  };
}
