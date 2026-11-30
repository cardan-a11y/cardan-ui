<script setup lang="ts">
/**
 * "Step 1 of 2" in an onboarding dialog's header, which the dialog names in
 * its `aria-describedby`. Holds the styles both onboarding dialogs share, so
 * either one alone has them.
 */
defineProps<{
  id: string;
  step: number;
  steps: number;
}>();
</script>

<template>
  <p :id="id" class="onboarding-step">
    {{ $t('onboarding.step', { step, steps }) }}
  </p>
</template>

<style>
.onboarding-dialog {
  --dialog-max-width: 44rem;

  hr {
    background-color: var(--color-grey-bg);
  }

  .onboarding-step {
    margin-block: 0.25rem 0;
    font-size: var(--font-size-sm);
    font-weight: var(--font-weight-medium);
    color: var(--color-grey-text);
  }

  /* Until Dialog has a content spacing variable (3.0, Notion 424d8472e35d81e788fddca3c653a108) */
  .dialog-content {
    > p {
      margin-block: 0 1.5rem;
      max-width: 60ch;
      color: var(--color-grey-text);
    }

    > hr {
      margin-block: 2rem 1.5rem;
    }
  }
}
</style>
