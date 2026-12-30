<script setup lang="ts">
const route = useRoute();

const isAuthSubpage = computed(() => isAuthPage(route.path));
const contained = usePageContained();
</script>

<template>
  <AppShell layout="centered" class="playground-shell">
    <TheHeader />

    <AppSidebar>
      <PlaygroundNav />
    </AppSidebar>

    <AppMain :contained="contained">
      <Button
        v-if="isAuthSubpage"
        variant="link"
        to="/auth"
        icon="material-symbols:arrow-left-alt-rounded"
        label="Back to Auth UI"
        class="auth-back-link"
      />

      <slot />
    </AppMain>

    <AuthHosts />
  </AppShell>
</template>

<style>
:root {
  --app-header-height: 4rem;
  --app-padding-block: var(--space-xxxl);
  --main-padding-block: var(--app-padding-block);
}

main {
  /* main has the spacing above already */
  --error-page-padding-block: 0 5rem;

  container-type: inline-size;
}

h2 {
  font-size: var(--font-size-xxl);
}

h3 {
  font-size: var(--font-size-lg);
}

.playground-shell {
  --app-sidebar-width: max-content;
  --app-sidebar-padding-inline: 0px;
  --app-sidebar-padding-block: var(--app-padding-block);
  --app-sidebar-border-color: transparent;
  --app-sidebar-bg: transparent;
  --app-shell-sidebar-gap: var(--space-xxxxl);
}

.auth-back-link {
  margin-block-end: var(--space-xl);
}

.demo-description {
  margin-block-end: var(--space-xxxxl);
}

.demo-page {
  padding-block-end: 5rem;

  /* The page's title, not a Dialog's: Dialog is not teleported */
  h1:not(:where(dialog h1)) {
    font-size: var(--font-size-xxxl);
  }

  ul > li > ul {
    margin-block: var(--space-xxs);
  }

  blockquote {
    p {
      font-style: normal;
    }
  }

  .card-cols {
    --gap: var(--space-md);
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-xl);

    > * {
      flex-grow: 1;
      flex-basis: calc(50% - var(--gap));
      min-width: 240px;
    }
  }

  .c-grey-text {
    .button {
      color: var(--color-text);

      &:hover {
        color: var(--color-accent-text);
      }
    }
  }

  .a11y-list {
    > li {
      margin-block-end: 0.125rem;

      &::marker {
        color: var(--color-accent-graphic);
      }
    }
  }

  /* A default: a page's own class on a card wins, whatever the order */
  :where(.card) {
    margin-block-end: var(--space-xl);
  }

  p {
    a {
      &:hover {
        color: var(--color-accent-text);
      }
    }
  }

  .popover-settings-content {
    padding: var(--space-xl);

    h2 {
      font-size: var(--font-size-md);
      margin-block-start: 0;
      margin-block-end: var(--space-xs);
    }

    :has(+ h2) {
      margin-block-end: var(--space-xl);
    }

    .props-wrapper {
      display: grid;
      gap: var(--space-md);
    }
  }
}
</style>
