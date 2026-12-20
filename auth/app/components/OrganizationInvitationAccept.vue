<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';
import { useMemberLabels } from '../composables/useMemberLabels';
import { useFieldErrors } from '../composables/useFieldErrors';

/**
 * Opens and accepts an invitation without signing in, in AuthPage, for the
 * app's own page (`/invitations/[invitation].vue`). On mount it checks the
 * link (`POST` to `cardanAuth.endpoints.publicInvitationVerify`, which only
 * reads), then asks to accept; an address without an account also gives a
 * name and a password. The token travels in the JSON body only, never in an
 * address; without the `token` prop it is the `#token=` of the address, which
 * it then removes. A visitor sees the page in the invitation's language. Each
 * outcome of the accept has its own text, one it does not know a neutral one;
 * a 409 says why, by its `code`; a link that cannot be used (404) says so.
 * Nothing without the endpoints.
 */
const {
  invitation,
  token = undefined,
  nameFields = 'split',
  signInTo = '/login',
  roleLabel = undefined,
} = defineProps<{
  /** The invitation's id, for `{invitation}` in the endpoints */
  invitation: string;
  /** The token from the mail's link; the address's `#token=` without it */
  token?: string;
  /** `split`: `first_name` and `last_name` (the Academy); `single`: one `name` (All-Access) */
  nameFields?: 'split' | 'single';
  /** Where the sign-in button leads */
  signInTo?: RouteLocationRaw;
  roleLabel?: (role: string) => string | undefined;
}>();

const emit = defineEmits<{
  accepted: [acceptance: PublicInvitationAcceptance];
}>();

const KNOWN_OUTCOMES = [
  'account_created',
  'account_brought_back',
  'account_joined',
  'already_member',
];
const KNOWN_REFUSALS = [
  'other_organization',
  'account_not_eligible',
  'no_seat',
  'inviter_lost_right',
];

const route = useRoute();
const router = useRouter();
const { endpoints } = useCardanAuthConfig();
const { client, isAuthenticated } = useAuth();
const { $i18n } = useNuxtApp();
const { t } = useI18n();
const { roleText } = useMemberLabels(() => roleLabel);
const { run, loading, errorData } = useApiAction();

const verifyUrl = computed(() =>
  invitationPath(endpoints.publicInvitationVerify, invitation),
);
const acceptUrl = computed(() =>
  invitationPath(endpoints.publicInvitationAccept, invitation),
);

// Only where the page shows: with an endpoint `false` nothing is sent
const policy =
  verifyUrl.value && acceptUrl.value ? usePasswordPolicy() : undefined;
const minLength = computed(() => policy?.minLength.value ?? 0);
const maxLength = computed(() => policy?.maxLength.value);

const linkToken =
  token ?? new URLSearchParams(route.hash.slice(1)).get('token') ?? '';

type State = 'loading' | 'invalid' | 'error' | 'form' | 'refused' | 'accepted';

const state = ref<State>('loading');
const details = ref<PublicInvitation>();
const acceptance = ref<PublicInvitationAcceptance>();
const refusal = ref<string>();
const loadError = ref<ApiErrorData>();

const firstName = ref('');
const lastName = ref('');
const name = ref('');
const password = ref('');
const passwordConfirmation = ref('');
const showPassword = ref(false);
const requirementsId = useId();

/** The `code` of a JSON:API refusal: `{ errors: [{ code }] }` */
function refusalCode(error: unknown): string | undefined {
  const body = (error as { data?: { errors?: unknown } } | null)?.data;
  const [first] = Array.isArray(body?.errors) ? body.errors : [];
  const code = (first as { code?: unknown } | undefined)?.code;
  return typeof code === 'string' ? code : undefined;
}

const resultRef = useTemplateRef<HTMLElement>('result');

async function show(next: State) {
  state.value = next;
  await nextTick();
  resultRef.value?.focus();
}

async function verify() {
  const url = verifyUrl.value;
  if (!url) return;
  if (!linkToken) {
    state.value = 'invalid';
    return;
  }

  try {
    const answer = await client<{ data: PublicInvitation }>(url, {
      method: 'POST',
      body: { token: linkToken },
    });
    details.value = answer.data;
    const locale = answer.data.locale;
    const offered = $i18n.locales.value.some((item) =>
      typeof item === 'string' ? item === locale : item.code === locale,
    );
    if (!isAuthenticated.value && locale && offered) {
      await switchLocale($i18n, locale);
    }
    state.value = 'form';
  } catch (error) {
    if (responseStatus(error) === 404) {
      state.value = 'invalid';
      return;
    }
    loadError.value = extractApiError(error);
    state.value = 'error';
  }
}

onMounted(() => {
  if (!token && route.hash) {
    void router.replace({ path: route.path, query: route.query, hash: '' });
  }
  void verify();
});

const needsAccount = computed(() => !!details.value?.requires_account_details);

const accountFields = computed(() => {
  if (!needsAccount.value) return [];
  const names = nameFields === 'split' ? ['first_name', 'last_name'] : ['name'];
  return [...names, 'password', 'password_confirmation'];
});

const { errorFor, formError, firstField } = useFieldErrors(
  errorData,
  () => accountFields.value,
);

function body(): Record<string, string | undefined> {
  if (!needsAccount.value) return { token: linkToken };
  const names =
    nameFields === 'split'
      ? { first_name: firstName.value.trim(), last_name: lastName.value.trim() }
      : { name: name.value.trim() };
  return {
    token: linkToken,
    ...names,
    password: password.value,
    password_confirmation: passwordConfirmation.value,
  };
}

const formRef = useTemplateRef<{ $el: HTMLFormElement }>('form');
const errorRef = useTemplateRef<{ $el: HTMLElement }>('formError');

async function accept() {
  const url = acceptUrl.value;
  if (!url) return;

  const result = await run(() =>
    client<{ data: PublicInvitationAcceptance }>(url, {
      method: 'POST',
      body: body(),
    }),
  );

  if (result.ok) {
    acceptance.value = result.data.data;
    emit('accepted', result.data.data);
    await show('accepted');
    return;
  }

  const status = responseStatus(result.error);
  if (status === 404) {
    await show('invalid');
    return;
  }
  const code = refusalCode(result.error);
  if (status === 409 && code && KNOWN_REFUSALS.includes(code)) {
    refusal.value = code;
    await show('refused');
    return;
  }

  await nextTick();
  const field = firstField.value;
  if (field) {
    formRef.value?.$el
      .querySelector<HTMLElement>(`[name="${CSS.escape(field)}"]`)
      ?.focus();
  } else {
    errorRef.value?.$el.scrollIntoView?.({ block: 'nearest' });
  }
}

const organizationName = computed(
  () =>
    acceptance.value?.organization_name ??
    details.value?.organization_name ??
    '',
);

const outcomeText = computed(() => {
  const outcome = acceptance.value?.outcome ?? '';
  const key = KNOWN_OUTCOMES.includes(outcome) ? outcome : 'other';
  return t(`organization.invitation-outcome.${key}`, {
    organization: organizationName.value,
  });
});

const description = computed(() =>
  state.value === 'form' && details.value
    ? t('organization.invitation-description', {
        organization: details.value.organization_name,
        role: roleText(details.value.role),
      })
    : undefined,
);
</script>

<template>
  <AuthPage
    v-if="verifyUrl && acceptUrl"
    class="invitation-accept"
    :title="
      state === 'accepted'
        ? $t('organization.invitation-accepted-title')
        : $t('organization.invitation-title')
    "
    :description
  >
    <div
      v-if="state === 'loading'"
      class="invitation-accept-loading"
      role="status"
    >
      <Icon name="svg-spinners:90-ring-with-bg" />
      <span class="visuallyhidden">{{ $t('general.loading') }}</span>
    </div>

    <ErrorMessage v-else-if="state === 'error'" :data="loadError" />

    <div
      v-else-if="state !== 'form'"
      ref="result"
      class="invitation-accept-result"
      tabindex="-1"
    >
      <p v-if="state === 'accepted'" class="invitation-accept-message">
        {{ outcomeText }}
      </p>
      <Callout
        v-else-if="state === 'refused'"
        class="invitation-accept-callout"
        color="orange"
        variant="outline"
        font-size="md"
        :content="$t(`organization.invitation-refused.${refusal}`)"
      />
      <Callout
        v-else
        class="invitation-accept-callout"
        color="red"
        variant="outline"
        font-size="md"
        :content="$t('organization.invitation-invalid')"
      />

      <Button
        variant="black"
        :to="signInTo"
        :label="$t('general.sign-in')"
        icon="material-symbols:arrow-right-alt"
        icon-pos="end"
      />
    </div>

    <Form v-else ref="form" class="invitation-accept-form" @submit="accept">
      <p v-if="details && !needsAccount" class="invitation-accept-note">
        {{
          $t('organization.invitation-existing-account', {
            email: details.email,
          })
        }}
      </p>

      <template v-if="details && needsAccount">
        <Input
          :model-value="details.email"
          :label="$t('general.email')"
          name="email"
          type="email"
          autocomplete="username"
          size="lg"
          readonly
        />

        <template v-if="nameFields === 'split'">
          <Input
            v-model="firstName"
            :label="$t('general.first-name')"
            name="first_name"
            autocomplete="given-name"
            size="lg"
            :maxlength="100"
            :custom-error="errorFor('first_name')"
            required
          />

          <Input
            v-model="lastName"
            :label="$t('general.last-name')"
            name="last_name"
            autocomplete="family-name"
            size="lg"
            :maxlength="100"
            :custom-error="errorFor('last_name')"
            required
          />
        </template>

        <Input
          v-else
          v-model="name"
          :label="$t('general.name')"
          name="name"
          autocomplete="name"
          size="lg"
          :maxlength="255"
          :custom-error="errorFor('name')"
          required
        />

        <div class="password-new-field">
          <Input
            v-model="password"
            :label="$t('password.heading')"
            name="password"
            :type="showPassword ? 'text' : 'password'"
            autocomplete="new-password"
            size="lg"
            :minlength="minLength"
            :maxlength="maxLength"
            :error-message="
              password
                ? $t('password.requirements.length', minLength)
                : undefined
            "
            :custom-error="errorFor('password')"
            :aria-describedby="requirementsId"
            required
          />

          <PasswordRequirements :id="requirementsId" :password="password" />
        </div>

        <div class="password-input-wrapper">
          <Input
            v-model="passwordConfirmation"
            :label="$t('password.confirm')"
            name="password_confirmation"
            :type="showPassword ? 'text' : 'password'"
            autocomplete="new-password"
            size="lg"
            :custom-error="errorFor('password_confirmation')"
            required
          />

          <PasswordReveal v-model="showPassword" />
        </div>
      </template>

      <Button
        variant="black"
        size="lg"
        type="submit"
        :label="$t('organization.invitation-accept')"
        icon="material-symbols:arrow-right-alt"
        icon-pos="end"
        :loading
      />

      <ErrorMessage ref="formError" :data="formError" />
    </Form>
  </AuthPage>
</template>

<style>
.invitation-accept {
  .invitation-accept-note {
    margin-block: 0;
    color: var(--color-grey-text);
  }

  .invitation-accept-loading {
    display: grid;
    justify-items: center;
    padding-block: var(--space-xxl);
    font-size: var(--font-size-xxl);
  }

  .invitation-accept-result {
    display: grid;
    gap: var(--space-xl);
    margin-block-start: var(--space-xl);
    /* Focused by script only; a ring in forced-colors mode still, as on AuthPage */
    outline: 1px solid transparent;
  }

  .invitation-accept-message {
    margin-block: 0;
  }

  /* On the beige frame: the card color, as PasswordForgotForm's message;
     inside the result, so it outranks the outline variant in any CSS order */
  .invitation-accept-result .invitation-accept-callout {
    padding: var(--space-sm) var(--space-md);
    border-color: transparent;
    background-color: var(--color-card-bg);
  }
}
</style>
