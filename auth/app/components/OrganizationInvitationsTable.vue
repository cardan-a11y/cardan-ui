<script setup lang="ts">
import { useMemberLabels } from '../composables/useMemberLabels';
import { useEndpointList } from '../composables/useEndpointList';

/**
 * An organisation's invitations, from `cardanAuth.endpoints.invitations`,
 * page by page. An open one's Actions menu sends it again
 * (`POST /{id}/resend`) or withdraws it at once (`DELETE /{id}`), with a
 * toast and a `changed` event either way; the list loads again after either,
 * and after OrganizationInviteDialog has sent invitations.
 * Nothing without the endpoint, or without `organization` for an endpoint
 * with `{organization}`.
 */
const {
  organization = undefined,
  status = undefined,
  roleLabel = undefined,
  label = undefined,
} = defineProps<{
  /** The organisation's uid, for an endpoint with `{organization}` */
  organization?: string;
  /** Only these statuses, comma separated (`open`), sent as `filter[status]` */
  status?: string;
  /** A role's label; `undefined` leaves it to the layer's `organization.roles.<role>` */
  roleLabel?: (role: string) => string | undefined;
  /** The table's name, "Invitations" by default */
  label?: string;
}>();

const emit = defineEmits<{
  /** After an invitation was sent again or withdrawn */
  changed: [action: 'resend' | 'revoke', invitation: MemberInvitation];
}>();

const { endpoints } = useCardanAuthConfig();
const { client } = useAuth();
const { t } = useI18n();
const { roleText, roleColor } = useMemberLabels(() => roleLabel);
const { run } = useApiAction();

const endpoint = computed(() =>
  organizationPath(endpoints.invitations, organization),
);

const { page, perPage, rows, meta, loaded, loading, errorData, goTo, refresh } =
  useEndpointList<MemberInvitation>(endpoint, () => ({ status }));

const changed = useState('cardan-auth:invitations-changed', () => 0);
watch(changed, () => refresh());

const tableRef = useTemplateRef<{ $el: HTMLElement }>('table');
const emptyRef = useTemplateRef<{ $el: HTMLElement }>('empty');
const { focusResults } = useResultsFocus(
  () => tableRef.value?.$el ?? emptyRef.value?.$el,
);

async function turnPage(next: number) {
  await goTo(next);
  await focusResults();
}

const STATUS_COLORS: Record<MemberInvitationStatus, BaseColor> = {
  open: 'blue',
  expired: 'orange',
  revoked: 'red',
  accepted: 'green',
};

const idPrefix = useId();
const emailId = (invitation: MemberInvitation) =>
  `${idPrefix}-${invitation.id}`;

const busy = ref<string>();

function actions(invitation: MemberInvitation): MenuItem[] {
  return [
    {
      id: `resend-${invitation.id}`,
      label: t('organization.resend'),
      icon: 'material-symbols:redo-rounded',
      onClick: () => act(invitation, 'resend'),
    },
    {
      id: `revoke-${invitation.id}`,
      label: t('organization.revoke'),
      icon: 'material-symbols:do-not-disturb-on-outline-rounded',
      onClick: () => act(invitation, 'revoke'),
    },
  ];
}

async function act(invitation: MemberInvitation, action: 'resend' | 'revoke') {
  const base = endpoint.value;
  if (!base) return;

  const path = `${base}/${encodeURIComponent(invitation.id)}`;
  busy.value = invitation.id;
  const result = await run(
    () =>
      action === 'resend'
        ? client(`${path}/resend`, { method: 'POST' })
        : client(path, { method: 'DELETE' }),
    {
      success: t(
        action === 'resend'
          ? 'organization.invitation-resent'
          : 'organization.invitation-revoked',
        { email: invitation.email },
      ),
      errorToast: true,
    },
  );
  busy.value = undefined;
  if (!result.ok) return;

  emit('changed', action, invitation);
  await refresh();
  const focused = document.activeElement;
  const focusLostWithRow =
    !focused || focused === document.body || !focused.isConnected;
  if (focusLostWithRow) await focusResults();
}
</script>

<template>
  <div v-if="endpoint" class="organization-invitations">
    <ErrorMessage v-if="errorData" :data="errorData" />

    <Table
      v-if="!loaded || rows.length"
      ref="table"
      class="organization-invitations-table"
      tabindex="-1"
      size="lg"
      :aria-label="label ?? $t('organization.invitations')"
      :loading
      :skeleton="!loaded"
      :skeleton-rows="perPage"
      :skeleton-cols="6"
    >
      <thead>
        <tr>
          <th scope="col">{{ $t('organization.email') }}</th>
          <th scope="col">{{ $t('organization.role') }}</th>
          <th scope="col">{{ $t('organization.invited-by') }}</th>
          <th scope="col">{{ $t('organization.expires') }}</th>
          <th scope="col">{{ $t('general.status') }}</th>
          <th scope="col">
            <span class="visuallyhidden">{{ $t('general.actions') }}</span>
          </th>
        </tr>
      </thead>

      <tbody>
        <tr v-for="invitation in rows" :key="invitation.id">
          <th :id="emailId(invitation)" scope="row">{{ invitation.email }}</th>

          <td>
            <Chip
              :color="roleColor(invitation.role)"
              :label="roleText(invitation.role)"
            />
          </td>

          <td>{{ invitation.invited_by_name }}</td>

          <td><DateTime :datetime="invitation.expires_at" /></td>

          <td>
            <Chip
              :color="STATUS_COLORS[invitation.status] ?? 'default'"
              :label="$t(`organization.invitation-status.${invitation.status}`)"
            />
          </td>

          <td>
            <Popover
              v-if="invitation.status === 'open'"
              :label="$t('general.actions')"
              :list="actions(invitation)"
              :aria-describedby="emailId(invitation)"
              :loading="busy === invitation.id"
              button-variant="ghost"
              placement="bottom"
              span="left"
            />
          </td>
        </tr>
      </tbody>
    </Table>

    <EmptyMessage
      v-if="loaded && !rows.length && !errorData"
      ref="empty"
      class="organization-invitations-empty"
      tabindex="-1"
      :text="
        status === 'open'
          ? $t('organization.invitations-none-open')
          : $t('organization.invitations-none')
      "
    />

    <Pagination
      v-if="rows.length"
      v-model:per-page="perPage"
      :page
      :meta
      :loading
      :label="
        $t('pagination.heading-of', {
          name: label ?? $t('organization.invitations'),
        })
      "
      @update:page="turnPage"
    />
  </div>
</template>

<style>
.organization-invitations {
  display: grid;
  gap: var(--space-md);

  .organization-invitations-table,
  .organization-invitations-empty {
    /* Focused by script only; a ring in forced-colors mode still, as on AuthPage */
    outline: 1px solid transparent;
  }
}
</style>
