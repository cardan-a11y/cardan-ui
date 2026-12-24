<script setup lang="ts">
/**
 * The page the password email links to: `/reset-password/{token}`, or
 * `/reset-password?token=…&email=…`. With `?first_password=1` it sets a
 * first password rather than resetting one.
 */
definePageMeta({
  sanctum: { excluded: true },
});

const { t } = useI18n();
const isSignedIn = useSignedInOnOpen(useTemplateRef('page'));
const route = useRoute();

const firstPassword = computed(() => route.query.first_password === '1');

const title = computed(() =>
  firstPassword.value ? t('first-password.title') : t('password.reset'),
);

const description = computed(() => {
  if (isSignedIn.value) return t('password.signed-in-reset');
  return firstPassword.value
    ? t('first-password.description')
    : t('password.reset-description');
});

useHead({ title });
</script>

<template>
  <AuthPage
    ref="page"
    class="reset-password-page"
    :title="title"
    :description="description"
  >
    <PasswordSignedInNotice v-if="isSignedIn" />
    <PasswordResetForm v-else />

    <template v-if="!isSignedIn" #footer>
      {{ $t('password.back-to-login') }}

      <NuxtLink to="/login">{{ $t('password.back-to-login-cta') }}</NuxtLink>
    </template>
  </AuthPage>
</template>
