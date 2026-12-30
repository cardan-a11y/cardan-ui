<script setup lang="ts">
import type { VNode } from 'vue';

/** The page's `<ChangelogEntry>` blocks, ten per page, newest first as written */
const slots = defineSlots<{ default(): VNode[] }>();

const RELEASES_PER_PAGE = 10;

const { page: pageInAddress } = useQueryFilters({});

// Called while rendering only: a slot read in setup warns
const entries = () =>
  slots.default().filter((entry) => typeof entry.type === 'object');
const lastPage = () =>
  Math.max(1, Math.ceil(entries().length / RELEASES_PER_PAGE));

// A static build's HTML is always page 1: hydrate that, then show the address's page
const hydrated = ref(import.meta.client && !useNuxtApp().isHydrating);
onMounted(() => (hydrated.value = true));

const page = computed({
  get: () => (hydrated.value ? Math.min(pageInAddress.value, lastPage()) : 1),
  set: (number) => (pageInAddress.value = number),
});

const releases = () =>
  entries().slice(
    (page.value - 1) * RELEASES_PER_PAGE,
    page.value * RELEASES_PER_PAGE,
  );

const releasesRef = useTemplateRef<HTMLElement>('releasesRef');
const { focusResults } = useResultsFocus(releasesRef);
watch(pageInAddress, () => focusResults());
</script>

<template>
  <section
    ref="releasesRef"
    class="changelog-releases"
    tabindex="-1"
    :aria-label="`Releases, page ${page} of ${lastPage()}`"
  >
    <component
      :is="release"
      v-for="release in releases()"
      :key="release.props?.v"
    />
  </section>

  <Pagination
    v-if="lastPage() > 1"
    v-model:page="page"
    class="changelog-pagination"
    :last-page="lastPage()"
    hide-page-sizes
    label="Changelog pages"
  />
</template>

<style>
.changelog-releases {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-xxl);

  /* Focused by script only: no ring, one in forced colors */
  &:focus {
    outline: 1px solid transparent;
  }

  /* The gap spaces the releases, not the margin a card has on a demo page */
  .changelog-entry {
    margin-block-end: 0;
  }
}

.changelog-pagination {
  margin-block-start: var(--space-xxl);
}
</style>
