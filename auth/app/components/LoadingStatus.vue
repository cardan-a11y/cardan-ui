<script setup lang="ts">
/**
 * The loading text of a component that starts empty, in a live region that
 * is there before its text (WCAG 4.1.3), so render it without a `v-if` on
 * the loading state. The text appears only when the answer is slow; its line
 * is kept from the start. What the load came to, when no focus moves to it,
 * goes in the slot. Empty and done, it takes no space.
 */
const { loading, text = undefined } = defineProps<{
  loading: boolean;
  /** `general.loading` by default */
  text?: string;
}>();

const SLOW_AFTER = 400;

const isSlow = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;

function follow(now: boolean) {
  clearTimeout(timer);
  isSlow.value = false;
  if (now) timer = setTimeout(() => (isSlow.value = true), SLOW_AFTER);
}

onMounted(() => follow(loading));
watch(() => loading, follow);
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <div
    :class="['loading-status', { 'loading-status-busy': loading }]"
    role="status"
  >
    <template v-if="loading && isSlow">{{
      text ?? $t('general.loading')
    }}</template>
    <slot v-if="!loading" />
  </div>
</template>

<style>
.loading-status {
  &.loading-status-busy {
    min-block-size: 1lh;
  }

  /* Out of the flow, so a parent's gap does not count it; still in the accessibility tree */
  &:empty:not(.loading-status-busy) {
    position: absolute;
    max-inline-size: 0;
  }
}
</style>
