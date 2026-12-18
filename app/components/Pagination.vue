<script setup lang="ts">
const {
  meta = undefined,
  lastPage = undefined,
  total: _total = undefined,
  pageSizes = [10, 20, 50, 100],
  label = undefined,
} = defineProps<{
  /** The `meta` of a paged API answer; takes the place of `last-page` */
  meta?: PaginationMeta | null;
  /** The page count of a list the page slices itself */
  lastPage?: number;
  /** @deprecated Never shown; goes in the next major */
  total?: number;
  pageSizes?: number[];
  loading?: boolean;
  hidePageSizes?: boolean;
  /** The navigation's name, "Pagination" by default: one of its own for each on a page with more than one */
  label?: string;
}>();

const { t } = useI18n();

const page = defineModel<number>('page', { default: 1 });
const perPage = defineModel<number>('perPage', { default: 10 });

const pageCount = computed(() => meta?.last_page ?? lastPage ?? 1);

const computedPageSizes = computed(() => {
  const sizes: { value: number; label: string }[] = [];
  pageSizes.map((item) => {
    sizes.push({
      value: item,
      label: `${item} ${t('pagination.per-page')}`,
    });
  });
  return sizes;
});

const navRef = useTemplateRef<HTMLElement>('nav');
const pageTextRef = useTemplateRef<HTMLElement>('pageText');

async function goToPage(pageNumber: number) {
  if (page.value === pageNumber) return;
  if (page.value && page.value < 1) return;

  page.value = pageNumber;
  await nextTick();
  moveFocusOn();
}

function moveFocusOn() {
  const buttons = Array.from(
    navRef.value?.querySelectorAll<HTMLButtonElement>('button') ?? [],
  );
  const active = document.activeElement as HTMLButtonElement | null;
  const index = active ? buttons.indexOf(active) : -1;
  if (index === -1 || !active?.disabled) return;

  const [first, previous, next] = buttons;
  const other = active === first || active === previous ? next : previous;
  if (other && !other.disabled) other.focus();
  else pageTextRef.value?.focus();
}
</script>

<template>
  <div class="pagination-wrapper">
    <nav
      ref="nav"
      class="pagination-nav"
      :aria-label="label ?? $t('pagination.heading')"
    >
      <Button
        icon="material-symbols:keyboard-double-arrow-left-rounded"
        :label="$t('pagination.first-page')"
        hide-label
        size="sm"
        variant="ghost"
        :disabled="loading || page === 1"
        @click="goToPage(1)"
      />

      <Button
        icon="material-symbols:chevron-left-rounded"
        :label="$t('pagination.prev-page')"
        hide-label
        size="sm"
        class="prev-page-button"
        :disabled="loading || page <= 1"
        @click="goToPage(page - 1)"
      />

      <div ref="pageText" class="current-page-wrapper" tabindex="-1">
        {{ $t('pagination.page-x-of-total', { page, total: pageCount }) }}
      </div>

      <Button
        icon="material-symbols:chevron-right-rounded"
        :label="$t('pagination.next-page')"
        hide-label
        size="sm"
        class="next-page-button"
        :disabled="loading || page >= pageCount || pageCount <= 1"
        @click="goToPage(page + 1)"
      />

      <Button
        icon="material-symbols:keyboard-double-arrow-right-rounded"
        :label="$t('pagination.last-page')"
        hide-label
        size="sm"
        variant="ghost"
        :disabled="loading || page >= pageCount || pageCount <= 1"
        @click="goToPage(pageCount)"
      />
    </nav>

    <slot name="default" />

    <div v-if="!hidePageSizes" class="pagination-page-size">
      <Select
        v-model.number="perPage"
        :options="computedPageSizes"
        :label="$t('pagination.per-page')"
        :disabled="loading"
        hide-label
        size="sm"
      />
    </div>
  </div>
</template>

<style>
.pagination-wrapper {
  width: 100%;
  position: relative;
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-xl);
  align-items: center;
  margin-block-start: var(--space-md);
  justify-content: center;

  @media (min-width: 640px) {
    justify-content: space-between;
  }

  .pagination-nav {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-xxs);
  }

  .current-page-wrapper {
    font-size: var(--font-size-sm);
    color: var(--color-grey-text);
    margin-inline: var(--space-md);
    user-select: none;
    -webkit-user-select: none;
    /* Focused by script only; a ring in forced-colors mode still, as on AuthPage */
    outline: 1px solid transparent;
  }

  .pagination-page-size {
    display: flex;
    align-items: center;
    gap: var(--space-xs);

    .select {
      font-size: var(--font-size-sm);
    }
  }
}
</style>
