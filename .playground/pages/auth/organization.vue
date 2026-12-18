<script setup lang="ts">
useHead({ title: 'Organization members' });

const route = useRoute();
const { isAuthenticated } = useAuth();
const { open: openInviteDialog } = useDialog('auth:organization-invite');

// The member a row's link chose, the second one at first
const memberUid = computed(() =>
  typeof route.query.member === 'string' ? route.query.member : 'member-2',
);
const memberName = ref('');
const memberHeading = useTemplateRef<HTMLElement>('memberHeading');

async function showMember() {
  await nextTick();
  memberHeading.value?.focus();
}

watch(memberUid, showMember);

const { createToast } = useToast();

function appAction() {
  createToast({ label: 'An app’s own action runs here.', color: 'blue' });
}

async function handleDeleted() {
  memberName.value = '';
  await showMember();
}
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
          many members were found. Here the language, multi-factor
          authentication and status columns are on, which the props
          <code>show-language</code>, <code>show-mfa</code> and
          <code>show-status</code> do. The table shows its placeholder rows only
          until the first answer: a later page or search keeps the rows in place
          while the next ones load.
        </p>

        <OrganizationUsersTable
          show-language
          show-mfa
          show-status
          :user-to="
            (user) => ({ query: { member: user.uid }, hash: '#member' })
          "
        />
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

      <section class="demo-section" aria-labelledby="member">
        <h2 id="member" ref="memberHeading" tabindex="-1">
          Member{{ memberName ? `: ${memberName}` : '' }}
        </h2>
        <p class="demo-hint">
          <code>OrganizationUserDetails</code> loads one member from
          <code>cardanAuth.endpoints.users</code> followed by their uid and
          shows <code>OrganizationUserEditForm</code> for them. A row's arrow in
          the table above opens that member here. The form's
          <code>fields</code> prop chooses what a manager may change: here the
          Academy's address, first and last name, role and language, while
          All-Access passes <code>['name', 'roles']</code>, together with its
          own roles and <code>method="PATCH"</code>. Roles go to the API as a
          list: one chosen with radio buttons, or several with checkboxes when
          <code>multiple-roles</code> is set. A member whose role the form does
          not offer sees that role read-only, and it is not sent. Type
          <code>wrong</code> in a text field to see the API's refusal on that
          field.
        </p>
        <p class="demo-hint">
          <code>active-switch</code> adds the switch for <code>is_active</code>,
          which saves at once and turns back when the API refuses; All-Access
          leaves it off, as its API does not let a manager change it.
          <code>deletable</code> adds the delete button, which asks first in the
          layout's confirm dialog. When the app passes <code>roles</code>, the
          roles this viewer may give, a member holding another role (an owner
          seen by a manager on All-Access) has read-only roles and gets no
          delete button either, as that API refuses to remove them; without
          <code>roles</code>, as here and on the Academy, <code>deletable</code>
          alone decides. With <code>removal="account"</code>, the
          default, it speaks of deleting the user, as the Academy's API removes
          the account; with <code>removal="membership"</code>, as here, it
          speaks of removing the member from the organization, which is what
          All-Access's API does. A deleted member's page answers 404, which the
          component shows as a member that is not there; a 403 says the manager
          may not see them. The <code>actions</code> slot sits beside the delete
          button, for an app's own actions such as the Auditor's restore or a
          reset of multi-factor authentication, and the default slot under the
          form, for the Academy's courses.
        </p>

        <OrganizationUserDetails
          :key="memberUid"
          :user="memberUid"
          active-switch
          deletable
          removal="membership"
          @loaded="memberName = $event.name || $event.email"
          @deleted="handleDeleted"
        >
          <template #actions>
            <Button
              variant="ghost"
              icon="material-symbols:lock-reset-rounded"
              label="Reset multi-factor authentication"
              @click="appAction"
            />
          </template>
        </OrganizationUserDetails>
      </section>

      <section class="demo-section" aria-labelledby="organization-settings">
        <h2 id="organization-settings">Settings</h2>
        <p class="demo-hint">
          <code>OrganizationSettingsForm</code> reads the organization from
          <code>cardanAuth.endpoints.organization</code>, with its uid from the
          <code>organization</code> prop, and saves only the settings that
          changed with <code>PATCH</code>. Its <code>fields</code> prop chooses
          the settings: the default language and required multi-factor
          authentication by default, which both APIs take, and here also the
          Academy's anonymization of idle student profiles, which All-Access
          leaves out because its API refuses it. This demo refuses anonymization
          the way All-Access does, so switch it on and save to see a refusal
          shown at the switch it belongs to, as All-Access's refusal of required
          multi-factor authentication for a partner organization shows at that
          switch. After a change of required multi-factor authentication the
          signed-in user is loaded again, since the requirement covers the
          manager too.
        </p>

        <OrganizationSettingsForm
          organization="demo-org"
          :fields="[
            'default_locale',
            'mfa_required',
            'anonymize_student_profiles_when_idle',
          ]"
        />
      </section>
    </template>

    <section class="demo-section" aria-labelledby="invitation-accept">
      <h2 id="invitation-accept">Accepting an invitation</h2>
      <p class="demo-hint">
        <code>OrganizationInvitationAccept</code> is the page behind the link in
        an invitation email, for someone who is not signed in. The app owns the
        route and renders the component there; the demo's route is
        <code>/auth/invitation</code>. It checks the link as it opens, shows
        what the invitation is for, and accepts it: an address without an
        account also gives a name and a password. The token stays out of every
        address the API sees, as it travels in the request's body. Open each
        link below; it works signed in or out.
      </p>
      <ul class="demo-hint">
        <li>
          The invitation for a
          <NuxtLink to="/auth/invitation?invitation=demo-new#token=valid"
            >new account</NuxtLink
          >
          asks for a first and last name and a password. A name of
          <code>wrong</code> shows the API's refusal on that field.
        </li>
        <li>
          The invitation for an
          <NuxtLink to="/auth/invitation?invitation=demo-existing#token=valid"
            >existing account</NuxtLink
          >
          needs nothing more, and says the account already is a member.
        </li>
        <li>
          An
          <NuxtLink to="/auth/invitation?invitation=demo-new#token=expired"
            >expired invitation</NuxtLink
          >
          cannot be used, and the page says so.
        </li>
      </ul>
    </section>
  </div>
</template>

<style>
.organization-demo {
  .organization-demo-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-md);
  }
}
</style>
