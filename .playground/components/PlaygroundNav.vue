<script setup lang="ts">
const { label = 'Components' } = defineProps<{
  /** The name of the navigation landmark */
  label?: string;
}>();

const id = useId();
const route = useRoute();

function current({ to, exact }: { to: string; exact?: boolean }) {
  if (route.path === to) return 'page';
  if (exact || to === '/') return undefined;

  return route.path.startsWith(`${to}/`) ? 'true' : undefined;
}
</script>

<template>
  <nav class="playground-nav" :aria-label="label">
    <div v-for="group in navGroups" :key="group.id">
      <h2 :id="`${id}-${group.id}`">{{ group.label }}</h2>

      <ul role="list" :aria-labelledby="`${id}-${group.id}`">
        <li v-for="item in group.items" :key="item.id">
          <NuxtLink :to="item.to" :aria-current="current(item)">
            {{ item.label }}
          </NuxtLink>
        </li>
      </ul>
    </div>
  </nav>
</template>

<style>
.playground-nav {
  display: grid;
  gap: var(--space-xxl);
  min-inline-size: 12.5rem;
  padding-inline-end: var(--space-sm);

  h2 {
    margin-block: 0 0.375rem;
    padding-inline: var(--space-sm);
    color: var(--color-grey-text);
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-semibold);
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }

  ul {
    display: grid;
    gap: 0.125rem;
  }

  a {
    display: block;
    padding: var(--space-xs) var(--space-sm);
    border-radius: var(--radius-md);
    font-weight: var(--font-weight-medium);
    line-height: var(--line-height-ui);
    text-decoration: none;
    outline-offset: -2px;

    &:hover,
    &[aria-current] {
      background-color: var(--color-accent-bg);
    }

    &[aria-current] {
      color: var(--color-accent-text);
      font-weight: var(--font-weight-semibold);
    }
  }
}
</style>
