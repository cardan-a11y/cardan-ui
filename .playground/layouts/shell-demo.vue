<script setup lang="ts">
// The arrangement from the page's meta, as a project's layout file sets it
const route = useRoute();
const arrangement = computed(
  () => route.meta.shellLayout as 'sidebar' | 'centered' | 'stacked' | 'none',
);
const layout = computed(() =>
  arrangement.value === 'none' ? undefined : arrangement.value,
);
const hasSidebar = computed(
  () => arrangement.value === 'sidebar' || arrangement.value === 'centered',
);

const contained = usePageContained();

const showsBand = useState('shell-demo-band', () => true);

const nav: MenuItem[] = shellArrangements.map((item) => ({
  id: item.id,
  label: item.label,
  to: item.to,
  icon: 'material-symbols:dashboard-outline-rounded',
}));

// Two links and a Popover, as a project's header nav
const headerNav: MenuItem[] = [
  ...nav.slice(0, 2),
  {
    id: 'more',
    label: 'More',
    icon: 'material-symbols:more-horiz',
    showArrowIcon: true,
    items: nav.slice(2),
  },
];
</script>

<template>
  <AppShell
    :layout="layout"
    :sidebar-beside="arrangement === 'sidebar' ? 'md' : 'lg'"
    :class="['shell-demo', `shell-demo--${arrangement}`]"
  >
    <AppHeader>
      <template #start>
        <MobileMenu
          v-if="layout"
          shell
          :list="nav"
          button-label="Arrangements"
          label="Arrangements menu"
          nav-label="Arrangements"
        />

        <Button
          variant="link"
          to="/layout"
          icon="material-symbols:arrow-left-alt-rounded"
          label="App layout"
        />
      </template>

      <MenuList
        v-if="arrangement === 'stacked'"
        :list="headerNav"
        aria-label="Arrangements"
        inline
        button-variant="topbar"
        font-size="sm"
        class="shell-demo-header-nav"
      />

      <template #end>
        <ThemeSwitch />
        <AccountMenu
          name="Cardan UI Demo"
          email="contact@cardan.com"
          initials="C"
          language
        />
      </template>
    </AppHeader>

    <AppBand>
      <section v-if="showsBand" aria-label="Demo band" class="shell-demo-band">
        <p class="shell-demo-band-text">
          A band under the header: it sticks with it.
        </p>
      </section>
    </AppBand>

    <AppSidebar v-if="hasSidebar" label="Demo sidebar">
      <template #header>
        <CardanLogo decorative />
      </template>

      <MenuList
        :list="nav"
        button-variant="sidebar"
        aria-label="Arrangements"
        class="shell-demo-nav"
      />
    </AppSidebar>

    <AppMain :contained="contained">
      <slot />
    </AppMain>

    <footer class="shell-demo-footer">
      <p class="shell-demo-footer-text">The footer, under main.</p>
    </footer>

    <AuthHosts />
  </AppShell>
</template>

<style>
.shell-demo {
  --app-sidebar-padding-inline: var(--space-sm);
  --app-sidebar-padding-block: var(--space-sm);
  --main-padding-block: var(--space-xxxl) 5rem;

  .shell-demo-band {
    padding: var(--space-sm) var(--app-padding-inline);
    border-block-end: 1px solid var(--color-accent-graphic);
    background-color: var(--color-accent-bg);
    color: var(--color-text);
  }

  .shell-demo-band-text {
    margin: 0;
    font-weight: var(--font-weight-semibold);
  }

  /* What the shell's menu replaces in `stacked`, from `sidebar-beside` */
  .shell-demo-header-nav {
    --menu-list-gap: var(--space-xl);

    display: var(--app-nav-display, block);
    margin-inline-start: var(--space-lg);
  }

  .shell-demo-nav {
    margin-block-start: var(--space-xxxl);
  }

  .shell-demo-footer {
    padding: var(--space-xxl) var(--app-padding-inline);
    border-block-start: 1px solid var(--color-grey-light);
    background-color: var(--color-grey-bg);
  }

  .shell-demo-footer-text {
    margin: 0;
  }
}
</style>
