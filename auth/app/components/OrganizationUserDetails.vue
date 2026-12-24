<script setup lang="ts">
// The layer's own: a project's component of this name shadows the auto-import
import OrganizationUserEditForm from './OrganizationUserEditForm.vue';
/**
 * One member of an organisation for a manager's page: loaded from
 * `cardanAuth.endpoints.users` + `/{uid}`, edited in OrganizationUserEditForm
 * (its props passed on). `active-switch` adds the switch for `is_active`,
 * saved at once; `deletable` a button that asks first and then sends
 * `DELETE`, with `removal` naming what it ends: the account (the Academy's)
 * or the membership (All-Access's). With `roles` given, the roles this
 * viewer may give, a member holding another role (an owner seen by a
 * manager) gets no delete, as their roles are read-only; without it,
 * `deletable` alone decides. A 404 says the member is not there, a 403 that
 * the manager may not see them. Nothing without the endpoint, or without
 * `organization` for an endpoint with `{organization}`.
 */
const {
  user,
  organization = undefined,
  fields = undefined,
  roles = undefined,
  multipleRoles = false,
  method = 'PUT',
  roleLabel = undefined,
  roleInstruction = undefined,
  activeSwitch = false,
  deletable = false,
  removal = 'account',
} = defineProps<{
  /** The member's uid */
  user: string;
  /** The organisation's uid, for an endpoint with `{organization}` */
  organization?: string;
  /** OrganizationUserEditForm's `fields` */
  fields?: OrganizationUserField[];
  /** OrganizationUserEditForm's `roles` */
  roles?: string[];
  multipleRoles?: boolean;
  /** How the form and the switch save */
  method?: 'PUT' | 'PATCH';
  roleLabel?: (role: string) => string | undefined;
  /** OrganizationUserEditForm's `roleInstruction` */
  roleInstruction?: (role: string) => string | undefined;
  /** The switch for `is_active`, which All-Access's API does not take from a manager */
  activeSwitch?: boolean;
  /** The delete button; with `roles` given, not for a member holding a role outside them */
  deletable?: boolean;
  /** What `DELETE` ends: the member's account, or their membership of this organisation */
  removal?: 'account' | 'membership';
}>();

defineSlots<{
  /** Next to the delete button, such as a restore or a reset of multi-factor authentication */
  actions?: (props: {
    member: OrganizationMember;
    refresh: () => Promise<void>;
  }) => unknown;
  /** Under the form, such as the member's courses */
  default?: (props: {
    member: OrganizationMember;
    refresh: () => Promise<void>;
  }) => unknown;
}>();

const emit = defineEmits<{
  /** The member as the API answered, at each load and save */
  loaded: [member: OrganizationMember];
  /** After the delete: the app moves on, to the list */
  deleted: [member: OrganizationMember];
}>();

const { endpoints } = useCardanAuthConfig();
const { client } = useAuth();
const { t } = useI18n();
const { confirm } = useConfirm();
const { createToast } = useToast();

const endpoint = computed(() =>
  memberPath(endpoints.users, organization, user),
);

const member = ref<OrganizationMember>();
const loadStatus = ref<number>();
const loadError = ref<ApiErrorData>();
/** Why there is nothing to show, for the statuses with a sentence of their own */
const refusal = computed(() => {
  if (loadStatus.value === 404) return t('organization.user-not-found');
  if (loadStatus.value === 403) return t('organization.user-not-allowed');
  return undefined;
});

async function load() {
  const url = endpoint.value;
  if (!url) return;
  try {
    const answer = await client<{ data: OrganizationMember }>(url);
    member.value = answer.data;
    loadStatus.value = undefined;
    loadError.value = undefined;
    emit('loaded', answer.data);
  } catch (error) {
    member.value = undefined;
    loadStatus.value = responseStatus(error);
    loadError.value = extractApiError(error);
  }
}

watch(endpoint, load);
onMounted(load);

const memberName = computed(
  () => member.value?.name || member.value?.email || '',
);

const activeAction = useApiAction();

async function saveActive(active = false) {
  const url = endpoint.value;
  const current = member.value;
  // One save at a time; the switch stays enabled, so it keeps focus
  if (!url || !current || activeAction.loading.value) return;

  current.is_active = active;
  const result = await activeAction.run(
    () =>
      client<{ data?: OrganizationMember }>(url, {
        method,
        body: { is_active: active },
      }),
    {
      success: t('organization.user-updated'),
      onError: () => {
        current.is_active = !active;
      },
    },
  );
  if (!result.ok) return;
  // Only the switch's field: a new member object would reset the form's unsaved fields
  current.is_active = result.data?.data?.is_active ?? active;
  emit('loaded', current);
}

const deleteAction = useApiAction();

const rolesAllowRemoval = computed(
  () =>
    !!member.value &&
    (roles === undefined || canEditMemberRoles(member.value, roles)),
);
const removable = computed(() => deletable && rolesAllowRemoval.value);

const deleteTexts = computed(() => {
  const name = memberName.value;
  return removal === 'membership'
    ? {
        button: t('organization.remove-member'),
        label: t('organization.remove-member-confirm', { name }),
        description: t('organization.remove-member-description', { name }),
        done: t('organization.member-removed', { name }),
        icon: 'material-symbols:person-remove-outline-rounded',
      }
    : {
        button: t('organization.delete-account'),
        label: t('organization.delete-account-confirm', { name }),
        description: t('organization.delete-account-description', { name }),
        done: t('organization.account-deleted', { name }),
        icon: 'material-symbols:delete-outline-rounded',
      };
});

/** Asks, then deletes; resolves whether the member was deleted */
async function confirmDelete(): Promise<boolean> {
  const url = endpoint.value;
  const current = member.value;
  if (!url || !current || !rolesAllowRemoval.value) return false;

  const texts = deleteTexts.value;
  const deleted = await confirm({
    label: texts.label,
    description: texts.description,
    confirmLabel: texts.button,
    confirmIcon: texts.icon,
    onConfirm: async () => {
      const result = await deleteAction.run(() =>
        client(url, { method: 'DELETE' }),
      );
      if (!result.ok) throw result.error;
    },
  });
  if (!deleted) return false;

  createToast({ label: texts.done, color: 'green' });
  emit('deleted', current);
  return true;
}

defineExpose({ confirmDelete, refresh: load });
</script>

<template>
  <div v-if="endpoint" class="organization-user">
    <template v-if="member">
      <div v-if="removable || $slots.actions" class="organization-user-actions">
        <slot name="actions" :member :refresh="load" />
        <Button
          v-if="removable"
          variant="secondary"
          :icon="deleteTexts.icon"
          :label="deleteTexts.button"
          @click="confirmDelete"
        />
      </div>

      <template v-if="activeSwitch">
        <Switch
          :model-value="member.is_active !== false"
          :label="$t('organization.account-active')"
          :instruction="$t('organization.account-active-instruction')"
          font-size="md"
          @update:model-value="saveActive"
        />
        <ErrorMessage :data="activeAction.errorData.value" />
        <Divider />
      </template>

      <OrganizationUserEditForm
        v-model="member"
        :organization
        :fields
        :roles
        :multiple-roles
        :method
        :role-label
        :role-instruction
        @saved="emit('loaded', $event)"
      />

      <slot :member :refresh="load" />
    </template>

    <ErrorMessage v-else-if="loadError && !refusal" :data="loadError" />

    <LoadingStatus
      class="organization-user-status"
      :loading="!member && !loadError"
      :text="$t('organization.user-loading')"
    >
      <Callout v-if="refusal" color="orange" :content="refusal" />
    </LoadingStatus>
  </div>
</template>

<style>
.organization-user {
  display: grid;
  gap: var(--space-xl);

  .organization-user-status {
    display: grid;
  }

  .organization-user-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--space-sm);
  }
}
</style>
