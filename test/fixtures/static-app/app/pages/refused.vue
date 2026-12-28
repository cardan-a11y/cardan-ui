<script setup lang="ts">
definePageMeta({
  middleware: () => {
    throw showError({ status: 403 });
  },
});
</script>

<template>
  <main>
    <h1>Refused page</h1>
  </main>
</template>
