<script setup lang="ts">
/** useHashFocus() for content that renders after the page, as from a slow API */
const loaded = ref(false);
const note = 'The next course starts in March. There are still twelve places.';

const { focusHash } = useHashFocus();
let timer: ReturnType<typeof setTimeout>;
const loadingMs = 500;

onMounted(() => {
  timer = setTimeout(async () => {
    loaded.value = true;
    await nextTick();
    focusHash();
  }, loadingMs);
});
onUnmounted(() => clearTimeout(timer));
</script>

<template>
  <div :aria-busy="!loaded || undefined">
    <p v-if="loaded" id="course-news" class="demo-late-note">{{ note }}</p>
    <!-- Keeps the note's space while it loads, so nothing moves -->
    <p v-else class="demo-late-note demo-late-note-pending" aria-hidden="true">
      {{ note }}
    </p>
  </div>
</template>

<style>
.demo-late-note {
  margin: 0;
  outline: 1px solid transparent;
}

.demo-late-note-pending {
  visibility: hidden;
}
</style>
