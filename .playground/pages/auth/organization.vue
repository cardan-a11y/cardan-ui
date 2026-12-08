<script setup lang="ts">
useHead({ title: 'Organization members' });

const { isAuthenticated } = useAuth();
const { open: openInviteDialog } = useDialog('auth:organization-invite');
</script>

<template>
  <div class="demo-page auth-demo organization-demo">
    <p class="demo-eyebrow">Auth</p>
    <h1>Organization members</h1>
    <p class="demo-lead">
      The members of an organization and its invitations, as a manager sees them
      in Cardan Academy, Cardan All-Access and Cardan Auditor. The three
      components read <code>cardanAuth.endpoints.users</code> and
      <code>cardanAuth.endpoints.invitations</code>; the playground uses the
      Academy's paths, which work on the signed-in user's own organization. An
      app whose paths hold <code>{organization}</code>, as All-Access's partner
      screens do, passes the organization's uid in the
      <code>organization</code> prop: the components never take it from the
      session.
    </p>

    <Callout
      v-if="!isAuthenticated"
      variant="outline"
      class="auth-demo-callout"
    >
      Sign in first, on the <NuxtLink to="/login">Login page</NuxtLink>: any
      password and any code sign in.
    </Callout>

    <template v-else>
      <section class="demo-section" aria-labelledby="organization-users">
        <div class="organization-demo-header">
          <h2 id="organization-users">Users</h2>
          <Button
            variant="outline"
            icon="material-symbols:person-add-outline-rounded"
            :label="$t('organization.invite')"
            @click="openInviteDialog()"
          />
        </div>
        <p class="demo-hint">
          <code>OrganizationUsersTable</code> lists the members page by page.
          The search sends <code>filter[name]</code> once typing pauses, or at
          once with Enter, and starts again at page 1; a screen reader hears how
          many members were found. Here the language, two-step verification and
          status columns are on, which the props <code>show-language</code>,
          <code>show-mfa</code> and <code>show-status</code> do. The table shows
          its placeholder rows only until the first answer: a later page or
          search keeps the rows in place while the next ones load.
        </p>

        <OrganizationUsersTable show-language show-mfa show-status />
      </section>

      <section class="demo-section" aria-labelledby="organization-invitations">
        <h2 id="organization-invitations">Open invitations</h2>
        <p class="demo-hint">
          <code>OrganizationInvitationsTable</code> with
          <code>status="open"</code>. An invitation can be sent again or
          withdrawn; a toast confirms either, and after a withdrawal focus moves
          to the table. The list loads again once the dialog has sent
          invitations. In the dialog, <code>refused@example.com</code> and the
          address of an existing member are refused: those stay in the field
          with the reason, and the dialog stays open.
        </p>

        <OrganizationInvitationsTable status="open" />
      </section>

      <OrganizationInviteDialog />
    </template>
  </div>
</template>

<style>
.organization-demo {
  .organization-demo-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
  }
}
</style>
