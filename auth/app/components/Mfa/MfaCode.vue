<script setup lang="ts">
/**
 * The six-digit code from the authenticator app, which the phone or a password manager can fill in.
 * A typed or pasted `123 456` or `123-456` becomes `123456` (WCAG 3.3.8): the field keeps the first six
 * digits, with no `maxlength` to cut a pasted code short.
 */
const { mfaCredentials, mfaError, codeInputRef } = useMfa();

const CODE_LENGTH = 6;

// Capture runs before Input's own handlers, so the model only ever gets the digits
function keepDigits(event: Event) {
  const field = event.target as HTMLInputElement;
  const digits = field.value.replace(/\D/g, '').slice(0, CODE_LENGTH);
  if (digits === field.value) return;

  const caret = field.value
    .slice(0, field.selectionStart ?? field.value.length)
    .replace(/\D/g, '').length;
  field.value = digits;
  const position = Math.min(caret, digits.length);
  field.setSelectionRange(position, position);
}
</script>

<template>
  <div
    class="mfa-code-confirmation"
    @input.capture="keepDigits"
    @change.capture="keepDigits"
  >
    <Input
      ref="codeInputRef"
      v-model="mfaCredentials.code"
      required
      autocomplete="one-time-code"
      inputmode="numeric"
      pattern="[0-9]{6}"
      name="code"
      :label="$t('mfa.challenge')"
      :minlength="6"
      :error-message="$t('mfa.challenge-invalid')"
      class="mfa-code-input"
    />

    <ErrorMessage :data="mfaError" />
  </div>
</template>

<style>
/* Centred under the code field, whatever an app gives the box elsewhere */
.mfa-code-confirmation .error-message {
  margin-block-start: 0;
  margin-inline: auto;
}

.mfa-code-input {
  display: grid;
  margin-inline: auto;
  inline-size: 100%;
  container: mfa-code-input / inline-size;

  label {
    text-align: center;
    margin-inline: auto;
    font-size: var(--font-size-md);
    margin-block-end: var(--flow-md);
    color: var(--color-text);
  }

  /* Six tabular digits (`ch`), each with its spacing after it, so the same
     goes before the first; in em, so the field shrinks with its font */
  input[type='text'] {
    --mfa-code-spacing: 0.33em;
    --mfa-code-caret: 0.1em;
    display: block;
    box-sizing: content-box;
    margin-inline: auto;
    inline-size: calc(
      6ch + 6 * var(--mfa-code-spacing) + var(--mfa-code-caret)
    );
    height: auto;
    letter-spacing: var(--mfa-code-spacing);
    padding-inline: calc(2 * var(--mfa-code-spacing)) var(--mfa-code-spacing);
    padding-block: var(--space-xs);
    font-size: min(var(--font-size-xxxxl), 13cqi);
    background-color: var(--color-card-bg);
    font-variant-numeric: tabular-nums;
  }

  .error-wrapper {
    margin-inline: auto;
    margin-block: var(--flow-xs) var(--flow-lg);

    .error {
      font-size: var(--font-size-sm);
    }
  }
}
</style>
