<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';
import { useMemberLabels } from '../composables/useMemberLabels';
import { usePagedList } from '../composables/usePagedList';

/**
 * The members of an organisation, from `cardanAuth.endpoints.users`, page by
 * page, with a search by name (`filter[name]`, debounced). Name (with the
 * photo from `avatar_url`, or else the initials), address and roles always; the language, multi-factor authentication and status columns on
 * request. Nothing without the endpoint, or without `organization` for an
 * endpoint with `{organization}`.
 */
const {
  organization = undefined,
  userTo = undefined,
  roleLabel = undefined,
  label = undefined,
  showMfa = false,
  showStatus = false,
  showLanguage = false,
} = defineProps<{
  /** The organisation's uid, for an endpoint with `{organization}` */
  organization?: string;
  /** The route of a member's page: a "Show" link in each row */
  userTo?: (user: OrganizationMember) => RouteLocationRaw;
  /** Multi-factor authentication's state, from `mfa_enabled` and `mfa_required` */
  showMfa?: boolean;
  /** Active or inactive, from `is_active` */
  showStatus?: boolean;
  /** The member's language, from `preferred_locale` */
  showLanguage?: boolean;
  /** A role's label; `undefined` leaves it to the layer's `organization.roles.<role>` */
  roleLabel?: (role: string) => string | undefined;
  /** The table's name, "Users" by default */
  label?: string;
}>();

const slots = defineSlots<{
  /** More chips in a member's status cell; the status column shows with it */
  status?: (props: { user: OrganizationMember }) => unknown;
  /** More header cells (`<th scope="col">`), after the others */
  head?: () => unknown;
  /** A member's cells for the `head` slot's columns */
  cells?: (props: { user: OrganizationMember }) => unknown;
}>();

const { endpoints } = useCardanAuthConfig();
const { t } = useI18n();
const { roleText, roleColor, languageName } = useMemberLabels(() => roleLabel);

const endpoint = computed(() =>
  organizationPath(endpoints.users, organization),
);

const term = ref<string | number>('');
const name = ref('');

const { page, perPage, rows, meta, loaded, loading, error, goTo } =
  usePagedList<OrganizationMember>(endpoint, () => ({ name: name.value }));

let typing: ReturnType<typeof setTimeout> | undefined;

watch(term, (value) => {
  clearTimeout(typing);
  typing = setTimeout(() => (name.value = String(value).trim()), 400);
});

function search() {
  clearTimeout(typing);
  name.value = String(term.value).trim();
}

onBeforeUnmount(() => clearTimeout(typing));

const status = ref('');
let announce = false;

watch(name, () => {
  announce = true;
  status.value = '';
});

watch(loading, (now) => {
  if (now || !announce) return;
  announce = false;
  if (error.value) return;
  const total = meta.value?.total ?? rows.value.length;
  status.value = t('organization.users-found', total);
});

const tableRef = useTemplateRef<{ $el: HTMLElement }>('table');
const { focusResults } = useResultsFocus(() => tableRef.value?.$el);

async function turnPage(next: number) {
  await goTo(next);
  await focusResults();
}

const statusColumn = computed(() => showStatus || !!slots.status);

const columns = computed(
  () =>
    3 +
    [showLanguage, showMfa, statusColumn.value, !!userTo].filter(Boolean)
      .length,
);

const rolesOf = (user: OrganizationMember) =>
  user.roles ?? (user.role ? [user.role] : []);

function mfaChip(user: OrganizationMember): {
  label: string;
  color: BaseColor;
} {
  if (user.mfa_enabled) {
    return {
      label: t(
        user.mfa_required
          ? 'organization.mfa-on-required'
          : 'organization.mfa-on',
      ),
      color: 'green',
    };
  }
  return user.mfa_required
    ? { label: t('organization.mfa-missing'), color: 'orange' }
    : { label: t('organization.mfa-off'), color: 'default' };
}
</script>

<template>
  <div v-if="endpoint" class="organization-users">
    <Search
      v-model="term"
      class="organization-users-search"
      :label="$t('organization.search-name')"
      :hide-label="false"
      hide-submit-button
      @submit="search"
      @reset="search"
    />

    <p class="visuallyhidden" role="status">{{ status }}</p>

    <ErrorMessage v-if="error" :data="error" />

    <Table
      v-if="!loaded || rows.length"
      ref="table"
      class="organization-users-table"
      tabindex="-1"
      size="lg"
      :aria-label="label ?? $t('organization.users')"
      :loading
      :skeleton="!loaded"
      :skeleton-rows="perPage"
      :skeleton-cols="columns"
    >
      <thead>
        <tr>
          <th scope="col">{{ $t('general.name') }}</th>
          <th scope="col">{{ $t('organization.email') }}</th>
          <th scope="col">{{ $t('organization.role') }}</th>
          <th v-if="showLanguage" scope="col">
            {{ $t('organization.language') }}
          </th>
          <th v-if="showMfa" scope="col">{{ $t('organization.mfa') }}</th>
          <th v-if="statusColumn" scope="col">
            {{ $t('general.status') }}
          </th>
          <slot name="head" />
          <th v-if="userTo" scope="col">
            <span class="visuallyhidden">{{ $t('general.actions') }}</span>
          </th>
        </tr>
      </thead>

      <tbody>
        <tr v-for="user in rows" :key="user.uid ?? user.id ?? user.email">
          <th scope="row">
            <span class="organization-users-name">
              <Avatar
                :src="user.avatar_url ?? undefined"
                :initials="nameInitials(user.name || user.email)"
                size="2rem"
                font-size="xs"
                aria-hidden="true"
              />
              {{ user.name || user.email }}
            </span>
          </th>

          <td>{{ user.email }}</td>

          <td>
            <ul v-if="rolesOf(user).length" class="organization-users-chips">
              <li v-for="role in rolesOf(user)" :key="role">
                <Chip :color="roleColor(role)" :label="roleText(role)" />
              </li>
            </ul>
          </td>

          <td v-if="showLanguage">
            <span v-if="user.preferred_locale" :lang="user.preferred_locale">
              {{ languageName(user.preferred_locale) }}
            </span>
          </td>

          <td v-if="showMfa"><Chip v-bind="mfaChip(user)" /></td>

          <td v-if="statusColumn">
            <div class="organization-users-chips">
              <Chip
                v-if="showStatus"
                :color="user.is_active === false ? 'red' : 'green'"
                :label="
                  user.is_active === false
                    ? $t('organization.inactive')
                    : $t('organization.active')
                "
              />
              <slot name="status" :user />
            </div>
          </td>

          <slot name="cells" :user />

          <td v-if="userTo">
            <Button
              variant="ghost"
              :to="userTo(user)"
              icon="material-symbols:chevron-right-rounded"
              :label="
                $t('organization.show-user', { name: user.name || user.email })
              "
              hide-label
            />
          </td>
        </tr>
      </tbody>
    </Table>

    <EmptyMessage
      v-if="loaded && !rows.length && !error"
      :text="
        name
          ? $t('organization.users-none-found', { term: name })
          : $t('organization.users-empty')
      "
    />

    <Pagination
      v-if="rows.length"
      v-model:per-page="perPage"
      :page
      :meta
      :loading
      :label="
        $t('pagination.heading-of', { name: label ?? $t('organization.users') })
      "
      @update:page="turnPage"
    />
  </div>
</template>

<style>
.organization-users {
  display: grid;
  gap: var(--space-md);

  .organization-users-table {
    /* Focused by script only; a ring in forced-colors mode still, as on AuthPage */
    outline: 1px solid transparent;
  }

  .organization-users-search {
    max-inline-size: 24rem;
  }

  .organization-users-name {
    display: flex;
    align-items: center;
    gap: var(--space-sm);
  }

  .organization-users-chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-xxs);
    margin: 0;
    padding: 0;
    list-style: none;
  }
}
</style>
