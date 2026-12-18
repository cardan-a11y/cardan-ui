<script setup lang="ts">
import { useMemberLabels } from '../composables/useMemberLabels';

/**
 * Invites up to 50 addresses at once with one role and the invitation's
 * language: `POST` of `{ emails, role, locale }` to
 * `cardanAuth.endpoints.invitations`. Opened with
 * `useDialog('auth:organization-invite').open()`. Addresses the API refuses
 * stay in the field, listed with its reason, and the dialog stays open; once
 * all are sent it closes with a toast. Nothing without the endpoint, or
 * without `organization` for an endpoint with `{organization}`.
 */
const {
  organization = undefined,
  roles = ['student', 'manager'],
  defaultLocale = undefined,
  roleLabel = undefined,
  roleInstruction = undefined,
} = defineProps<{
  /** The organisation's uid, for an endpoint with `{organization}` */
  organization?: string;
  /** The roles to choose from, the first chosen at the start */
  roles?: string[];
  /** The invitation's language at the start (`nl`, `en`); the app's language without it */
  defaultLocale?: string | null;
  /** A role's label; `undefined` leaves it to the layer's `organization.roles.<role>` */
  roleLabel?: (role: string) => string | undefined;
  /** A role's explanation, under its radio and its description; `undefined` shows none */
  roleInstruction?: (role: string) => string | undefined;
}>();

defineSlots<{
  /** Above the form, such as the seats left */
  default?: () => unknown;
}>();

const emit = defineEmits<{
  /** Invitations were sent: all, or some of the addresses */
  invited: [invitations: MemberInvitation[]];
}>();

const MAX_EMAILS = 50;
const LOCALES = ['nl', 'en'];

const { endpoints } = useCardanAuthConfig();
const { client } = useAuth();
const { dialogRef, isOpen, close } = useLayerDialog('auth:organization-invite');
const { run, loading, errorData } = useApiAction();
const { createToast } = useToast();
const { t, locale: appLocale } = useI18n();
const { roleText, languageName } = useMemberLabels(() => roleLabel);

const endpoint = computed(() =>
  organizationPath(endpoints.invitations, organization),
);
const invitationsChanged = useState('cardan-auth:invitations-changed', () => 0);

const emailsText = ref('');
const role = ref('');
const locale = ref('');
const checkError = ref<string>();
const sent = ref<string[]>([]);
const refused = ref<MemberInvitationRefusal[]>([]);
const invitedCount = ref(0);

function startLocale() {
  if (defaultLocale && LOCALES.includes(defaultLocale)) return defaultLocale;
  return LOCALES.includes(appLocale.value) ? appLocale.value : LOCALES[0]!;
}

function reset() {
  emailsText.value = '';
  role.value = roles[0] ?? '';
  locale.value = startLocale();
  checkError.value = undefined;
  sent.value = [];
  refused.value = [];
  invitedCount.value = 0;
  errorData.value = undefined;
}

reset();
watch(isOpen, (open) => open && reset());

const roleOptions = computed(() =>
  roles.map((value) => ({
    value,
    label: roleText(value),
    instruction: roleInstruction?.(value),
  })),
);

const localeOptions = computed(() =>
  LOCALES.map((value) => ({ value, label: languageName(value), lang: value })),
);

/** The addresses in the field, each once */
function emailsIn(text: string): string[] {
  const seen = new Set<string>();
  return text
    .split(/[\s,;]+/)
    .filter(Boolean)
    .filter((email) => {
      const key = email.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function check(emails: string[]): string | undefined {
  if (emails.length > MAX_EMAILS) {
    return t('organization.emails-too-many', {
      max: MAX_EMAILS,
      count: emails.length,
    });
  }
  const invalid = emails.filter((email) => !EMAIL.test(email));
  if (invalid.length) {
    return t('organization.emails-invalid', { emails: invalid.join(', ') });
  }
  return undefined;
}

const serverErrors = computed(() => errorData.value?.errors ?? {});

/** `emails.<n>` errors, each with its address */
const emailsError = computed(() => {
  if (checkError.value) return checkError.value;
  const messages = Object.entries(serverErrors.value)
    .filter(([key]) => /^emails(\.\d+)?$/.test(key))
    .map(([key, [message]]) => {
      const email = sent.value[Number(key.split('.')[1])];
      return email && key !== 'emails' ? `${email}: ${message}` : message;
    });
  return messages.length ? messages.join(' ') : undefined;
});

const roleError = computed(() => serverErrors.value.role?.[0]);
const localeError = computed(() => serverErrors.value.locale?.[0]);

/** What no field shows: ErrorMessage's */
const formError = computed<ApiErrorData | null>(() => {
  const data = errorData.value;
  if (!data) return null;
  if (!data.errors) return data;
  const rest = Object.fromEntries(
    Object.entries(data.errors).filter(
      ([key]) => !/^(emails(\.\d+)?|role|locale)$/.test(key),
    ),
  );
  return Object.keys(rest).length ? { ...data, errors: rest } : null;
});

const formRef = useTemplateRef<{ $el: HTMLFormElement }>('form');
const refusedRef = useTemplateRef<{ $el: HTMLElement }>('refused');

async function focusEmails() {
  await nextTick();
  formRef.value?.$el.querySelector<HTMLElement>('[name="emails"]')?.focus();
}

function sentToast(invitations: MemberInvitation[]) {
  const [first] = invitations;
  return invitations.length === 1 && first
    ? t('organization.invitation-sent', { email: first.email })
    : t('organization.invitations-sent', invitations.length);
}

async function handleSubmit() {
  const url = endpoint.value;
  if (!url) return;

  const emails = emailsIn(emailsText.value);
  checkError.value = check(emails);
  if (checkError.value) {
    await focusEmails();
    return;
  }

  sent.value = emails;
  refused.value = [];
  const result = await run(() =>
    client<MemberInvitationAnswer>(url, {
      method: 'POST',
      body: { emails, role: role.value, locale: locale.value },
    }),
  );

  if (!result.ok) {
    if (emailsError.value) await focusEmails();
    return;
  }

  const invited = result.data?.data ?? [];
  if (invited.length) {
    invitationsChanged.value++;
    emit('invited', invited);
  }

  refused.value = result.data?.meta?.refused ?? [];
  if (refused.value.length) {
    invitedCount.value = invited.length;
    emailsText.value = refused.value.map(({ email }) => email).join('\n');
    await nextTick();
    refusedRef.value?.$el.focus();
    return;
  }

  await close();
  createToast({ label: sentToast(invited), color: 'green' });
}
</script>

<template>
  <Dialog
    v-if="endpoint"
    ref="dialogRef"
    class="organization-invite-dialog"
    :label="$t('organization.invite')"
    :click-outside="false"
  >
    <slot />

    <Callout
      v-if="refused.length"
      ref="refused"
      class="organization-invite-refused"
      color="orange"
      tabindex="-1"
    >
      <p v-if="invitedCount" class="organization-invite-refused-text">
        {{ $t('organization.invitations-sent', invitedCount) }}
      </p>
      <p class="organization-invite-refused-text">
        {{ $t('organization.invite-refused') }}
      </p>
      <ul class="organization-invite-refused-list">
        <li v-for="refusal in refused" :key="refusal.index">
          {{ refusal.email }}: {{ refusal.detail }}
        </li>
      </ul>
    </Callout>

    <Form ref="form" class="organization-invite-form" @submit="handleSubmit">
      <Textarea
        v-model="emailsText"
        name="emails"
        :label="$t('organization.emails')"
        :instruction="
          $t('organization.emails-instruction', { max: MAX_EMAILS })
        "
        :custom-error="emailsError"
        autocomplete="off"
        spellcheck="false"
        required
      />

      <RadioGroup
        v-model="role"
        name="role"
        :label="$t('organization.role')"
        :options="roleOptions"
        instruction-key="instruction"
        :custom-error="roleError"
        required
      />

      <Select
        v-model="locale"
        name="locale"
        :label="$t('organization.locale')"
        :instruction="$t('organization.locale-instruction')"
        :options="localeOptions"
        :custom-error="localeError"
        required
      />

      <ErrorMessage :data="formError" />

      <div class="organization-invite-buttons">
        <Button
          variant="ghost"
          :label="$t('general.cancel')"
          @click="close()"
        />
        <Button
          variant="black"
          type="submit"
          icon="material-symbols:send-outline-rounded"
          :label="$t('organization.send')"
          :loading
        />
      </div>
    </Form>
  </Dialog>
</template>

<style>
.organization-invite-dialog {
  --dialog-max-width: 36rem;

  .organization-invite-refused {
    margin-block-end: var(--space-xl);
    /* Focused by script only; a ring in forced-colors mode still, as on AuthPage */
    outline: 1px solid transparent;
  }

  .organization-invite-refused-text {
    margin-block: 0 var(--flow-md);
  }

  .organization-invite-refused-list {
    margin: 0;
    padding-inline-start: var(--space-lg);
  }

  .organization-invite-form {
    --row-gap: var(--space-xl);

    > * {
      inline-size: 100%;
    }
  }

  .organization-invite-buttons {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--space-sm);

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
