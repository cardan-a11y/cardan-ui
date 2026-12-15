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

const showsBand = useState('shell-demo-band', () => true);

const nav: MenuItem[] = shellArrangements.map((item) => ({
  id: item.id,
  label: item.label,
  to: item.to,
  icon: 'material-symbols:dashboard-outline-rounded',
}));
</script>

<template>
  <AppShell
    :layout="layout"
    :sidebar-beside="arrangement === 'sidebar' ? 'md' : 'lg'"
    :class="['shell-demo', `shell-demo--${arrangement}`]"
  >
    <AppHeader>
      <template #start>
        <Button
          variant="link"
          to="/layout"
          icon="material-symbols:arrow-left-alt-rounded"
          label="App layout"
        />
      </template>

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

    <AppMain class="shell-demo-main">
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
  --app-sidebar-padding-inline: 0.75rem;
  --app-sidebar-padding-block: 0.75rem;

  .shell-demo-band {
    padding: 0.75rem var(--app-padding-inline);
    border-block-end: 1px solid var(--color-accent-graphic);
    background-color: var(--color-accent-bg);
    color: var(--color-text);
  }

  .shell-demo-band-text {
    margin: 0;
    font-weight: var(--font-weight-semibold);
  }

  .shell-demo-nav {
    margin-block-start: 2.5rem;
  }

  .shell-demo-main {
    padding-block: 2.5rem 5rem;
  }

  .shell-demo-footer {
    padding: 2rem var(--app-padding-inline);
    border-block-start: 1px solid var(--color-grey-light);
    background-color: var(--color-grey-bg);
  }

  .shell-demo-footer-text {
    margin: 0;
  }
}

.shell-demo--sidebar,
.shell-demo--stacked,
.shell-demo--none {
  .shell-demo-main {
    padding-inline: var(--app-padding-inline);
  }
}
</style>
