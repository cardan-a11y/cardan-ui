<script setup lang="ts">
// The layer's own: a project's `useOnboarding` (the Academy's, until 2.7) shadows the name
import { useOnboarding } from '../composables/useOnboarding';

/**
 * The user's onboarding step: ProfileForm in a Dialog, opened with
 * `useDialog('auth:user-onboarding').open()`. Once saved the step is marked
 * done (`endpoints.onboardingUser`), then it closes, the answer becomes the
 * user and its language applies. A failure to mark it done shows in the
 * dialog, which stays open: a toast would sit under the next step's dialog;
 * the form submits again. A dismissal while the step is being marked done
 * is no cancel: `closed` says what came of it, with a toast for a failure.
 * `step` of `steps` shows when there is more than one; with one, it confirms
 * itself.
 */
const {
  step = 1,
  steps = 1,
  fields = undefined,
  jobFunctions = undefined,
} = defineProps<{
  step?: number;
  steps?: number;
  /** ProfileForm's fields; avatar, name, job function, bio, language and theme by default, as config allows */
  fields?: ProfileField[];
  /** ProfileForm's `jobFunctions`, such as an API's own list; the Academy's by default */
  jobFunctions?: JobFunctionOption[];
}>();

const emit = defineEmits<{
  /** Once closed, with whether the profile was saved; with `steps` > 1 the parent confirms it */
  closed: [saved: boolean];
}>();

const { user } = useAuth();
const config = useCardanAuthConfig();
const { completeUserOnboarding } = useOnboarding();
const { dialogRef, close, isOpen } = useLayerDialog('auth:user-onboarding');
const { run, errorData } = useApiAction();
const { createToast } = useToast();
const { t } = useI18n();

const stepId = useId();
const descriptionId = useId();
const saved = ref(false);
// Saved while the step could not be marked done: the user once the dialog closes
let pendingProfile: { data: ProfileUser } | undefined;

// ProfileForm warns of a field config lacks: the default leaves those out
const shownFields = computed<ProfileField[]>(
  () =>
    fields ??
    (
      [
        'avatar',
        'name',
        'jobFunction',
        'description',
        'language',
        'theme',
      ] as ProfileField[]
    ).filter(
      (field) =>
        (field !== 'language' || !!config.localeFields[0]) &&
        (field !== 'theme' || !!config.themeField),
    ),
);

async function handleClose() {
  if (!saved.value) emit('closed', false);
  saved.value = false;
  errorData.value = undefined;

  const profile = pendingProfile;
  pendingProfile = undefined;
  if (profile) {
    user.value = profile as never;
    await useProfileLocale().apply();
  }
}

async function handleSaved(profile: { data: ProfileUser }) {
  // Saved: a dismissal from here on is no cancel
  saved.value = true;
  pendingProfile = profile;
  const result = await run(() => completeUserOnboarding({ apply: false }));

  if (!result.ok) {
    saved.value = false;
    // The error shows in the dialog, and the form submits again
    if (isOpen.value) return;

    // Dismissed meanwhile: no dialog to show it in
    const [message] = apiErrorMessages(errorData.value);
    createToast({
      color: 'red',
      label:
        message ??
        t(errorData.value?.offline ? 'error.offline' : 'error.general'),
      lang: message ? errorData.value?.language : undefined,
    });
    emit('closed', false);
    return;
  }

  pendingProfile = undefined;
  await close();

  // Once closed: the next step opens in the saved language. The completion's
  // answer says the step is done; without one (the step was not needed) the
  // saved profile is the user
  user.value = (result.data ?? profile) as never;
  await useProfileLocale().apply();

  if (steps === 1) {
    createToast({ label: t('onboarding.user-completed'), color: 'green' });
  }

  emit('closed', true);
}
</script>

<template>
  <Dialog
    ref="dialogRef"
    class="onboarding-dialog user-onboarding-dialog"
    :label="$t('onboarding.user-title')"
    :click-outside="false"
    :aria-describedby="steps > 1 ? `${stepId} ${descriptionId}` : descriptionId"
    @close="handleClose"
    @submit="errorData = undefined"
  >
    <template #header>
      <OnboardingStep v-if="steps > 1" :id="stepId" :step :steps />
    </template>

    <p :id="descriptionId">{{ $t('onboarding.user-description') }}</p>

    <Divider size-start="xxl" size-end="xl" />

    <ProfileForm
      :fields="shownFields"
      :job-functions="jobFunctions"
      defer-identity
      hide-success-toast
      :submit-label="
        steps > step
          ? $t('onboarding.user-save-continue')
          : $t('onboarding.user-save')
      "
      @saved="handleSaved"
    >
      <template #after>
        <ErrorMessage
          :data="errorData"
          :text="errorData && $t('onboarding.user-complete-failed')"
        />
      </template>
    </ProfileForm>
  </Dialog>
</template>

<style>
.user-onboarding-dialog {
  --onboarding-row-columns: minmax(0, 1fr) minmax(0, 1.5fr);
  --onboarding-row-gap: var(--space-xxl);

  .profile-form {
    max-width: none;

    /* Until FileInput takes a label style (the field contract for 3.0, Notion 424d8472e35d81e788fddca3c653a108) */
    .file-input-label,
    .radios-wrapper legend,
    .checkboxes-wrapper legend {
      font-size: var(--font-size-sm);
      font-weight: var(--font-weight-medium);
      color: var(--color-text);
    }

    button[type='submit'] {
      width: 100%;
      max-width: none;
    }

    @container (min-width: 30rem) {
      /* Until the fields have a label-beside layout (3.0, Notion
         424d8472e35d81e788fddca3c653a108); beside their labels, the names
         take a row each */
      .profile-form-name,
      .profile-form-hours {
        --form-col-width: 100%;
      }

      .form-field-wrapper,
      .file-input-wrapper {
        grid-template-columns: var(--onboarding-row-columns);
        column-gap: var(--onboarding-row-gap);
        align-items: center;

        > label {
          grid-column: 1;
        }

        > :not(label) {
          grid-column: 2;
        }
      }

      .textarea-wrapper {
        align-items: start;

        > label {
          padding-block-start: var(--space-xs);
        }
      }

      .radios-wrapper fieldset,
      .checkboxes-wrapper fieldset {
        display: grid;
        grid-template-columns: var(--onboarding-row-columns);
        column-gap: var(--onboarding-row-gap);
        align-items: center;

        /* Floated, a legend is a grid item; where not, it stacks above */
        > legend {
          float: inline-start;
          margin-block-end: 0;
        }

        > ul {
          grid-column: 2;
        }
      }

      button[type='submit'] {
        width: auto;
        max-width: max-content;
      }
    }
  }
}
</style>
