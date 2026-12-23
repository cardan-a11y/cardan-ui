<script setup lang="ts">
/** useQueryFilters() with usePagedList(): the filter and the page in the address */
type Criterion = { number: string; name: string; level: string };

const levels = [
  { value: '', label: 'All levels' },
  { value: 'A', label: 'Level A' },
  { value: 'AA', label: 'Level AA' },
  { value: 'AAA', label: 'Level AAA' },
];

const { draft, applied, apply, reset, paging } = useQueryFilters({
  level: queryParam.string(),
});

const { rows, meta, page, loading, errorData } = await usePagedList<Criterion>(
  'demo-criteria-shared',
  (paged, { signal }) =>
    $fetch('/api/demo/criteria', {
      query: { ...paged, 'filter[level]': applied.value.level },
      signal,
    }),
  { ...paging, perPage: 5 },
);

const top = useTemplateRef<HTMLElement>('top');
const { focusResults } = useResultsFocus(top);

watch([rows, errorData], () => focusResults());
</script>

<template>
  <div class="demo-query-filters">
    <Form class="demo-query-filters-form" @submit="apply()">
      <Select v-model="draft.level" :options="levels" label="Level" size="sm" />

      <ButtonGroup>
        <Button type="submit" label="Apply filter" size="sm" />
        <Button
          type="button"
          label="Reset filter"
          variant="secondary"
          size="sm"
          @click="reset()"
        />
      </ButtonGroup>
    </Form>

    <p class="fs-sm" role="status">{{ meta?.total ?? 0 }} success criteria</p>

    <ErrorMessage :data="errorData" />

    <div ref="top" class="demo-query-filters-results" tabindex="-1">
      <Table aria-label="Success criteria with a link to share" :loading>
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
      v-model:page="page"
      :meta
      :loading
      hide-page-sizes
      label="Pagination of the success criteria with a link to share"
    />
  </div>
</template>

<style>
.demo-query-filters {
  display: grid;
  gap: var(--space-md);

  > p {
    margin: 0;
  }
}

.demo-query-filters-form {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: var(--space-md);
}
</style>
