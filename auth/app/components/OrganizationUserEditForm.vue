<script setup lang="ts">
import { useFieldErrors } from '../composables/useFieldErrors';
import { useMemberLabels } from '../composables/useMemberLabels';

/**
 * Edits one member of an organisation (`v-model`), saved with `method` to
 * `cardanAuth.endpoints.users` + `/{uid}`; the answer's `data` becomes the
 * model, a toast confirms. `fields` picks what a manager may change: the
 * Academy's address, name in two parts, roles and language by default,
 * All-Access's `['name', 'roles']`. Only those fields are sent. Roles go as a
 * list: one chosen from `roles`, or several with `multiple-roles`; a member
 * with a role the list does not offer sees their roles read-only, and they
 * are not sent. A 422 shows on its field. Nothing without the endpoint, or
 * without `organization` for an endpoint with `{organization}`.
 */
const member = defineModel<OrganizationMember>({ required: true });

const {
  organization = undefined,
  fields = ['email', 'first_name', 'last_name', 'roles', 'preferred_locale'],
  roles = ['student', 'manager'],
  multipleRoles = false,
  method = 'PUT',
  roleLabel = undefined,
  roleInstruction = undefined,
} = defineProps<{
  /** The organisation's uid, for an endpoint with `{organization}` */
  organization?: string;
  /** The fields shown and sent, in the form's own order */
  fields?: OrganizationUserField[];
  /** The roles to choose from */
  roles?: string[];
  /** Checkboxes for a list of at least one role; one role (radio buttons) by default */
  multipleRoles?: boolean;
  method?: 'PUT' | 'PATCH';
  /** A role's label; `undefined` leaves it to the layer's `organization.roles.<role>` */
  roleLabel?: (role: string) => string | undefined;
  /** A role's explanation, under its radio and its description (one role only); `undefined` shows none */
  roleInstruction?: (role: string) => string | undefined;
}>();

defineSlots<{
  /** More fields, before the save button */
  default?: (props: {
    errorFor: (field: string) => string | undefined;
  }) => unknown;
}>();

const emit = defineEmits<{
  /** The member as the API answered */
  saved: [member: OrganizationMember];
}>();

const FIELD_ORDER: OrganizationUserField[] = [
  'email',
  'first_name',
  'last_name',
  'name',
  'roles',
  'preferred_locale',
];

const { endpoints } = useCardanAuthConfig();
const { client } = useAuth();
const { t, locales } = useI18n();
const { run, loading, errorData } = useApiAction();
const { roleText, roleColor, languageName } = useMemberLabels(() => roleLabel);

const endpoint = computed(() =>
  memberPath(
    endpoints.users,
    organization,
    member.value.uid ?? member.value.id,
  ),
);

const shown = computed(() =>
  FIELD_ORDER.filter((field) => fields.includes(field)),
);
const shows = (field: OrganizationUserField) => fields.includes(field);

const rolesOf = (user: OrganizationMember) =>
  user.roles ?? (user.role ? [user.role] : []);

const values = reactive({
  email: '',
  firstName: '',
  lastName: '',
  name: '',
  role: '',
  roles: [] as (string | number)[],
  locale: '',
});

function reset() {
  const user = member.value;
  const current = rolesOf(user);
  values.email = user.email ?? '';
  values.firstName = user.first_name ?? '';
  values.lastName = user.last_name ?? '';
  values.name = user.name ?? '';
  values.role = current.find((role) => roles.includes(role)) ?? '';
  values.roles = current.filter((role) => roles.includes(role));
  values.locale = user.preferred_locale ?? '';
}

reset();
watch(member, reset);

/** Only roles this form offers: any other is the API's to change */
const canEditRoles = computed(() => {
  const current = rolesOf(member.value);
  return !current.length || current.every((role) => roles.includes(role));
});

const roleOptions = computed(() =>
  roles.map((value) => ({
    value,
    label: roleText(value),
    instruction: roleInstruction?.(value),
  })),
);

const localeOptions = computed(() =>
  locales.value.map(({ code }) => ({
    value: code,
    label: languageName(code),
    lang: code,
  })),
);

const { errorFor, formError, firstField } = useFieldErrors(
  errorData,
  () => shown.value,
);

function body(): Record<string, unknown> {
  const user = member.value;
  const sent: Record<string, unknown> = {};
  if (shows('email')) sent.email = values.email.trim();
  // A part of the name the account never had stays out when left empty (a
  // one-word name from before the split); a cleared one is sent
  const firstName = values.firstName.trim();
  if (shows('first_name') && (firstName || user.first_name)) {
    sent.first_name = firstName;
  }
  const lastName = values.lastName.trim();
  if (shows('last_name') && (lastName || user.last_name)) {
    sent.last_name = lastName;
  }
  if (shows('name')) sent.name = values.name.trim();
  if (shows('roles') && canEditRoles.value) {
    sent.roles = multipleRoles ? [...values.roles] : [values.role];
  }
  if (shows('preferred_locale') && values.locale) {
    sent.preferred_locale = values.locale;
  }
  return sent;
}

const formRef = useTemplateRef<{ $el: HTMLFormElement }>('form');
const rolesId = useId();

async function focusFieldError() {
  const field = firstField.value;
  if (!field) return;
  await nextTick();
  formRef.value?.$el
    .querySelector<HTMLElement>(`[name="${CSS.escape(field)}"]`)
    ?.focus();
}

async function handleSubmit() {
  const url = endpoint.value;
  if (!url) return;

  const result = await run(
    () => client<{ data?: OrganizationMember }>(url, { method, body: body() }),
    { success: t('organization.user-updated') },
  );
  if (!result.ok) {
    await focusFieldError();
    return;
  }

  const saved = result.data?.data;
  if (saved) {
    member.value = saved;
    emit('saved', saved);
  }
}
</script>

<template>
  <Form
    v-if="endpoint"
    ref="form"
    class="organization-user-form"
    @submit="handleSubmit"
  >
    <Input
      v-if="shows('email')"
      v-model="values.email"
      :label="$t('general.email')"
      name="email"
      type="email"
      autocomplete="off"
      size="lg"
      :custom-error="errorFor('email')"
      required
    />

    <Input
      v-if="shows('first_name')"
      v-model="values.firstName"
      :label="$t('general.first-name')"
      name="first_name"
      autocomplete="off"
      size="lg"
      :maxlength="100"
      :required="!!member.first_name"
      :custom-error="errorFor('first_name')"
      class="organization-user-form-half"
    />

    <Input
      v-if="shows('last_name')"
      v-model="values.lastName"
      :label="$t('general.last-name')"
      name="last_name"
      autocomplete="off"
      size="lg"
      :maxlength="100"
      :required="!!member.last_name"
      :custom-error="errorFor('last_name')"
      class="organization-user-form-half"
    />

    <Input
      v-if="shows('name')"
      v-model="values.name"
      :label="$t('general.name')"
      name="name"
      autocomplete="off"
      size="lg"
      :maxlength="255"
      :custom-error="errorFor('name')"
      required
    />

    <template v-if="shows('roles')">
      <template v-if="canEditRoles">
        <CheckboxGroup
          v-if="multipleRoles"
          v-model="values.roles"
          name="roles"
          :label="$t('organization.role')"
          :options="roleOptions"
          :custom-error="errorFor('roles')"
          required
        />

        <RadioGroup
          v-else
          v-model="values.role"
          name="roles"
          :label="$t('organization.role')"
          :options="roleOptions"
          instruction-key="instruction"
          :custom-error="errorFor('roles')"
          required
        />
      </template>

      <div v-else class="organization-user-form-roles">
        <span :id="rolesId" class="organization-user-form-roles-label">
          {{ $t('organization.role') }}
        </span>
        <ul
          class="organization-user-form-chips"
          :aria-labelledby="rolesId"
          :aria-describedby="`${rolesId}-fixed`"
        >
          <li v-for="role in rolesOf(member)" :key="role">
            <Chip :color="roleColor(role)" :label="roleText(role)" />
          </li>
        </ul>
        <p :id="`${rolesId}-fixed`" class="organization-user-form-fixed">
          {{ $t('organization.user-roles-fixed') }}
        </p>
      </div>
    </template>

    <Select
      v-if="shows('preferred_locale')"
      v-model="values.locale"
      :label="$t('general.language')"
      :instruction="$t('organization.user-locale-instruction')"
      :options="localeOptions"
      name="preferred_locale"
      size="lg"
      :custom-error="errorFor('preferred_locale')"
      :required="!!member.preferred_locale"
    />

    <slot :error-for="errorFor" />

    <ErrorMessage :data="formError" />

    <Button
      class="organization-user-form-submit"
      variant="black"
      type="submit"
      :label="$t('general.save-changes')"
      icon="material-symbols:check"
      :loading
    />
  </Form>
</template>

<style>
.organization-user-form {
  max-inline-size: var(--organization-user-form-max-width, 600px);

  .organization-user-form-half {
    --form-col-width: var(--form-col-width-50);
  }

  .organization-user-form-roles {
    display: grid;
    gap: var(--space-xs);
  }

  .organization-user-form-roles-label {
    font-weight: var(--font-weight-semibold);
  }

  .organization-user-form-chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-xxs);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .organization-user-form-fixed {
    margin: 0;
    color: var(--color-grey-text);
    font-size: var(--font-size-sm);
  }

  .organization-user-form-submit {
    margin-inline-start: auto;
    max-inline-size: max-content;
    min-inline-size: 180px;
  }
}
</style>
