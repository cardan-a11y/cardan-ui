<script setup lang="ts">
// The layer's own: a project's `useOnboarding` (the Academy's, until 2.7) shadows the name
import { useOnboarding } from '../composables/useOnboarding';

/**
 * The manager's onboarding step for their organisation, opened with
 * `useDialog('auth:organization-onboarding').open()`: the default language
 * and required MFA, saved with `PATCH` to `endpoints.organization` (only what
 * changed), then the step marked done (`endpoints.onboardingOrganization`).
 * Without `organization` it loads the user's own when it opens. A skip, or
 * any close without completing, is not asked again this session.
 */
const {
  organization = undefined,
  step = 1,
  steps = 1,
} = defineProps<{
  organization?: OnboardingOrganization;
  step?: number;
  steps?: number;
}>();

const emit = defineEmits<{
  /** The organisation as the API answered after a change */
  updated: [organization: OnboardingOrganization];
  /** Once closed, with whether the step was completed: the parent moves focus */
  closed: [completed: boolean];
}>();

const { client, refreshIdentity } = useAuth();
const {
  organizationEndpoint,
  skipOrganizationOnboarding,
  completeOrganizationOnboarding,
} = useOnboarding();
const { dialogRef, isOpen, close } = useLayerDialog(
  'auth:organization-onboarding',
);
const { run, loading, errorData } = useApiAction();
const { createToast } = useToast();
const { t, locales } = useI18n();

const stepId = useId();
const descriptionId = useId();

const loaded = ref<OnboardingOrganization>();
const loadError = ref<ApiErrorData>();

async function load() {
  const endpoint = organizationEndpoint.value;
  if (organization || loaded.value || !endpoint) return;

  loadError.value = undefined;
  try {
    const answer = await client<{ data: OnboardingOrganization }>(endpoint);
    loaded.value = answer.data;
  } catch (error) {
    loadError.value = extractApiError(error);
  }
}

const current = computed(() => organization ?? loaded.value);

const defaultLocale = ref('');
const mfaRequired = ref(false);

function reset() {
  defaultLocale.value = current.value?.default_locale ?? '';
  mfaRequired.value = current.value?.mfa_required ?? false;
  errorData.value = undefined;
}

watch(current, reset, { immediate: true });
watch(isOpen, (open) => {
  if (!open) return;
  reset();
  void load();
});

const localeOptions = computed(() => [
  { value: '', label: t('onboarding.default-locale-none') },
  ...locales.value.map((option) => ({
    value: option.code,
    label: option.name ?? option.code,
    lang: option.language ?? option.code,
  })),
]);

const completed = ref(false);

async function handleSubmit() {
  const endpoint = organizationEndpoint.value;
  const settings = current.value;
  if (!settings || !endpoint) return;

  const changes: Partial<
    Pick<OnboardingOrganization, 'default_locale' | 'mfa_required'>
  > = {};
  if (defaultLocale.value !== (settings.default_locale ?? '')) {
    changes.default_locale = defaultLocale.value || null;
  }
  if (mfaRequired.value !== !!settings.mfa_required) {
    changes.mfa_required = mfaRequired.value;
  }

  const result = await run(async () => {
    if (Object.keys(changes).length) {
      const answer = await client<{ data: OnboardingOrganization }>(endpoint, {
        method: 'PATCH',
        body: changes,
      });
      if (loaded.value) loaded.value = answer.data;
      emit('updated', answer.data);
    }

    await completeOrganizationOnboarding();

    // Required MFA covers the manager too
    if ('mfa_required' in changes) await refreshIdentity();
  });

  if (!result.ok) return;
  completed.value = true;
  await close();
}

function handleClose() {
  const wasCompleted = completed.value;
  completed.value = false;

  if (wasCompleted) {
    createToast({
      label: t('onboarding.organization-completed'),
      color: 'green',
    });
  } else {
    skipOrganizationOnboarding();
  }

  emit('closed', wasCompleted);
}
</script>

<template>
  <Dialog
    ref="dialogRef"
    class="onboarding-dialog organization-onboarding-dialog"
    :label="$t('onboarding.organization-title')"
    :click-outside="false"
    :aria-describedby="steps > 1 ? `${stepId} ${descriptionId}` : descriptionId"
    @close="handleClose"
  >
    <template #header>
      <OnboardingStep v-if="steps > 1" :id="stepId" :step :steps />
    </template>

    <p :id="descriptionId">
      {{
        current?.name
          ? $t('onboarding.organization-description', { name: current.name })
          : $t('onboarding.organization-description-without-name')
      }}
    </p>

    <hr />

    <Form
      v-if="current"
      class="organization-onboarding-form"
      @submit="handleSubmit"
    >
      <Select
        v-model="defaultLocale"
        :label="$t('onboarding.default-locale')"
        :instruction="$t('onboarding.default-locale-description')"
        :options="localeOptions"
        name="default_locale"
        size="lg"
      />

      <Switch
        v-model="mfaRequired"
        :label="$t('mfa.organization-required')"
        :instruction="$t('mfa.organization-required-description')"
      />

      <p class="organization-onboarding-later">
        {{ $t('onboarding.organization-later') }}
      </p>

      <ErrorMessage :data="errorData" />

      <div class="organization-onboarding-buttons">
        <Button
          variant="ghost"
          :label="$t('onboarding.organization-skip')"
          @click="close()"
        />

        <Button
          variant="black"
          type="submit"
          :label="$t('onboarding.organization-save')"
          icon="material-symbols:check"
          :loading="loading"
        />
      </div>
    </Form>

    <template v-else>
      <ErrorMessage v-if="loadError" :data="loadError" />
      <p v-else role="status">{{ $t('onboarding.organization-loading') }}</p>

      <div class="organization-onboarding-buttons">
        <Button
          variant="ghost"
          :label="$t('onboarding.organization-skip')"
          @click="close()"
        />
      </div>
    </template>
  </Dialog>
</template>

<style>
.organization-onboarding-dialog {
  .organization-onboarding-form {
    --row-gap: 1.5rem;

    > * {
      width: 100%;
    }
  }

  .organization-onboarding-later {
    margin: 0;
    padding-block-end: 1rem;
    border-block-end: 1px solid var(--color-grey-light);
    color: var(--color-grey-text);
  }

  .organization-onboarding-buttons {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 0.75rem;

    > .button {
      flex: 1 1 auto;
    }

    @container (min-width: 30rem) {
      > .button {
        flex: 0 0 auto;
      }
    }
  }
}
</style>
