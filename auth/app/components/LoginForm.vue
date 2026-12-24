<script setup lang="ts">
/**
 * Email and password sign-in through nuxt-auth-sanctum, on to the challenge
 * when a second factor is due. The page around it is the login page's. With
 * the `signIn*` endpoints of `cardanAuth` set it signs in in steps: the
 * address first, then the password or the first-time link.
 */
defineOptions({ inheritAttrs: false });

const {
  showPasswordToggle = true,
  divider = false,
  remember = false,
  errorPosition = 'above-submit',
  size = 'lg',
  autofocus = true,
  shake = true,
  twoFactorPath = '/two-factor-authentication',
  loadingDelay = 0,
} = defineProps<{
  /** Reveal-password button beside the password field. */
  showPasswordToggle?: boolean;
  /** Rule between the fields and the submit button. */
  divider?: boolean;
  /** Offer a "Remember me" checkbox, unticked: sends `remember: true` when ticked. */
  remember?: boolean;
  errorPosition?: LoginErrorPosition;
  size?: InputSize;
  /** Focus the first field on a fresh load. A new step takes focus regardless. */
  autofocus?: boolean;
  /** Shake the fields when the credentials are rejected. */
  shake?: boolean;
  /** Route to send the user to when a second factor is required. */
  twoFactorPath?: string;
  /**
   * Hold the submit button in its loading state this many milliseconds after
   * a sign-in that navigates on, while the page transition plays.
   */
  loadingDelay?: number;
}>();

/** The address, bindable to share it with another form (`useLoginEmail()`). */
const email = defineModel<string>('email', { default: '' });

const { loginWithoutRedirect, completeSignIn, isIdentityUnknown } = useAuth();
const steps = useSignInSteps();

const password = ref('');
const showPassword = ref(false);
const rememberMe = ref(false);
const submitting = ref(false);
const shaking = ref(false);
const error = ref<ApiErrorData | null>(null);
/** The step call under way, for its button */
const busy = ref<'email' | 'link' | 'password-step' | 'restart' | null>(null);

const emailInput = useTemplateRef<InputComponent>('email-input');
const passwordInput = useTemplateRef<InputComponent>('password-input');
const autofillPassword = useTemplateRef<HTMLInputElement>('autofill-password');
const stepHeading = useTemplateRef<HTMLElement>('step-heading');

/** `single` for the one-step sign-in; `null` while the steps' state loads. */
const step = computed(() =>
  steps.enabled.value ? (steps.state.value?.step ?? null) : 'single',
);

const shakeStyle = computed(() =>
  shake && shaking.value ? 'animation: var(--animation-shake)' : undefined,
);

/** Signs in with the credentials; false when the API refused them. */
async function signIn(credentials: { email: string; password: string }) {
  const route = useRoute();

  shaking.value = false;
  error.value = null;
  submitting.value = true;
  let navigating = false;

  try {
    const response = await loginWithoutRedirect({
      ...credentials,
      ...(remember && rememberMe.value ? { remember: true } : {}),
    });

    if (response?.two_factor) {
      emit('twoFactor');

      navigating = true;
      await navigateTo({
        path: twoFactorPath,
        query: { redirect: route.query.redirect },
      });
      return true;
    }

    const target = await completeSignIn(route);
    if (!isIdentityUnknown.value) emit('success');

    if (target !== false) {
      navigating = true;
      await navigateTo(target);
    }
    return true;
  } catch (e) {
    error.value = extractApiError(e);
    shaking.value = true;
    emit('error', error.value);
    return false;
  } finally {
    if (navigating && loadingDelay > 0) {
      setTimeout(() => {
        submitting.value = false;
      }, loadingDelay);
    } else {
      submitting.value = false;
    }
  }
}

async function runStep(
  action: NonNullable<typeof busy.value>,
  call: () => Promise<void>,
) {
  error.value = null;
  busy.value = action;

  try {
    await call();
  } catch (e) {
    error.value = extractApiError(e);
    emit('error', error.value);
  } finally {
    busy.value = null;
  }
}

async function submitEmailStep() {
  // A password manager that filled the hidden password signs in at once
  const filled = autofillPassword.value?.value;
  if (filled) {
    if (await signIn({ email: email.value, password: filled })) return;
    autofillPassword.value!.value = '';
    return;
  }

  await runStep('email', () => steps.submitEmail(email.value));
}

function restart() {
  password.value = '';
  return runStep('restart', steps.restart);
}

watch(
  () => steps.state.value?.email,
  (address) => {
    if (address) email.value = address;
  },
);

// Each new step takes focus, as its control is gone; the first only with
// `autofocus` on a fresh load, not when the page frame took it after a navigation
watch(step, async (current, previous) => {
  if (current === null || current === 'single') return;
  await nextTick();

  if (previous === null) {
    if (!autofocus) return;
    const active = document.activeElement;
    if (active && active !== document.body) return;
  }

  if (current === 'email') emailInput.value?.focusElement();
  else if (current === 'password') passwordInput.value?.focusElement();
  else stepHeading.value?.focus();
});

onMounted(() => {
  if (!steps.enabled.value) return;
  void runStep('email', steps.load).then(() => {
    // Without an answer the address is where every sign-in starts
    steps.state.value ??= { step: 'email', email: null, sent_to: null };
  });
});

const emit = defineEmits<{
  /** Credentials accepted and the sign-in completed (`completeSignIn()`), before it navigates on; not on the way to `/unreachable`. */
  success: [];
  /** Credentials accepted, but a second factor is required. */
  twoFactor: [];
  error: [error: ApiErrorData | null];
}>();

defineExpose({ submitting, error });
</script>

<template>
  <Form
    v-if="step === 'email'"
    v-bind="$attrs"
    class="login-form"
    @submit="submitEmailStep"
  >
    <Input
      ref="email-input"
      v-model="email"
      required
      type="email"
      name="email"
      autocomplete="username"
      :size="size"
      :label="$t('general.email')"
      :instruction="$t('sign-in.email-instructions')"
      :style="shakeStyle"
    />

    <!-- For a password manager that fills both: the API takes them in any step -->
    <input
      ref="autofill-password"
      class="login-form-autofill"
      type="password"
      name="password"
      autocomplete="current-password"
      tabindex="-1"
      aria-hidden="true"
    />

    <template v-if="errorPosition === 'above-submit'">
      <slot name="error" :error="error">
        <ErrorMessage :data="error" />
      </slot>
    </template>

    <Divider v-if="divider" />

    <Button
      type="submit"
      icon-pos="end"
      icon="material-symbols:arrow-right-alt"
      :loading="busy === 'email' || submitting"
      variant="black"
      size="lg"
      :label="$t('general.next')"
    />

    <template v-if="errorPosition === 'below-submit'">
      <slot name="error" :error="error">
        <ErrorMessage :data="error" />
      </slot>
    </template>

    <slot name="footer" />
  </Form>

  <Form
    v-else-if="step === 'first_time'"
    v-bind="$attrs"
    class="login-form"
    @submit="runStep('link', steps.sendFirstTimeLink)"
  >
    <h2 ref="step-heading" class="login-form-heading" tabindex="-1">
      {{ $t('sign-in.first-time-heading') }}
    </h2>

    <p>
      {{ $t('sign-in.first-time-body', { email: steps.state.value?.email }) }}
    </p>

    <p class="login-form-status" role="status">
      <!-- Empty while sending, so a second link is announced again -->
      <template v-if="steps.state.value?.sent_to && busy !== 'link'">
        {{ $t('sign-in.link-sent', { email: steps.state.value.sent_to }) }}
      </template>
    </p>

    <template v-if="errorPosition === 'above-submit'">
      <slot name="error" :error="error">
        <ErrorMessage :data="error" />
      </slot>
    </template>

    <Button
      type="submit"
      :loading="busy === 'link'"
      variant="black"
      size="lg"
      :label="
        steps.state.value?.sent_to
          ? $t('sign-in.send-link-again')
          : $t('sign-in.send-link')
      "
    />

    <Button
      variant="ghost"
      :loading="busy === 'password-step'"
      :label="$t('sign-in.have-password')"
      @click="runStep('password-step', steps.toPasswordStep)"
    />

    <template v-if="errorPosition === 'below-submit'">
      <slot name="error" :error="error">
        <ErrorMessage :data="error" />
      </slot>
    </template>

    <Button
      variant="link"
      :loading="busy === 'restart'"
      :label="$t('sign-in.other-address')"
      class="login-form-other-address"
      @click="restart"
    />

    <slot name="footer" />
  </Form>

  <Form
    v-else-if="step === 'single' || step === 'password'"
    v-bind="$attrs"
    class="login-form"
    @submit="signIn({ email, password })"
  >
    <h2 v-if="step === 'password'" class="login-form-heading">
      {{ $t('sign-in.password-heading') }}
    </h2>

    <Input
      v-model="email"
      :autofocus="step === 'single' && autofocus"
      :readonly="step === 'password'"
      :required="step !== 'password'"
      type="email"
      name="email"
      autocomplete="username"
      :size="size"
      :label="$t('general.email')"
      :style="shakeStyle"
    />

    <div class="password-input-wrapper" :style="shakeStyle">
      <Input
        ref="password-input"
        v-model="password"
        required
        :type="showPassword ? 'text' : 'password'"
        :label="$t('password.heading')"
        name="password"
        autocomplete="current-password"
        :size="size"
      />

      <PasswordReveal
        v-if="showPasswordToggle"
        v-model="showPassword"
        :size="size"
      />
    </div>

    <Checkbox
      v-if="remember"
      v-model="rememberMe"
      name="remember"
      :label="$t('auth.remember-me')"
    />

    <template v-if="errorPosition === 'above-submit'">
      <slot name="error" :error="error">
        <ErrorMessage :data="error" />
      </slot>
    </template>

    <Divider v-if="divider" />

    <Button
      type="submit"
      icon-pos="end"
      icon="material-symbols:arrow-right-alt"
      :loading="submitting"
      variant="black"
      size="lg"
      :label="$t('general.sign-in')"
    />

    <template v-if="errorPosition === 'below-submit'">
      <slot name="error" :error="error">
        <ErrorMessage :data="error" />
      </slot>
    </template>

    <Button
      v-if="step === 'password'"
      variant="link"
      :loading="busy === 'restart'"
      :label="$t('sign-in.other-address')"
      class="login-form-other-address"
      @click="restart"
    />

    <slot name="footer" />
  </Form>

  <LoadingStatus
    v-if="steps.enabled.value"
    class="login-form-loading"
    :loading="step === null"
  />
</template>

<style>
.login-form-loading {
  max-inline-size: 21rem;
  margin-inline: auto;
  color: var(--color-grey-text);
}

.login-form {
  max-width: 21rem;
  margin-inline: auto;

  .login-form-heading {
    margin-block: 0;
    font-size: var(--font-size-xl);
    /* Focused by script only; a ring in forced-colors mode still, as on AuthPage */
    outline: 1px solid transparent;
  }

  .login-form-status:empty {
    margin-block: 0;
  }

  /* Not `hidden` or `display: none`: a password manager fills only a rendered field */
  .login-form-autofill {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    opacity: 0;
    pointer-events: none;
  }

  /* The form places its error itself, whatever an app gives the box elsewhere */
  .error-message {
    margin-block-start: 0;
    min-width: 100%;
    max-width: none;
  }

  .login-form-other-address {
    justify-content: center;
  }

  &.show-invalid:has(:invalid) .button[type='button'] {
    align-self: center;
  }

  .button {
    &[type='submit'] {
      --button-font-size: var(--font-size-md);
      margin-block-start: var(--space-xxs);
      flex-basis: 100%;
    }
  }
}

:root {
  --animation-shake: cardan-auth-shake var(--duration-lg) both;
}

@keyframes cardan-auth-shake {
  0% {
    translate: -10px 0;
  }
  16% {
    translate: 9px 0;
  }
  33% {
    translate: -6px 0;
  }
  50% {
    translate: 5px 0;
  }
  66% {
    translate: -2px 0;
  }
  83% {
    translate: 1px 0;
  }
  100% {
    translate: 0px 0;
  }
}
</style>
