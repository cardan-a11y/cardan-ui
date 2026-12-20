<template>
  <AppHeader class="the-header">
    <template #start>
      <MobileMenu shell class="left-menu" position="inline-start">
        <PlaygroundNav label="Menu" />
      </MobileMenu>

      <NuxtLink to="/" class="home-link">
        <CardanLogo product="UI" narrow-width="7.5rem" />
      </NuxtLink>
    </template>

    <template #end>
      <ThemeSwitch />
      <AccountMenu
        name="Cardan UI Demo"
        email="contact@cardan.com"
        initials="C"
        language
      >
        <template #after-name>
          <Chip label="Administrator" size="xs" lang="en" />
        </template>

        <template #under-name>Cardan</template>
      </AccountMenu>
    </template>
  </AppHeader>
</template>

<style>
.the-header {
  --app-header-gap: var(--space-sm);

  .home-link {
    display: grid;
  }
}

/* The header's own menu: the demos on /dialog keep MobileMenu's padding */
.mobile-dialog.left-menu {
  .dialog-content {
    padding-inline: var(--app-padding-inline);
  }
}
</style>
