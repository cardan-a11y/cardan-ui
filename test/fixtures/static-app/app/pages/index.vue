<script setup lang="ts">
// Built while the app runs, so neither the scan nor the bundle knows it
const missing = ['material', 'symbols:pets-outline-rounded'].join('-');
</script>

<template>
  <main>
    <h1>Icons on a static host</h1>
    <Button icon="material-symbols:search-rounded">Search</Button>
    <Icon name="material-symbols:mood-outline-rounded" data-testid="scanned" />
    <Icon :name="missing" data-testid="missing" />
  </main>
</template>
