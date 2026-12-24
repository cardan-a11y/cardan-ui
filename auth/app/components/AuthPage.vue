<script setup lang="ts">
/**
 * The frame of the sign-in pages: the Cardan symbol, title, description, the
 * form and an optional footer, centred in a frame of at least
 * `--auth-page-min-height`: the viewport less the header and 5rem by default.
 * A project whose layout has more around it sets that in its `main.css`.
 */
const {
  title = undefined,
  description = undefined,
  loading = false,
} = defineProps<{
  /** The page's h1. Leave it out when the content brings its own. */
  title?: string;
  description?: string;
  /** Only a spinner in the frame, until the content's height is known: centred, it would move */
  loading?: boolean;
}>();

const pageRef = useTemplateRef<HTMLDivElement>('page');

function focusPage() {
  if (!pageRef.value?.contains(document.activeElement)) pageRef.value?.focus();
}

let focusedAtOpen: Element | null = null;

// After an in-app navigation focus starts at the top, not in the form's field,
// unless the content has moved focus itself (the second factor's code field)
onMounted(() => {
  if (!window.history.state?.back) return;
  if (loading) focusedAtOpen = document.activeElement;
  else focusPage();
});

watch(
  () => loading,
  async (now) => {
    if (now || !focusedAtOpen) return;
    const before = focusedAtOpen;
    focusedAtOpen = null;
    await nextTick();
    const active = document.activeElement;
    const isOnShellOrBody = !!active?.contains(pageRef.value);
    if (active === before || isOnShellOrBody) focusPage();
  },
  { flush: 'post' },
);

defineExpose({
  /** Moves focus to the frame, unless it is in it: for content that replaced what had focus */
  focusPage,
});
</script>

<template>
  <div ref="page" class="auth-page" tabindex="-1">
    <div class="auth-page-content">
      <LoadingStatus class="visuallyhidden" :loading />

      <div v-if="loading" class="auth-page-loading">
        <Icon name="svg-spinners:90-ring-with-bg" />
      </div>

      <div v-else class="auth-page-copy">
        <span class="auth-page-logo">
          <CardanLogo form="symbol" height="1.5rem" decorative />
        </span>

        <h1 v-if="title" class="auth-page-title">{{ title }}</h1>

        <p v-if="description" class="auth-page-description">
          {{ description }}
        </p>

        <slot />

        <template v-if="$slots.footer">
          <Divider size-start="lg" size-end="lg" class="auth-page-divider" />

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
  padding: var(--space-xxl);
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

.auth-page-loading {
  display: grid;
  justify-items: center;
  font-size: var(--font-size-xxl);
}

.auth-page-logo {
  display: grid;
  place-items: center;
  width: 3rem;
  height: 3rem;
  margin-inline: auto;
  margin-block-end: var(--space-xl);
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
  font-size: var(--font-size-sm);

  a:hover {
    color: var(--color-accent-text);
  }
}
</style>
