<script setup lang="ts">
/**
 * In place of the login page while `useAuth().isIdentityUnknown`, for the page in
 * `?redirect=`; the `02.unreachable` middleware leads here and away again.
 */
import { loadIdentity } from '../plugins/identity.client';

definePageMeta({
  sanctum: { excluded: true },
});

const { t } = useI18n();

useHead({ title: computed(() => t('unreachable.title')) });

const route = useRoute();
const { isIdentityUnknown } = useAuth();

const isOffline = () => globalThis.navigator?.onLine === false;

const offline = ref(isOffline());
const loading = ref(false);
const failedAgain = ref(false);

const description = computed(() =>
  t(offline.value ? 'error.offline' : 'unreachable.description'),
);

async function tryAgain() {
  failedAgain.value = false;
  loading.value = true;

  try {
    await loadIdentity();

    if (!isIdentityUnknown.value) {
      await navigateTo(unreachableReturnTarget(route.query.redirect), {
        replace: true,
      });
      return;
    }

    offline.value = isOffline();
    failedAgain.value = true;
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <AuthPage
    class="unreachable-page"
    :title="$t('unreachable.title')"
    :description="description"
  >
    <div class="unreachable-page-action">
      <Button
        variant="black"
        size="lg"
        :label="$t('unreachable.retry')"
        :loading="loading"
        @click="tryAgain"
      />
    </div>

    <div class="visuallyhidden" role="status">
      <template v-if="failedAgain">
        <p>{{ $t('unreachable.title') }}</p>
        <p>{{ description }}</p>
      </template>
    </div>
  </AuthPage>
</template>

<style>
.unreachable-page-action {
  display: grid;
  justify-content: center;
}
</style>
