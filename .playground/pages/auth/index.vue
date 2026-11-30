<script setup lang="ts">
useHead({ title: 'Auth UI' });

const { open: openLogoutDialog } = useLogoutDialog();

const { client, isAuthenticated, user } = useAuth();
const { t } = useI18n();

// All-Access serves these from `GET /api/v1/job-functions`, with descriptions
const allAccessJobFunctions = computed<JobFunctionOption[]>(() => [
  {
    value: 'accessibility_specialist',
    label: t('profile.job-functions.accessibility_specialist'),
    description: 'Tests and advises on digital accessibility.',
  },
  {
    value: 'developer',
    label: t('profile.job-functions.developer'),
    description: 'Builds websites and apps.',
  },
  {
    value: 'director_or_executive',
    label: t('profile.job-functions.director_or_executive'),
    description: 'Leads an organization or a department.',
  },
  { value: 'other', label: t('profile.job-functions.other') },
]);

const auditorImage = computed(
  () => (user.value?.data as { image?: string | null } | undefined)?.image,
);
const { run, loading: endingSession } = useApiAction();

// The warning reads the new end on the next page load, as after a real pause
async function endSessionIn(seconds: number) {
  const result = await run(
    () => client('/api/demo/session-ends', { method: 'POST', body: { seconds } }),
    { errorToast: true },
  );
  if (result.ok) reloadNuxtApp({ force: true });
}
</script>

<template>
  <div class="demo-page auth-demo">
    <p class="demo-eyebrow">Auth</p>
    <h1>Auth UI</h1>
    <p class="demo-lead">
      Cardan Auth UI is a separate layer in the <code>auth/</code> directory,
      with the sign-in and MFA forms for apps backed by Laravel Fortify.
      Projects extend it next to Cardan UI; see <code>auth/README.md</code>.
    </p>

    <section class="demo-section" aria-labelledby="auth-mfa">
      <h2 id="auth-mfa">MFA dialogs</h2>
      <p class="demo-hint">
        Enabling and disabling MFA and new recovery codes, each in a dialog that
        <code>useMfaDialog()</code> opens.
      </p>

      <Card>
        <MfaDemo />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="auth-pages">
      <h2 id="auth-pages">Pages</h2>
      <p class="demo-hint">
        The layer’s own pages, as an app gets them, on mock Fortify endpoints of
        this playground. Any password signs in and continues to the sign-in
        challenge, except <code>wrong</code>, which shows the error; the reset
        token <code>wrong</code> does the same. In steps, an address that starts
        with <code>first</code> gets the first-time step and one with
        <code>busy</code> the limit on attempts; the choice stays until the
        other link.
      </p>

      <Card>
        <ul class="a11y-list">
          <li><NuxtLink to="/login">Login</NuxtLink></li>
          <li>
            <NuxtLink :to="{ path: '/login', query: { steps: 'on' } }">
              Login in steps
            </NuxtLink>
          </li>
          <li>
            <NuxtLink :to="{ path: '/login', query: { steps: 'off' } }">
              Login in one step
            </NuxtLink>
          </li>
          <li><NuxtLink to="/forgot-password">Forgot password</NuxtLink></li>
          <li>
            <NuxtLink
              :to="{
                path: '/reset-password',
                query: { token: 'demo', email: 'demo@example.com' },
              }"
            >
              Reset password
            </NuxtLink>
          </li>
          <li>
            <NuxtLink
              :to="{
                path: '/reset-password/demo',
                query: { first_password: '1' },
              }"
            >
              Set a first password
            </NuxtLink>
          </li>
          <li>
            <NuxtLink to="/two-factor-authentication">
              Sign-in challenge
            </NuxtLink>
          </li>
          <li><NuxtLink to="/mfa-setup">MFA setup</NuxtLink></li>
        </ul>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="auth-password">
      <h2 id="auth-password">Password update form</h2>
      <p class="demo-hint">
        Changes the password while signed in, for an account settings page. Its
        requirements box stands out on a card or in a dialog as well as on the
        page. Sign in first: for a visitor the mock API answers 401.
      </p>

      <Card class="auth-demo-form">
        <PasswordUpdateForm />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="auth-profile">
      <h2 id="auth-profile">Profile form</h2>
      <p class="demo-hint">
        <code>ProfileForm</code> saves the signed-in user's profile to
        <code>cardanAuth.endpoints.profile</code> with
        <code>profileMethod</code>: JSON, or a multipart <code>POST</code> with
        <code>_method</code> when a picture goes along. This one is the
        Academy's: the default fields plus job function, bio and theme. Sign in
        first: for a visitor the mock API answers 401. Type
        <code>wrong</code> in a text field to see the API refuse it on that
        field.
      </p>

      <Card class="auth-demo-profile">
        <ProfileForm
          :fields="[
            'avatar',
            'name',
            'email',
            'jobFunction',
            'description',
            'language',
            'theme',
          ]"
        />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="auth-profile-all-access">
      <h2 id="auth-profile-all-access">Profile form: All-Access</h2>
      <p class="demo-hint">
        All ten fields, with the job functions and their descriptions as the
        All-Access API serves them. All-Access sets
        <code>profileMethod: 'PATCH'</code>; the playground's config is the
        Academy's, so this form sends <code>PUT</code> to the same mock.
      </p>

      <Card class="auth-demo-profile">
        <ProfileForm
          :fields="[
            'avatar',
            'name',
            'email',
            'language',
            'jobFunction',
            'description',
            'theme',
            'phone',
            'linkedin',
            'availability',
          ]"
          :job-functions="allAccessJobFunctions"
        />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="auth-profile-auditor">
      <h2 id="auth-profile-auditor">Profile form: Auditor</h2>
      <p class="demo-hint">
        One name field, an editable address, and the picture uploaded to its
        own endpoint after the profile is saved
        (<code>POST /api/profile/profile-picture</code>, field
        <code>profile_picture</code>), shown from the user's
        <code>image</code>. The Auditor sets
        <code>endpoints.profile: '/api/profile'</code>,
        <code>profileMethod: 'PATCH'</code> and
        <code>localeFields: ['language', 'team.language']</code>, and has no
        theme field; here the profile goes to the playground's endpoint.
      </p>

      <Card class="auth-demo-profile">
        <ProfileForm
          name-fields="single"
          email-editable
          avatar-endpoint="/api/profile/profile-picture"
          avatar-field="profile_picture"
          :avatar-max-kb="2000"
          :avatar-url="auditorImage ?? undefined"
        />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="auth-onboarding">
      <h2 id="auth-onboarding" tabindex="-1">Onboarding</h2>
      <p class="demo-hint">
        <code>UserOnboardingDialog</code> asks for the profile and
        <code>OrganizationOnboardingDialog</code> for a manager's organization
        settings; <code>useOnboarding()</code> says which step a user still
        needs, from the user payload's <code>onboarding</code>. An app opens
        them, as its dashboard does here: one step, or both as step 1 and 2 of
        2, with focus on this heading after the last. Sign in first. After a
        skip, <code>asksOrganizationOnboarding</code> is false for the rest of
        the session; these buttons open the dialogs regardless.
      </p>

      <Card>
        <OnboardingDemo heading-id="auth-onboarding" />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="auth-logout">
      <h2 id="auth-logout">Logout dialog</h2>
      <p class="demo-hint">
        Asks before signing out, in a ConfirmDialog. An app mounts it once, in
        its layout, as this playground does, and opens it with
        <code>useLogoutDialog().open()</code>.
      </p>

      <Card>
        <ul class="a11y-list">
          <li>
            Open it from a button like this one or from a menu item, as the user
            menu in the header does.
          </li>
          <li>
            From a menu, <code>open()</code> waits until the closing menu has
            handed focus back to its trigger, so focus returns there when the
            dialog closes.
          </li>
          <li>
            Sign out ends the session, also one the API has already ended, and
            goes to the sign-out page.
          </li>
        </ul>

        <Button
          variant="outline"
          size="lg"
          icon="material-symbols:logout"
          :label="$t('general.sign-out')"
          @click="openLogoutDialog()"
        />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="auth-session">
      <h2 id="auth-session">Session timeout</h2>
      <p class="demo-hint">
        <code>SessionTimeoutDialog</code>, which <code>AuthHosts</code> mounts,
        warns before the API ends the session and offers to extend it (WCAG
        2.2.1); once the session has ended, it says so and offers to sign in
        again, back to this page. It reads
        <code>GET /api/v1/session</code> and extends with
        <code>POST /api/v1/session/extend</code>; the mock session lasts 60
        minutes and warns 2 minutes before its end.
      </p>

      <Card>
        <ul class="a11y-list">
          <li>
            The dialog is an alertdialog with focus on its one button, and
            reads the time left out at a minute and at 30 seconds, not every
            second.
          </li>
          <li>
            Asking for the status is no activity: only the button extends the
            session. Without the endpoints (<code>false</code> in
            <code>cardanAuth.endpoints</code>) it sends nothing.
          </li>
          <li>
            The buttons below shorten the mock session and load the page
            again, in English: the warning opens 30 seconds later, time to
            switch the language or the color mode, or at once, with the end
            10 seconds later. Sign in first, through the Login page above.
          </li>
          <li>
            A session that ends without the warning, such as one another device
            ended: remove the <code>demo-session</code> cookie in the browser's
            storage tools and save the password form above. Its 401 loads the
            login page, which says the session has ended and leads back here.
          </li>
        </ul>

        <div v-if="isAuthenticated" class="auth-demo-buttons">
          <Button
            variant="outline"
            size="lg"
            label="End the session in 2½ minutes"
            :loading="endingSession"
            @click="endSessionIn(150)"
          />
          <Button
            variant="outline"
            size="lg"
            label="End the session in 10 seconds"
            :loading="endingSession"
            @click="endSessionIn(10)"
          />
        </div>
      </Card>
    </section>
  </div>
</template>

<style>
.auth-demo {
  .card {
    margin-block-end: 0;
  }

  .a11y-list {
    margin-block: 0;

    &:has(+ .button, + .auth-demo-buttons) {
      margin-block-end: 1.5rem;
    }
  }

  .auth-demo-buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
  }

  .auth-demo-form,
  .auth-demo-profile {
    max-inline-size: 36rem;
  }
}
</style>
