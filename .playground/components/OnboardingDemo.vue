<script setup lang="ts">
/**
 * Opens the auth layer's onboarding dialogs as an app's dashboard does: the
 * profile step, the organisation step, or both in a row, then focus on the
 * section's heading.
 */
const { headingId } = defineProps<{
  /** The heading focus returns to once the steps are done */
  headingId: string;
}>();

const { createToast } = useToast();
const { t } = useI18n();
const { open: openUser } = useDialog('auth:user-onboarding');
const { open: openOrganization } = useDialog('auth:organization-onboarding');

const steps = ref(1);
const organizationStep = ref(1);

function start(which: 'user' | 'organization' | 'both') {
  steps.value = which === 'both' ? 2 : 1;
  organizationStep.value = steps.value;
  if (which === 'organization') openOrganization();
  else openUser();
}

function focusHeading() {
  document.getElementById(headingId)?.focus();
}

function userClosed(saved: boolean) {
  if (saved && steps.value > 1) openOrganization();
  else focusHeading();
}

function organizationClosed(completed: boolean) {
  // A skipped second step: the saved profile is confirmed here
  if (!completed && steps.value > 1) {
    createToast({ label: t('onboarding.user-completed'), color: 'green' });
  }
  focusHeading();
}
</script>

<template>
  <div class="auth-demo-buttons">
    <Button
      variant="outline"
      size="lg"
      label="Profile step"
      @click="start('user')"
    />
    <Button
      variant="outline"
      size="lg"
      label="Organization step"
      @click="start('organization')"
    />
    <Button
      variant="outline"
      size="lg"
      label="Both steps"
      @click="start('both')"
    />
  </div>

  <UserOnboardingDialog :step="1" :steps @closed="userClosed" />

  <OrganizationOnboardingDialog
    :step="organizationStep"
    :steps
    @closed="organizationClosed"
  />
</template>
