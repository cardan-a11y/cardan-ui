<script setup lang="ts">
useHead({ title: 'Account and session' });

const { open: openLogoutDialog } = useLogoutDialog();

const { client, isAuthenticated, user } = useAuth();
const { t } = useI18n();

const profileTab = ref('academy');
const profileTabs: TabOption[] = [
  { value: 'academy', label: 'Academy' },
  { value: 'all-access', label: 'All-Access' },
  { value: 'auditor', label: 'Auditor' },
];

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
    () =>
      client('/api/demo/session-ends', { method: 'POST', body: { seconds } }),
    { errorToast: true },
  );
  if (result.ok) reloadNuxtApp({ force: true });
}

const download = useApiAction();
const downloading = ref<string>();

async function downloadFile(url: string, fileName: string) {
  downloading.value = url;
  await download.run(() => fetchDownload(url, fileName));
  downloading.value = undefined;
}
</script>

<template>
  <div class="demo-page auth-demo">
    <p class="demo-eyebrow">Auth</p>
    <h1>Account and session</h1>
    <p class="demo-lead">
      The parts of Cardan Auth UI for a signed-in user: the profile and password
      forms, the MFA settings, the onboarding dialogs, signing out and the
      session timeout. For a visitor the mock API answers 401.
    </p>

    <Callout
      v-if="!isAuthenticated"
      variant="outline"
      class="auth-demo-callout"
    >
      Sign in first, on the <NuxtLink to="/login">Login page</NuxtLink>: any
      password and any code sign in.
    </Callout>

    <section class="demo-section" aria-labelledby="auth-password">
      <h2 id="auth-password">Password update form</h2>
      <p class="demo-hint">
        Changes the password while signed in, for an account settings page. Its
        requirements box stands out on a card or in a dialog as well as on the
        page.
      </p>

      <Card class="auth-demo-form">
        <PasswordUpdateForm />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="auth-mfa-settings">
      <h2 id="auth-mfa-settings">MFA settings</h2>
      <p class="demo-hint">
        <code>MfaSettings</code> shows whether MFA is on, from the user
        payload's <code>mfa_enabled</code>, and offers to enable it, regenerate
        the recovery codes or disable it. The mock API turns
        <code>mfa_enabled</code> on when the code is confirmed and off when MFA
        is disabled. When a dialog closes and the button that opened it is gone
        (Enable MFA becomes Disable MFA), focus moves to the status line, which
        names the new state.
      </p>

      <Card class="auth-demo-form">
        <MfaSettings />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="auth-profile">
      <h2 id="auth-profile">Profile form</h2>
      <p class="demo-hint">
        <code>ProfileForm</code> saves the signed-in user's profile to
        <code>cardanAuth.endpoints.profile</code> with
        <code>profileMethod</code>: JSON, or a multipart <code>POST</code> with
        <code>_method</code> when a picture goes along. Each project's form in
        its tab. Type <code>wrong</code> in a text field to see the API refuse
        it on that field.
      </p>

      <Tabs v-model="profileTab" :tabs="profileTabs" aria-label="Profile forms">
        <template #academy>
          <p class="demo-hint">
            The Academy's: the default fields plus job function, bio and theme.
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
        </template>

        <template #all-access>
          <p class="demo-hint">
            All ten fields, with the job functions and their descriptions as the
            All-Access API serves them. All-Access sets
            <code>profileMethod: 'PATCH'</code>; the playground's config is the
            Academy's, so this form sends <code>PUT</code> to the same mock.
            With <code>layout="cards"</code> the form takes the page's width as
            two cards, each a section with its heading: the details, the address
            first, then the picture with the language and the theme. The
            <code>description</code> slot is the line under the first heading.
          </p>
          <ProfileForm
            layout="cards"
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
          >
            <template #description>
              <p>What colleagues and your contact person see of you.</p>
            </template>
          </ProfileForm>
        </template>

        <template #auditor>
          <p class="demo-hint">
            One name field, an editable address, and the picture uploaded to its
            own endpoint after the profile is saved (<code
              >POST /api/profile/profile-picture</code
            >, field <code>profile_picture</code>), shown from the user's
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
        </template>
      </Tabs>
    </section>

    <section class="demo-section" aria-labelledby="auth-onboarding">
      <h2 id="auth-onboarding" tabindex="-1">Onboarding</h2>
      <p class="demo-hint">
        <code>UserOnboardingDialog</code> asks for the profile and
        <code>OrganizationOnboardingDialog</code> for a manager's organization
        settings; <code>useOnboarding()</code> says which step a user still
        needs, from the user payload's <code>onboarding</code>. An app opens
        them, as its dashboard does here: one step, or both as step 1 and 2 of
        2, with focus on this heading after the last; a dismissal (Escape, a
        skip) gives focus back to the button that opened the dialog, as any
        Dialog does. After a skip, <code>asksOrganizationOnboarding</code> is
        false for the rest of the session; these buttons open the dialogs
        regardless.
      </p>

      <Card>
        <OnboardingDemo heading-id="auth-onboarding" />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="auth-download">
      <h2 id="auth-download">Downloading a file in the session</h2>
      <p class="demo-hint">
        <code>fetchDownload(url, fileName)</code> fetches a file with the
        session's client and saves it under the name the app gives it, since
        CORS hides the API's <code>Content-Disposition</code>. A link would have
        no session: the API answers it with a 401. A failure is thrown for the
        app to show, here in an ErrorMessage through
        <code>useApiAction()</code>, which also keeps the loading state.
      </p>

      <Card>
        <ul class="a11y-list">
          <li>
            The first button saves a small text file; for a visitor the mock API
            answers 401.
          </li>
          <li>
            The second gets a 403 with a JSON body, which came as a blob:
            <code>fetchDownload()</code> parses it, so the ErrorMessage shows
            its message in its own language (Dutch, from
            <code>Content-Language</code>). Nothing is saved.
          </li>
        </ul>

        <ButtonGroup class="auth-demo-buttons">
          <Button
            variant="outline"
            size="lg"
            icon="material-symbols:download-rounded"
            label="Download a file"
            :loading="downloading === '/api/demo/downloads/file'"
            @click="
              downloadFile(
                '/api/demo/downloads/file',
                'cardan-ui-playground.txt',
              )
            "
          />
          <Button
            variant="outline"
            size="lg"
            icon="material-symbols:download-rounded"
            label="Download a refused file"
            :loading="downloading === '/api/demo/downloads/refused'"
            @click="downloadFile('/api/demo/downloads/refused', 'refused.txt')"
          />
        </ButtonGroup>

        <ErrorMessage :data="download.errorData.value" />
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
        again, back to this page. It reads <code>GET /api/v1/session</code> and
        extends with <code>POST /api/v1/session/extend</code>; the mock session
        lasts 60 minutes and warns 2 minutes before its end.
      </p>

      <Card>
        <ul class="a11y-list">
          <li>
            The dialog is an alertdialog with focus on its one button, and reads
            the time left out at a minute and at 30 seconds, not every second.
          </li>
          <li>
            Asking for the status is no activity: only the button extends the
            session. Without the endpoints (<code>false</code> in
            <code>cardanAuth.endpoints</code>) it sends nothing.
          </li>
          <li>
            The buttons below shorten the mock session and load the page again,
            in English: the warning opens 30 seconds later, time to switch the
            language or the color mode, or at once, with the end 10 seconds
            later. Sign in first.
          </li>
          <li>
            A session that ends without the warning, such as one another device
            ended: remove the <code>demo-session</code> cookie in the browser's
            storage tools and save the password form above. Its 401 loads the
            login page, which says the session has ended and leads back here.
          </li>
          <li>
            Another user in another tab: open this page in a second tab, sign
            out there and sign in as <code>other@example.com</code>. Back in
            this tab, the start page after a sign-in loads as that user, and
            nothing typed for the first one is sent.
          </li>
        </ul>

        <ButtonGroup v-if="isAuthenticated" class="auth-demo-buttons">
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
        </ButtonGroup>
      </Card>
    </section>
  </div>
</template>

<style>
.auth-demo {
  .card {
    margin-block-end: 0;
  }

  .auth-demo-callout {
    margin-block-end: var(--space-xxl);
  }

  .a11y-list {
    margin-block: 0;

    &:has(+ .button, + .auth-demo-buttons) {
      margin-block-end: var(--space-xl);
    }
  }

  .auth-demo-buttons {
    --button-group-gap: var(--space-md);
  }

  .auth-demo-form,
  .auth-demo-profile {
    max-inline-size: 36rem;
  }
}
</style>
