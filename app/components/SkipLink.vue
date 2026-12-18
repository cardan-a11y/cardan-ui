<script setup lang="ts">
/**
 * Moves focus to its target itself, not by a change of address: a hash
 * navigation runs the middleware and, on the error page, clears the error.
 */
const { links = [{ href: '#main' }] } = defineProps<{
  links?: SkipLinkItem[];
}>();

function skip(event: MouseEvent, href: string) {
  const target = href.startsWith('#')
    ? document.getElementById(decodeURIComponent(href.slice(1)))
    : null;
  if (!target) return;

  target.focus({ preventScroll: true });
  if (document.activeElement !== target) return;

  event.preventDefault();
  target.scrollIntoView({ block: 'start' });
}
</script>

<template>
  <template v-for="link in links" :key="link.href">
    <a :href="link.href" class="skip-link" @click="skip($event, link.href)">
      {{ link.label || $t('aria.skip-to-main-content') }}
    </a>
  </template>
</template>

<style>
.skip-link {
  position: absolute;
  z-index: 9;
  inset-inline: 0;
  inset-block-start: 0;
  margin-inline: auto;
  width: max-content;
  font-weight: var(--font-weight-semibold);
  font-size: var(--font-size-xs);
  background-color: var(--color-white);
  color: var(--color-text);
  border-radius: 8px;
  padding: var(--space-xs) var(--space-md);
  transform: translateY(-100%);
  text-decoration-color: transparent;
  transition-property: color, background-color, transform;
  transition-duration: var(--duration-md);

  &:focus {
    outline: 2px solid var(--focus-color);
    outline-offset: -1px;
    transform: translateY(1rem);
  }
}
</style>
