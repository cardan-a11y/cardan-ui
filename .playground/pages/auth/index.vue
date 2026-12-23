<script setup lang="ts">
useHead({ title: 'Sign-in and MFA' });
</script>

<template>
  <div class="demo-page auth-demo">
    <p class="demo-eyebrow">Auth</p>
    <h1>Sign-in and MFA</h1>
    <p class="demo-lead">
      Cardan Auth UI is a separate layer in the <code>auth/</code> directory,
      with the sign-in and MFA forms for apps backed by Laravel Fortify.
      Projects extend it next to Cardan UI; see <code>auth/README.md</code>.
      This page shows what a visitor sees: the sign-in pages and the MFA
      dialogs. Everything that needs a signed-in user is on
      <NuxtLink to="/auth/account">Account and session</NuxtLink>: the profile
      and password forms, onboarding, signing out and the session timeout. A
      manager's list of members and invitations is on
      <NuxtLink to="/auth/organization">Organization members</NuxtLink>.
    </p>

    <section class="demo-section" aria-labelledby="auth-pages">
      <h2 id="auth-pages">Pages</h2>
      <p class="demo-hint">
        The layer’s own pages, as an app gets them, on mock Fortify endpoints of
        this playground. Any password signs in and continues to the sign-in
        challenge, except <code>wrong</code>, which shows the error; the reset
        token <code>wrong</code> does the same. In steps, an address that starts
        with <code>first</code> gets the first-time step and one with
        <code>busy</code> the limit on attempts; the choice stays until the
        other link. The page for signed-in users sends a visitor to the login
        page; while the API does not answer it shows
        <code>/unreachable</code> instead: block <code>/api/user</code> in the
        browser's network tools and reload it.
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
          <li>
            <NuxtLink to="/auth/private">A page for signed-in users</NuxtLink>
          </li>
        </ul>
      </Card>
    </section>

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
  </div>
</template>

<style>
.auth-demo {
  .card {
    margin-block-end: 0;
  }

  .a11y-list {
    margin-block: 0;
  }
}
</style>
