<script setup lang="ts">
import { useDefaultLocaleOptions } from '../composables/useDefaultLocaleOptions';
import { useFieldErrors } from '../composables/useFieldErrors';

/**
 * An organisation's settings for its manager, read from and saved to
 * `cardanAuth.endpoints.organization` (`PATCH`, only what changed). `fields`
 * picks them: the default language and required multi-factor authentication by
 * default; `anonymize_student_profiles_when_idle` only on the Academy, whose
 * API takes it. A 422 shows on its field, the switch's under it; a 404 says
 * the organisation is not there, a 403 that the user may not change it. After
 * a change of `mfa_required` the user is loaded again, as it covers them too.
 * Nothing without the endpoint, or without `organization`.
 */
const {
  organization = undefined,
  fields = ['default_locale', 'mfa_required'],
  locked = [],
} = defineProps<{
  /** The organisation's uid, for `{organization}` in the endpoint */
  organization?: string;
  /** The settings shown and sent, in the form's own order */
  fields?: OrganizationSettingsField[];
  /** Switches shown but not to change, such as `mfa_required` of a partner, which always requires it */
  locked?: OrganizationSettingsField[];
}>();

const emit = defineEmits<{
  /** The organisation as the API answered, at the load and after a save */
  loaded: [organization: OrganizationSettings];
}>();

const FIELD_ORDER: OrganizationSettingsField[] = [
  'default_locale',
  'mfa_required',
  'anonymize_student_profiles_when_idle',
];

const { endpoints } = useCardanAuthConfig();
const { client, refreshIdentity } = useAuth();
const { t } = useI18n();
const { run, loading, errorData } = useApiAction();
const { createToast } = useToast();
const localeOptions = useDefaultLocaleOptions();

const endpoint = computed(() =>
  organizationPath(endpoints.organization, organization),
);

const shown = computed(() =>
  FIELD_ORDER.filter((field) => fields.includes(field)),
);
const changeable = computed(() =>
  shown.value.some((field) => !locked.includes(field)),
);
const shows = (field: OrganizationSettingsField) => fields.includes(field);

const current = ref<OrganizationSettings>();
const loadStatus = ref<number>();
const loadError = ref<ApiErrorData>();
/** Why there is nothing to show, for the statuses with a sentence of their own */
const refusal = computed(() => {
  if (loadStatus.value === 404) return t('organization.settings-not-found');
  if (loadStatus.value === 403) return t('organization.settings-not-allowed');
  return undefined;
});

type SwitchField = Exclude<OrganizationSettingsField, 'default_locale'>;

const SWITCHES: Record<SwitchField, { label: string; instruction: string }> = {
  mfa_required: {
    label: 'mfa.organization-required',
    instruction: 'mfa.organization-required-description',
  },
  anonymize_student_profiles_when_idle: {
    label: 'organization.anonymize',
    instruction: 'organization.anonymize-instruction',
  },
};

const switchFields = computed(() =>
  shown.value.filter((field): field is SwitchField => field in SWITCHES),
);

const values = reactive({
  default_locale: '',
  mfa_required: false,
  anonymize_student_profiles_when_idle: false,
});

function reset() {
  values.default_locale = current.value?.default_locale ?? '';
  values.mfa_required = !!current.value?.mfa_required;
  values.anonymize_student_profiles_when_idle =
    !!current.value?.anonymize_student_profiles_when_idle;
}

function take(organization: OrganizationSettings) {
  current.value = organization;
  reset();
  emit('loaded', organization);
}

async function load() {
  const url = endpoint.value;
  if (!url) return;
  try {
    const answer = await client<{ data: OrganizationSettings }>(url);
    loadStatus.value = undefined;
    loadError.value = undefined;
    take(answer.data);
  } catch (error) {
    current.value = undefined;
    loadStatus.value = responseStatus(error);
    loadError.value = extractApiError(error);
  }
}

watch(endpoint, load);
onMounted(load);

/** Loads the settings again, such as after the onboarding dialog saved them */
async function refresh() {
  errorData.value = undefined;
  await load();
}

defineExpose({ refresh });

const { errorFor, formError, firstField } = useFieldErrors(
  errorData,
  () => shown.value,
);

function changes(): Partial<OrganizationSettings> {
  const settings = current.value ?? ({} as OrganizationSettings);
  const changed: Partial<OrganizationSettings> = {};
  if (
    shows('default_locale') &&
    values.default_locale !== (settings.default_locale ?? '')
  ) {
    changed.default_locale = values.default_locale || null;
  }
  for (const field of switchFields.value) {
    if (values[field] !== !!settings[field]) changed[field] = values[field];
  }
  return changed;
}

const formRef = useTemplateRef<{ $el: HTMLFormElement }>('form');
const ids: Record<OrganizationSettingsField, string> = {
  default_locale: useId(),
  mfa_required: useId(),
  anonymize_student_profiles_when_idle: useId(),
};
const errorId = (field: OrganizationSettingsField) => `${ids[field]}-error`;

async function handleSubmit() {
  const url = endpoint.value;
  if (!url || !current.value) return;

  const body = changes();
  const saved = t('organization.settings-saved');
  // The API refuses a save without a setting: nothing changed is nothing to send
  if (!Object.keys(body).length) {
    errorData.value = undefined;
    createToast({ label: saved, color: 'green' });
    return;
  }

  const result = await run(
    () =>
      client<{ data: OrganizationSettings }>(url, { method: 'PATCH', body }),
    { success: saved },
  );
  // A failed reload of the user is no failed save
  if (result.ok && 'mfa_required' in body)
    await refreshIdentity().catch(() => {});

  if (result.ok) {
    if (result.data?.data) take(result.data.data);
    return;
  }

  const field = firstField.value as OrganizationSettingsField | undefined;
  if (!field) return;
  await nextTick();
  formRef.value?.$el
    .querySelector<HTMLElement>(`#${CSS.escape(ids[field])}`)
    ?.focus();
}
</script>

<template>
  <div v-if="endpoint" class="organization-settings">
    <Form
      v-if="current"
      ref="form"
      class="organization-settings-form"
      @submit="handleSubmit"
    >
      <Select
        v-if="shows('default_locale')"
        :id="ids.default_locale"
        v-model="values.default_locale"
        :label="$t('onboarding.default-locale')"
        :instruction="$t('onboarding.default-locale-description')"
        :options="localeOptions"
        :custom-error="errorFor('default_locale')"
        name="default_locale"
      />

      <div
        v-for="field in switchFields"
        :key="field"
        class="organization-settings-switch"
      >
        <Switch
          :id="ids[field]"
          v-model="values[field]"
          :label="$t(SWITCHES[field].label)"
          :instruction="$t(SWITCHES[field].instruction)"
          :disabled="locked.includes(field)"
          font-size="md"
          :aria-describedby="errorFor(field) ? errorId(field) : undefined"
        />
        <p
          v-if="errorFor(field)"
          :id="errorId(field)"
          class="organization-settings-error"
        >
          <Icon name="material-symbols:warning-rounded" />
          {{ errorFor(field) }}
        </p>
      </div>

      <ErrorMessage :data="formError" />

      <Button
        v-if="changeable"
        class="organization-settings-submit"
        variant="black"
        type="submit"
        :label="$t('general.save-changes')"
        icon="material-symbols:check"
        :loading
      />
    </Form>

    <ErrorMessage v-else-if="loadError && !refusal" :data="loadError" />

    <LoadingStatus
      :loading="!current && !loadError"
      :text="$t('onboarding.organization-loading')"
    >
      <Callout v-if="refusal" color="orange" :content="refusal" />
    </LoadingStatus>
  </div>
</template>

<style>
.organization-settings-form {
  --row-gap: var(--space-xl);

  max-inline-size: var(--organization-settings-form-max-width, 600px);

  > * {
    inline-size: 100%;
  }

  .organization-settings-switch {
    display: grid;
    gap: var(--space-xxs);
  }

  .organization-settings-error {
    display: flex;
    align-items: center;
    gap: var(--flow-xs);
    margin: 0;
    color: var(--color-red-text);
    font-size: var(--font-size-xs);
  }

  .organization-settings-submit {
    margin-inline-start: auto;
    max-inline-size: max-content;
    min-inline-size: 180px;
  }
}
</style>
