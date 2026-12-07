<script setup lang="ts">
/**
 * The signed-in user's menu in the header, on UserMenu: the name, beside it
 * the `after-name` slot (such as the roles, in the e-mail line's look; it
 * wraps under the name when the row is full), the `under-name` slot on a line
 * of its own in the same look (such as the organisation), the e-mail address
 * (the `name` slot replaces the name), ThemeSelect, LanguageSelect with `language`, the app's own links in `items` (a MenuList;
 * `hideMenu` closes the menu) and signing out through LogoutDialog, which the
 * layout mounts (AuthHosts). The name, the address and the initials come from
 * `useAuth()` unless given; `icon` replaces the initials on the trigger.
 * A theme or language picked here is saved to the profile when
 * `themeField` or `localeFields` names its field (`useProfileSave()`).
 */
const {
  name = undefined,
  email = undefined,
  initials = undefined,
  avatar = undefined,
  icon = undefined,
} = defineProps<{
  name?: string;
  email?: string;
  initials?: string;
  avatar?: string;
  icon?: string;
  language?: boolean;
}>();

defineSlots<{
  name?: (props: { userName?: string }) => unknown;
  'after-name'?: () => unknown;
  'under-name'?: () => unknown;
  items?: (props: { hideMenu: () => void }) => unknown;
}>();

const { t } = useI18n();
const { user, userName, userInitials } = useAuth();
const { open: openLogoutDialog } = useLogoutDialog();
const menuRef = useTemplateRef<UserMenuComponent>('menu');

const showMenu = ref(false);

const shownName = computed(() => name ?? userName.value);
// `AuthUser` is each app's own payload: the layer cannot declare `email` on it
const shownEmail = computed(
  () => email ?? (user.value?.data as { email?: string } | undefined)?.email,
);

const { saveField, fieldFor, pending } = useProfileSave();

// A failure shows as a toast: a menu is no modal dialog
function saveChoice(kind: 'locale' | 'theme', value: string) {
  const field = fieldFor(kind);
  if (!field || !user.value) return;

  // While a save runs the profile is not yet the last choice
  const saved = profileField(user.value.data as Record<string, unknown>, field);
  if (!pending.value && saved === value) return;

  void saveField(field, value, { errorToast: true });
}

function hideMenu() {
  menuRef.value?.hideMenu();
}

function focusMenu() {
  menuRef.value?.focusMenu();
}

function signOut() {
  hideMenu();
  void openLogoutDialog();
}

const signOutItems = computed<MenuItem[]>(() => [
  {
    id: 'sign-out',
    label: t('general.sign-out'),
    icon: 'material-symbols:logout-rounded',
    onClick: signOut,
  },
]);

// The app's MenuList and the sign-out share one landmark
provide(menuListNestedKey, true);

defineExpose({ hideMenu, focusMenu });
</script>

<template>
  <UserMenu
    ref="menu"
    v-model="showMenu"
    :avatar="avatar"
    :icon="icon"
    :initials="initials ?? userInitials"
  >
    <template #default>
      <template v-if="shownName || shownEmail">
        <div class="user-info-wrapper account-menu-user">
          <div
            v-if="shownName || $slots.name || $slots['after-name']"
            class="account-menu-name-row"
          >
            <slot name="name" :user-name="shownName">
              <span v-if="shownName" class="user-name">{{ shownName }}</span>
            </slot>
            <span v-if="$slots['after-name']" class="account-menu-after-name">
              <slot name="after-name" />
            </span>
          </div>
          <span v-if="$slots['under-name']" class="account-menu-under-name">
            <slot name="under-name" />
          </span>
          <span v-if="shownEmail" class="user-email">{{ shownEmail }}</span>
        </div>
        <hr />
      </template>

      <ThemeSelect @change="saveChoice('theme', $event)" />
      <hr />

      <template v-if="language">
        <LanguageSelect @change="saveChoice('locale', $event)" />
        <hr />
      </template>

      <nav :aria-label="$t('aria.user-menu')" class="account-menu-nav">
        <template v-if="$slots.items">
          <slot name="items" v-bind="{ hideMenu }" />
          <hr />
        </template>

        <MenuList
          :list="signOutItems"
          button-size="lg"
          font-size="sm"
          icon-size="md"
        />
      </nav>
    </template>
  </UserMenu>
</template>

<style>
.user-menu-popover {
  .user-menu-content > hr,
  .account-menu-nav > hr {
    margin-block: 0;
  }

  .account-menu-user {
    display: grid;
    row-gap: 0.25rem;
    max-inline-size: min(20rem, 100vw - 2rem);
    overflow-wrap: anywhere;

    .account-menu-name-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      column-gap: 0.5rem;
    }

    .account-menu-after-name,
    .account-menu-under-name {
      color: var(--color-grey-text);
      font-size: var(--font-size-sm);
    }
  }
}
</style>
