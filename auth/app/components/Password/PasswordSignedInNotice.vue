<script setup lang="ts">
/**
 * In place of the form of a password page for a signed-in visitor: who is
 * signed in, a sign-out that stays on the page, and a link to
 * `cardanAuth.changePasswordPage` when the app sets it.
 */
const { user, userName, signOut } = useAuth();
const { changePasswordPage } = useCardanAuthConfig();

const loading = ref(false);
const error = ref<ApiErrorData | null>(null);

const account = computed(() => {
  const email = (user.value?.data as { email?: string } | undefined)?.email;
  if (!userName.value) return email;
  return email ? `${userName.value} (${email})` : userName.value;
});

async function signOutHere() {
  error.value = null;
  loading.value = true;

  try {
    await signOut({ stay: true });
  } catch (e) {
    error.value = extractApiError(e);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="password-signed-in-notice">
    <p v-if="account" class="password-signed-in-account">
      {{ $t('password.signed-in-as', { account }) }}
    </p>

    <Button
      variant="black"
      size="lg"
      :label="$t('general.sign-out')"
      :loading="loading"
      @click="signOutHere"
    />

    <Button
      v-if="changePasswordPage"
      variant="ghost"
      size="lg"
      :to="changePasswordPage"
      :label="$t('password.change-signed-in')"
    />

    <ErrorMessage :data="error" />
  </div>
</template>

<style>
.password-signed-in-notice {
  display: grid;
  gap: var(--space-md);
  max-inline-size: 21rem;
  margin-inline: auto;

  .password-signed-in-account {
    margin-block: 0;
    text-align: center;
    overflow-wrap: anywhere;
  }
}
</style>
