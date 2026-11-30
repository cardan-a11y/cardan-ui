<script setup lang="ts">
// The layer's own: a project's `useOnboarding` (the Academy's, until 2.7) shadows the name
import { useOnboarding } from '../composables/useOnboarding';

/**
 * The user's onboarding step: ProfileForm in a Dialog, opened with
 * `useDialog('auth:user-onboarding').open()`. Once saved it closes, the
 * profile becomes the user and its language applies, then the step is marked
 * done (`endpoints.onboardingUser`; a failure is a toast). `step` of `steps`
 * shows when there is more than one; with one, it confirms itself.
 */
const {
  step = 1,
  steps = 1,
  fields = undefined,
} = defineProps<{
  step?: number;
  steps?: number;
  /** ProfileForm's fields; avatar, name, job function, bio, language and theme by default, as config allows */
  fields?: ProfileField[];
}>();

const emit = defineEmits<{
  /** Once closed, with whether the profile was saved; with `steps` > 1 the parent confirms it */
  closed: [saved: boolean];
}>();

const { user } = useAuth();
const config = useCardanAuthConfig();
const { completeUserOnboarding } = useOnboarding();
const { dialogRef, close } = useLayerDialog('auth:user-onboarding');
const { run } = useApiAction();
const { createToast } = useToast();
const { t } = useI18n();

const stepId = useId();
const descriptionId = useId();
const saved = ref(false);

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

function handleClose() {
  if (!saved.value) emit('closed', false);
  saved.value = false;
}

async function handleSaved(profile: { data: ProfileUser }) {
  saved.value = true;
  await close();

  // Once closed: the next step opens in the saved language
  user.value = profile as never;
  await useProfileLocale().apply();

  if (steps === 1) {
    createToast({ label: t('onboarding.user-completed'), color: 'green' });
  }

  emit('closed', true);

  // A toast on failure: the dialog has closed
  await run(() => completeUserOnboarding(), { errorToast: true });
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
  >
    <template #header>
      <OnboardingStep v-if="steps > 1" :id="stepId" :step :steps />
    </template>

    <p :id="descriptionId">{{ $t('onboarding.user-description') }}</p>

    <hr />

    <ProfileForm
      :fields="shownFields"
      defer-identity
      hide-success-toast
      :submit-label="
        steps > step
          ? $t('onboarding.user-save-continue')
          : $t('onboarding.user-save')
      "
      @saved="handleSaved"
    />
  </Dialog>
</template>

<style>
.user-onboarding-dialog {
  --onboarding-row-columns: minmax(0, 1fr) minmax(0, 1.5fr);
  --onboarding-row-gap: 2rem;

  .profile-form {
    max-width: none;

    /* Until FileInput takes a label style (the field contract for 3.0, Notion 424d8472e35d81e788fddca3c653a108) */
    .file-input-label,
    .radios-wrapper legend,
    .checkboxes-wrapper legend {
      font-weight: var(--font-weight-medium);
      color: var(--color-grey-text);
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
          padding-block-start: 0.5rem;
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
