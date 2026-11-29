<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';

/**
 * The account menu in the header, on UserMenu. For a signed-in user: the name
 * (the `name` slot replaces its line, to add roles) and e-mail address,
 * ThemeSelect, LanguageSelect with `language`, the app's own links in `items`
 * (a MenuList; `hideMenu` closes the menu) and signing out through
 * LogoutDialog, which the layout mounts (AuthHosts). With `guest`: the
 * settings, `items` and a link to sign in that returns to this page. The
 * name, the address and the initials come from `useAuth()` unless given;
 * `icon` replaces the initials on the trigger (a guest gets an account icon).
 */
const {
  name = undefined,
  email = undefined,
  initials = undefined,
  avatar = undefined,
  icon = undefined,
  guest = false,
} = defineProps<{
  name?: string;
  email?: string;
  initials?: string;
  avatar?: string;
  icon?: string;
  language?: boolean;
  guest?: boolean;
}>();

defineSlots<{
  name?: (props: { userName?: string }) => unknown;
  items?: (props: { hideMenu: () => void }) => unknown;
}>();

const { t } = useI18n();
const route = useRoute();
const { user, userName, userInitials } = useAuth();
const { open: openLogoutDialog } = useLogoutDialog();
const menuRef = useTemplateRef<UserMenuComponent>('menu');

const showMenu = ref(false);

const shownName = computed(() => name ?? userName.value);
// `AuthUser` is each app's own payload: the layer cannot declare `email` on it
const shownEmail = computed(
  () => email ?? (user.value?.data as { email?: string } | undefined)?.email,
);
const shownIcon = computed(
  () => icon ?? (guest ? 'material-symbols:person-outline-rounded' : undefined),
);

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

function signInLocation(): RouteLocationRaw {
  const { onAuthOnly, keepRequestedRoute } = useSanctumConfig().redirect;
  const path = onAuthOnly || '/login';
  return keepRequestedRoute && route.path !== path
    ? { path, query: { redirect: route.fullPath } }
    : { path };
}

const accountItems = computed<MenuItem[]>(() => [
  guest
    ? {
        id: 'sign-in',
        label: t('general.sign-in'),
        icon: 'material-symbols:login-rounded',
        to: signInLocation(),
        onClick: () => (showMenu.value = false),
      }
    : {
        id: 'sign-out',
        label: t('general.sign-out'),
        icon: 'material-symbols:logout-rounded',
        onClick: signOut,
      },
]);

// The app's MenuList and the account item share one landmark
provide(menuListNestedKey, true);

defineExpose({ hideMenu, focusMenu });
</script>

<template>
  <UserMenu
    ref="menu"
    v-model="showMenu"
    :avatar="avatar"
    :icon="shownIcon"
    :initials="initials ?? userInitials"
  >
    <template #default>
      <template v-if="!guest && (shownName || shownEmail)">
        <div class="user-info-wrapper account-menu-user">
          <slot name="name" :user-name="shownName">
            <span v-if="shownName" class="user-name">{{ shownName }}</span>
          </slot>
          <span v-if="shownEmail" class="user-email">{{ shownEmail }}</span>
        </div>
        <hr />
      </template>

      <ThemeSelect />
      <hr />

      <template v-if="language">
        <LanguageSelect />
        <hr />
      </template>

      <nav :aria-label="$t('aria.user-menu')" class="account-menu-nav">
        <template v-if="$slots.items">
          <slot name="items" v-bind="{ hideMenu }" />
          <hr />
        </template>

        <MenuList
          :list="accountItems"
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
  .account-menu-user {
    display: grid;
    max-inline-size: min(20rem, 100vw - 2rem);
    overflow-wrap: anywhere;
  }
}
</style>
