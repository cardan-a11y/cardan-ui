<script setup lang="ts">
definePageMeta({ middleware: ['sanctum:auth'] });

useHead({ title: 'A page for signed-in users' });
</script>

<template>
  <div class="demo-page">
    <p class="demo-eyebrow">Auth</p>
    <h1>A page for signed-in users</h1>
    <p class="demo-lead">
      A guard of nuxt-auth-sanctum sends a visitor from here to the login page.
      When the API does not say who the user is (no answer, a server error, a
      timeout), the layer shows <code>/unreachable</code> in place of that login
      page, and its button leads back here once the API answers.
    </p>
  </div>
</template>
