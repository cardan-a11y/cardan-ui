<script setup lang="ts">
/**
 * The frame of the sign-in pages: the Cardan symbol, title, description, the
 * form and an optional footer, centred in a frame of at least
 * `--auth-page-min-height`: the viewport less the header and 5rem by default.
 * A project whose layout has more around it sets that in its `main.css`.
 */
const { title = undefined, description = undefined } = defineProps<{
  /** The page's h1. Leave it out when the content brings its own. */
  title?: string;
  description?: string;
}>();

const pageRef = useTemplateRef<HTMLDivElement>('page');

// After an in-app navigation focus starts at the top, not in the form's field,
// unless the content has moved focus itself (the second factor's code field)
onMounted(() => {
  if (
    window.history.state?.back &&
    !pageRef.value?.contains(document.activeElement)
  ) {
    pageRef.value?.focus();
  }
});
</script>

<template>
  <div ref="page" class="auth-page" tabindex="-1">
    <div class="auth-page-content">
      <div class="auth-page-copy">
        <span class="auth-page-logo">
          <CardanLogo form="symbol" height="1.5rem" decorative />
        </span>

        <h1 v-if="title" class="auth-page-title">{{ title }}</h1>

        <p v-if="description" class="auth-page-description">
          {{ description }}
        </p>

        <slot />

        <template v-if="$slots.footer">
          <Divider size-start="xxl" size-end="md" class="auth-page-divider" />

          <p class="auth-page-footer">
            <slot name="footer" />
          </p>
        </template>
      </div>
    </div>
  </div>
</template>

<style>
.auth-page {
  margin-inline: auto;
  outline: 1px solid transparent;
}

.auth-page-content {
  --color-ghost-hover-bg: var(--color-bg);
  /* The password requirements on the page colour, set off from this frame's */
  --password-requirements-bg: var(--color-bg);
  display: grid;
  min-height: var(
    --auth-page-min-height,
    calc(100svh - var(--app-header-height) - 5rem)
  );
  /* At least 18rem where it fits, the full width below that, at most 28rem */
  grid-template-columns: minmax(min(18rem, 100%), 28rem);
  place-content: center;
  padding: 2rem;
  border-radius: var(--radius-xl);
  background-color: var(--color-secondary);

  /* The frame is --color-secondary, the Divider's line colour in light mode */
  .auth-page-divider {
    border-block-start-color: var(--color-card-bg);
  }

  /* Its own title, or the h1 of the challenge or setup flow inside it */
  h1 {
    font-size: var(--font-size-xxl);
  }
}

.auth-page-logo {
  display: grid;
  place-items: center;
  width: 3rem;
  height: 3rem;
  margin-inline: auto;
  margin-block-end: 1.5rem;
  border-radius: var(--radius-lg);
  background-color: var(--color-white);
}

.auth-page-title {
  margin-block-end: 0;
  text-align: center;
}

.auth-page-description {
  margin-inline: auto;
  margin-block-end: var(--flow-xxl);
  text-align: center;
}

.auth-page-footer {
  margin-block: 0;
  text-align: center;
  font-weight: var(--font-weight-medium);
  font-size: var(--font-size-sm);
  color: var(--color-grey-text);

  a:hover {
    color: var(--color-accent-text);
  }
}
</style>
