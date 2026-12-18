<script setup lang="ts">
/**
 * Asks for a reset link (`endpoints.forgotPassword`). The Cardan APIs answer
 * the same whether or not the address has an account, so this form does too.
 */
const { client } = useAuth();
const { endpoints } = useCardanAuthConfig();

const email = useLoginEmail();

const loading = ref(false);
const sent = ref(false);
const error = ref<ApiErrorData | null>(null);

// The link went to the address as it was: another address can ask for one
watch(email, () => {
  sent.value = false;
});

async function requestResetLink() {
  sent.value = false;
  error.value = null;
  loading.value = true;

  try {
    await client(endpoints.forgotPassword, {
      method: 'POST',
      body: { email: email.value },
    });
    sent.value = true;
  } catch (e) {
    error.value = extractApiError(e);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <Form class="password-forgot-form" @submit="requestResetLink">
    <Input
      v-model="email"
      :label="$t('general.email')"
      name="email"
      type="email"
      autocomplete="username"
      size="lg"
      required
    />

    <Button
      variant="black"
      size="lg"
      type="submit"
      :label="$t('password.request-reset')"
      icon="material-symbols:arrow-right-alt"
      icon-pos="end"
      :loading="loading"
      :disabled="sent"
    />

    <ErrorMessage :data="error" />

    <div aria-live="polite" class="message-wrapper">
      <p v-if="sent" class="password-forgot-sent">
        {{ $t('password.email-sent') }}
      </p>
    </div>
  </Form>
</template>

<style>
.password-forgot-form {
  max-width: 21rem;
  margin-inline: auto;

  .password-forgot-sent {
    margin-block: 0;
    padding: var(--space-sm) var(--space-md);
    border-radius: var(--radius-md);
    background-color: var(--color-card-bg);
    font-size: var(--font-size-md);
  }

  .message-wrapper {
    display: grid;
  }
}
</style>
