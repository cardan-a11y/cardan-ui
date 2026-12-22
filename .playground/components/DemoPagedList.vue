<script setup lang="ts">
/** usePagedList() around a paged API: another page, another page size and a filter */
type Criterion = { number: string; name: string; level: string };

const level = ref('');
const levels = [
  { value: '', label: 'All levels' },
  { value: 'A', label: 'Level A' },
  { value: 'AA', label: 'Level AA' },
  { value: 'AAA', label: 'Level AAA' },
];

const { rows, meta, page, perPage, loading, errorData, goTo } =
  await usePagedList<Criterion>(
    'demo-criteria',
    (paging, { signal }) =>
      $fetch('/api/demo/criteria', {
        query: { ...paging, 'filter[level]': level.value || undefined },
        signal,
      }),
    { perPage: 5, watch: [level] },
  );

const top = useTemplateRef<HTMLElement>('top');
const { focusResults } = useResultsFocus(top);

async function turnPage(next: number) {
  await goTo(next);
  await focusResults();
}
</script>

<template>
  <div class="demo-paged-list">
    <Select v-model="level" :options="levels" label="Level" size="sm" />

    <p class="fs-sm" role="status">{{ meta?.total ?? 0 }} success criteria</p>

    <ErrorMessage :data="errorData" />

    <div ref="top" class="demo-paged-list-results" tabindex="-1">
      <Table aria-label="Success criteria from an API" :loading>
        <thead>
          <tr>
            <th scope="col">Number</th>
            <th scope="col">Success criterion</th>
            <th scope="col">Level</th>
          </tr>
        </thead>

        <tbody>
          <tr v-for="criterion in rows" :key="criterion.number">
            <th scope="row">{{ criterion.number }}</th>
            <td>{{ criterion.name }}</td>
            <td>{{ criterion.level }}</td>
          </tr>
        </tbody>
      </Table>
    </div>

    <Pagination
      v-if="rows.length"
      v-model:per-page="perPage"
      :page
      :meta
      :loading
      :page-sizes="[5, 10, 20]"
      label="Pagination of the success criteria from an API"
      @update:page="turnPage"
    />
  </div>
</template>

<style>
.demo-paged-list {
  display: grid;
  gap: var(--space-md);

  > p {
    margin: 0;
  }
}
</style>
