<script setup lang="ts">
definePageMeta({
  sanctum: { excluded: true },
});

const { t } = useI18n();
const isSignedIn = useSignedInOnOpen(useTemplateRef('page'));

useHead({ title: computed(() => t('password.forgot')) });
</script>

<template>
  <AuthPage
    ref="page"
    class="forgot-password-page"
    :title="$t('password.forgot')"
    :description="
      isSignedIn
        ? $t('password.signed-in-forgot')
        : $t('password.forgot-instructions')
    "
  >
    <PasswordSignedInNotice v-if="isSignedIn" />
    <PasswordForgotForm v-else />

    <template v-if="!isSignedIn" #footer>
      {{ $t('password.back-to-login') }}

      <NuxtLink to="/login">{{ $t('password.back-to-login-cta') }}</NuxtLink>
    </template>
  </AuthPage>
</template>
