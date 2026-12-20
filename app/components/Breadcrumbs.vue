<script setup lang="ts">
/**
 * The APG breadcrumb: a navigation with an ordered list of links, the last
 * item the current page, as text. The project decides the trail, home included.
 *
 * A trail repeats at the top of the pages, so the skip link has to land past
 * it: outside AppMain, or before the page's SkipTarget. It warns in
 * development when it is inside the skip link's target (`useSkipPast()`),
 * unless `in-content` says the trail is content, such as a folder's path.
 *
 * It keeps `--breadcrumbs-gap` (`--space-md`) under it, for the page's content
 * or its loading state alike; an `in-content` trail has no space of its own.
 */
const {
  items,
  label = undefined,
  inContent = false,
} = defineProps<{
  /** The trail in order; the last item is the current page. */
  items: BreadcrumbItem[];
  /** The name of the landmark; "Breadcrumb" in the page's language by default. */
  label?: string;
  /** The trail is part of the page's content, not its navigation: the skip link need not pass it. */
  inContent?: boolean;
}>();

const navRef = useTemplateRef<HTMLElement>('nav');
const skipPast = useSkipPast(navRef, 'Breadcrumbs', () => !inContent);
</script>

<template>
  <nav
    v-if="items.length"
    ref="nav"
    v-bind="skipPast"
    :aria-label="label ?? $t('aria.breadcrumb')"
    :class="['breadcrumbs', { 'breadcrumbs--in-content': inContent }]"
  >
    <ol role="list">
      <li v-for="(item, index) in items" :key="index" :lang="item.lang">
        <NuxtLink v-if="item.to && index < items.length - 1" :to="item.to">
          {{ item.label }}
        </NuxtLink>

        <span
          v-else
          :aria-current="index === items.length - 1 ? 'page' : undefined"
        >
          {{ item.label }}
        </span>
      </li>
    </ol>
  </nav>
</template>

<style>
/* Without specificity: a project's own margin wins in any stylesheet order */
:where(.breadcrumbs:not(.breadcrumbs--in-content)) {
  margin-block-end: var(--breadcrumbs-gap, var(--space-md));
}

.breadcrumbs {
  font-size: var(--font-size-sm);

  ol {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-xxs) var(--space-xs);
    list-style: none;
    padding: 0;
    margin: 0;
  }

  li {
    display: flex;
    align-items: baseline;
    gap: var(--space-xs);
    /* Target spacing (WCAG 2.5.8), also where the trail wraps */
    min-height: 1.5rem;
    overflow-wrap: anywhere;

    + li::before {
      content: '/' / '';
      color: var(--color-grey-graphic);
    }
  }

  a {
    color: var(--color-grey-text);
    /* Not left to the project: color alone does not tell a link (WCAG 1.4.1) */
    text-decoration: underline;

    &:hover {
      color: var(--color-text);
    }
  }

  [aria-current='page'] {
    color: var(--color-text);
  }
}
</style>
