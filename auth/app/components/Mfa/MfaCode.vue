<script setup lang="ts">
/**
 * The six-digit code from the authenticator app, which the phone or a password manager can fill in.
 * A typed or pasted `123 456` or `123-456` becomes `123456` (WCAG 3.3.8): the field keeps the first six
 * digits, with no `maxlength` to cut a pasted code short. `.mfa-code-width`, on a wrapper
 * around what is stacked under the field in the same Form, such as its submit button, gives it the
 * field's width; the content sets its own font family and size, as the wrapper has the field's.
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

/* Six tabular digits (`ch`), each with its spacing after it, the padding and
   the border; in em, so the width shrinks with the font */
.mfa-code-input input[type='text'],
.mfa-code-width {
  --mfa-code-spacing: 0.33em;
  --mfa-code-caret: 0.1em;
  --mfa-code-padding-start: calc(2 * var(--mfa-code-spacing));
  --mfa-code-padding-end: var(--mfa-code-spacing);
  --mfa-code-border: 1px;
  box-sizing: border-box;
  max-inline-size: calc(
    6ch + 6 * var(--mfa-code-spacing) + var(--mfa-code-caret) +
      var(--mfa-code-padding-start) + var(--mfa-code-padding-end) + 2 *
      var(--mfa-code-border)
  );
  font-family: var(--font-family-input);
  font-size: min(var(--font-size-xxxxl), 13cqi);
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

  input[type='text'] {
    display: block;
    margin-inline: auto;
    inline-size: 100%;
    height: auto;
    letter-spacing: var(--mfa-code-spacing);
    padding-inline: var(--mfa-code-padding-start) var(--mfa-code-padding-end);
    border-width: var(--mfa-code-border);
    padding-block: var(--space-xs);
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
