<script setup lang="ts">
// What an app's `pages/invitations/[invitation].vue` holds, with the id from
// the query here so that the documentation's sweep reaches the page
definePageMeta({
  // The token's fragment is no element: Nuxt would look it up to scroll to it
  scrollToTop: (to) => !to.hash,
});

const { t } = useI18n();
useHead({ title: computed(() => t('organization.invitation-title')) });

const route = useRoute();
const invitation = computed(() =>
  typeof route.query.invitation === 'string' ? route.query.invitation : '',
);
</script>

<template>
  <OrganizationInvitationAccept v-if="invitation" :invitation />

  <div v-else class="demo-page auth-demo">
    <p class="demo-eyebrow">Auth</p>
    <h1>Accepting an invitation</h1>
    <p class="demo-lead">
      This page shows <code>OrganizationInvitationAccept</code> for the
      invitation in its address. Open it from the links on the
      <NuxtLink to="/auth/organization#invitation-accept"
        >Organization members</NuxtLink
      >
      page, which carry an invitation and its token.
    </p>
  </div>
</template>
