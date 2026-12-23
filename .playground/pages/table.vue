<script setup lang="ts">
import { wcagPrinciples } from '../data/wcag';

useHead({ title: 'Table, Pagination and Filter' });

const keyword = ref('');
const wcagLevel = ref<string[]>(['A', 'AA']);
const page = ref(1);
const pageSize = ref(10);
const tableSize = ref<TableSize>('md');
const tableFontSize = ref<FontSize>('sm');
const loading = ref(false);
const skeleton = ref(false);

const guidelines = computed(() =>
  wcagPrinciples.map((principle) => principle.guidelines).flat(),
);

const criteria = computed(() =>
  guidelines.value?.map((guideline) => guideline.criteria).flat(),
);

const filteredCriteria = computed(() =>
  criteria.value?.filter(
    (criterion) =>
      (wcagLevel.value?.length
        ? wcagLevel.value?.includes(criterion.level ?? '')
        : true) &&
      (criterion.name?.toLowerCase().includes(keyword.value.toLowerCase()) ||
        criterion.description
          ?.toLowerCase()
          .includes(keyword.value.toLowerCase()) ||
        criterion.number?.toLowerCase().includes(keyword.value.toLowerCase())),
  ),
);

const results = ref(filteredCriteria.value.slice(0, 10));

const rowActions: MenuItem[] = [
  { id: 'edit', label: 'Edit', icon: 'material-symbols:edit-outline-rounded' },
  {
    id: 'delete',
    label: 'Delete',
    icon: 'material-symbols:delete-outline-rounded',
  },
];

const wcagLevels = [
  {
    value: 'A',
    label: 'Level A',
  },
  {
    value: 'AA',
    label: 'Level AA',
  },
  {
    value: 'AAA',
    label: 'Level AAA',
  },
];

const tableFontSizes: { value: FontSize; label: string }[] = [
  {
    value: 'lg',
    label: 'lg',
  },
  {
    value: 'md',
    label: 'md',
  },
  {
    value: 'sm',
    label: 'sm',
  },
  {
    value: 'xs',
    label: 'xs',
  },
  {
    value: 'xxs',
    label: 'xxs',
  },
];

const tableSizes: { value: TableSize; label: string }[] = [
  {
    value: 'md',
    label: 'md',
  },
  {
    value: 'sm',
    label: 'sm',
  },
  {
    value: 'xs',
    label: 'xs',
  },
];

const rules = [
  {
    title: 'A name for the table',
    text: 'aria-label becomes a caption that only screen readers get.',
  },
  {
    title: 'loading',
    text: 'Sets aria-busy on the table and dims its rows.',
  },
  {
    title: 'skeleton',
    text: 'Shows placeholder rows in place of the rows: skeleton-rows by skeleton-cols, 10 by 3 by default.',
  },
  {
    title: 'Wider than the page',
    text: 'The table scrolls sideways inside its wrapper.',
  },
];

const linkRows = [
  {
    to: '/details-list',
    name: 'Details list',
    text: 'Labels with their values',
  },
  { to: '/row-list', name: 'Row list', text: 'Rows with a line between them' },
  { to: '/nav-tabs', name: 'Nav tabs', text: 'Pages as a row of tabs' },
];

const pagedListExample = `const { rows, meta, page, perPage, loading, errorData, goTo } =
  await usePagedList<Criterion>(
    'criteria',
    (paging, { signal }) =>
      client('/api/criteria', {
        query: { ...paging, 'filter[level]': level.value || undefined },
        signal,
      }),
    { perPage: 5, watch: [level] },
  );

<Pagination
  v-model:per-page="perPage"
  :page
  :meta
  :loading
  @update:page="turnPage"
/>`;

const queryFiltersExample = `const { draft, applied, apply, reset, paging } = useQueryFilters({
  level: queryParam.string(),
  categories: queryParam.list(),
  draft: queryParam.boolean(false),
});

const { rows, meta, page, errorData } = await usePagedList<Criterion>(
  'criteria',
  (paged, { signal }) =>
    client('/api/criteria', {
      query: { ...paged, 'filter[level]': applied.value.level },
      signal,
    }),
  paging,
);

const { focusResults } = useResultsFocus(top);
watch([rows, errorData], () => focusResults());

<Form @submit="apply()">
  <Select v-model="draft.level" :options="levels" label="Level" />
  <Button type="submit" label="Apply filter" />
  <Button type="button" label="Reset filter" @click="reset()" />
</Form>

<Pagination v-model:page="page" :meta hide-page-sizes />`;

function handlePageChange(pageNumber: number) {
  const start = (pageNumber - 1) * pageSize.value;
  const end = start + pageSize.value;
  results.value = filteredCriteria.value.slice(start, end);
}

function handleFilter() {
  page.value = 1;
  handlePageChange(page.value);
}
</script>

<template>
  <div class="demo-page table-page">
    <PageHeader title="Table">
      <template #before>
        <p class="demo-eyebrow">Data</p>
      </template>

      <template #actions>
        <Popover icon="material-symbols:settings-rounded" :max-width="480">
          <div class="popover-settings-content">
            <h2>Props</h2>

            <div class="props-wrapper">
              <Select
                v-model="tableSize"
                :options="tableSizes"
                label="size"
                size="sm"
              />
              <Select
                v-model="tableFontSize"
                :options="tableFontSizes"
                label="fontSize"
                size="sm"
              />
              <Switch v-model="loading" label="loading" />
              <Switch v-model="skeleton" label="skeleton" />

              <code
                >{{`<Table
                  size="${tableSize}"
                  font-size="${tableFontSize}"
                  :loading="${loading}"
                  :skeleton="${skeleton}"
                />`}}</code
              >
            </div>
          </div>
        </Popover>
      </template>
    </PageHeader>
    <p class="demo-lead">
      A
      <Button
        to="https://www.w3.org/WAI/ARIA/apg/patterns/table"
        label="table"
        variant="link"
        target="_blank"
      />
      is static rows and cells, not a widget: its cells take no focus. An
      interactive one follows the APG
      <Button
        to="https://www.w3.org/WAI/ARIA/apg/patterns/grid"
        label="Grid Pattern"
        variant="link"
        target="_blank"
      />.
    </p>

    <ul role="list" class="demo-grid demo-tips">
      <li v-for="rule in rules" :key="rule.title" class="demo-tile">
        <strong>{{ rule.title }}</strong>
        <span>{{ rule.text }}</span>
      </li>
    </ul>

    <section class="demo-section" aria-labelledby="table-criteria">
      <h2 id="table-criteria">Filter, table and pagination</h2>
      <p class="demo-hint">
        The page filters and slices the rows itself. Pagination holds
        <code>v-model:page</code> and <code>v-model:per-page</code> and takes
        <code>last-page</code> and <code>page-sizes</code>. A list that an API
        pages passes the answer's <code>meta</code> (the global type
        <code>PaginationMeta</code>) in place of <code>last-page</code>:
        <code>&lt;Pagination v-model:page="page" :meta="users?.meta" /&gt;</code
        >, and <code>usePagedList()</code> below holds the rest. The filter is a
        ComboBox with <code>multiple</code>.
      </p>

      <Card>
        <div class="topbar-wrapper">
          <ComboBox
            v-model="wcagLevel"
            multiple
            :options="wcagLevels"
            label="WCAG level filter"
            hide-label
            placeholder="All levels"
            @update:model-value="handleFilter()"
          />

          <Search
            v-model="keyword"
            :hide-label="true"
            label="Search"
            placeholder="search criteria"
            @submit="handleFilter()"
            @reset="handleFilter()"
          />
        </div>

        <Table
          :size="tableSize"
          :font-size="tableFontSize"
          :loading="loading"
          :skeleton="skeleton"
        >
          <thead>
            <tr>
              <th scope="col" colspan="2">WCAG success criterion</th>
              <th scope="col">Description</th>
              <th scope="col">Level</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>

          <tbody>
            <tr v-for="sc in results" :key="sc.id">
              <th scope="row">{{ sc.number }}</th>
              <td class="sc-name">{{ sc.name }}</td>
              <td>{{ sc.description }}</td>
              <td>
                <Chip :label="sc.level" size="sm" color="accent" />
              </td>
              <td>
                <Popover
                  :label="`Actions for ${sc.number}`"
                  :list="rowActions"
                />
              </td>
            </tr>
          </tbody>
        </Table>

        <Pagination
          v-model:page="page"
          v-model:per-page="pageSize"
          :page-sizes="[5, 10, 20, 50, 100]"
          :last-page="Math.ceil(filteredCriteria.length / pageSize)"
          @update:page="handlePageChange"
          @update:per-page="handleFilter()"
        />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="table-paged">
      <h2 id="table-paged">A list that an API pages</h2>
      <p class="demo-hint">
        <code>usePagedList()</code> holds what every list from a Laravel API
        repeats around its request: the page, the page size, the reload and the
        return to page 1. You give it a key, as for <code>useAsyncData()</code>,
        and the request itself. The request receives <code>page</code> and
        <code>per_page</code> for its query, and a <code>signal</code> that
        aborts it once a newer request replaces it. It returns the API's
        <code>{ data, meta }</code>.
      </p>
      <p class="demo-hint">
        Each change sends one request. Another page loads that page. Another
        page size, or a change of a source in <code>watch</code> such as a
        filter or the sort order, loads page 1. Only the answer to the last
        request counts. The rows stay while the next page loads and when it
        fails, and a page that no longer exists, such as after a delete, gives
        way to the last page.
      </p>

      <Card>
        <DemoPagedList />
      </Card>

      <pre><code>{{ pagedListExample }}</code></pre>

      <h3>What it returns</h3>
      <ul class="demo-hint">
        <li>
          <code>rows</code> and <code>meta</code> are the answer's rows and its
          <code>PaginationMeta</code>, which Pagination takes whole.
        </li>
        <li>
          <code>page</code> and <code>perPage</code> are refs that Pagination
          can write with <code>v-model</code>.
        </li>
        <li>
          <code>goTo(page)</code> resolves once the page is shown, and
          <code>refresh()</code> loads the current page again. Focus stays with
          your page: call <code>focusResults()</code> of
          <code>useResultsFocus()</code> after <code>goTo()</code>, as this
          example does.
        </li>
        <li>
          <code>loading</code> is true while any request runs.
          <code>loaded</code> turns true at the first answer, a failure
          included, so <code>:skeleton="!loaded"</code> shows Table's
          placeholder rows until then.
        </li>
        <li>
          <code>errorData</code> is the failure for ErrorMessage, and
          <code>error</code> the same failure as <code>useAsyncData()</code>
          gives it.
        </li>
      </ul>

      <h3>Options</h3>
      <ul class="demo-hint">
        <li>
          <code>perPage</code> is the page size, 10 by default. Pass a ref of
          your own, such as one from the user's preferences, and a new size is
          written to it.
        </li>
        <li>
          <code>page</code> takes a ref of your own for the page. The composable
          does nothing with the route's query itself:
          <code>useQueryFilters()</code>, in the next section, keeps the page in
          the address.
        </li>
        <li><code>watch</code> lists what else the request reads.</li>
        <li>
          <code>enabled</code> holds the request back while it is false. Name
          what it depends on in <code>watch</code> too, so the list loads once
          it turns true, at the page your <code>page</code> ref holds.
        </li>
        <li>
          <code>lazy</code> does not hold the navigation until the first page is
          in, and <code>server: false</code> loads the first page in the browser
          only.
        </li>
        <li>
          <code>correctPage</code> is for a <code>page</code> that follows
          something of your own, such as the address. A change in
          <code>watch</code> then loads the page your ref holds, in place of
          page 1, and a page past the last one is handed to this function, in
          place of a write to <code>page</code>.
          <code>useQueryFilters()</code> sets it for you.
        </li>
      </ul>
    </section>

    <section class="demo-section" aria-labelledby="table-query">
      <h2 id="table-query">Filters and the page in the address</h2>
      <p class="demo-hint">
        <code>useQueryFilters()</code> keeps a list's filters and its page
        number in the query of the address, so the link in the address bar shows
        the same list to whoever opens it, and the browser's Back button returns
        to the filters before. You describe each filter once, with
        <code>queryParam</code>: its name is the parameter's name, and its kind
        says how the text in the address becomes a value.
      </p>
      <p class="demo-hint">
        The filter form edits a draft. Nothing is sent and the address stays as
        it is until the form is submitted. <code>apply()</code> then writes the
        draft to the address as one history entry, on page 1, and
        <code>reset()</code> does the same with every default. A value equal to
        its default is left out of the address, so a list without filters has a
        clean link. Apply the filter below, turn a page, and try Back and
        Forward, or open the address in another tab.
      </p>

      <Card>
        <DemoQueryFilters />
      </Card>

      <pre><code>{{ queryFiltersExample }}</code></pre>

      <h3>What it returns</h3>
      <ul class="demo-hint">
        <li>
          <code>applied</code> holds the filters as the address has them. The
          request reads it. It changes only when a filter changes, not when the
          page or the hash does.
        </li>
        <li>
          <code>draft</code> holds the same values for the form's fields, with
          <code>v-model</code>. It follows the address, so after Back the form
          shows the filters of the list on screen.
        </li>
        <li>
          <code>apply()</code> and <code>reset()</code> resolve once the address
          has changed, and answer whether it did: <code>false</code> means the
          draft already was what the address says, and nothing loads.
        </li>
        <li>
          <code>page</code> is the page number in the parameter
          <code>page</code>, 1 without one. Writing it adds a history entry.
        </li>
        <li>
          <code>paging</code> holds the options that connect
          <code>usePagedList()</code> to the address: <code>page</code>,
          <code>watch</code> and <code>correctPage</code>. Spread it into the
          options, next to your own. A page past the last one is replaced in the
          address without a history entry, so Back does not return to a page
          that does not exist.
        </li>
      </ul>

      <h3>The kinds of parameter</h3>
      <ul class="demo-hint">
        <li>
          <code>queryParam.string()</code>, <code>queryParam.number()</code> and
          <code>queryParam.boolean()</code> hold one value, or
          <code>undefined</code> for none. Each takes a default. Text in the
          address that is no value of its kind, such as
          <code>?sample=twelve</code> for a number, counts as none.
        </li>
        <li>
          A filter with a default can still be cleared:
          <code>queryParam.boolean(false)</code> is <code>false</code> without
          the parameter, <code>true</code> for <code>?draft=true</code> and
          <code>undefined</code> for the empty <code>?draft=</code>.
        </li>
        <li>
          <code>queryParam.list()</code> holds several values in one parameter,
          joined by commas, such as <code>?categories=wcag,pdf</code>. It is
          meant for slugs and ids, which contain no comma.
        </li>
        <li>
          A filter of another kind is an object of your own with a
          <code>default</code>, a <code>parse(text)</code> and a
          <code>serialize(value)</code>.
        </li>
      </ul>

      <h3>What stays with your page</h3>
      <ul class="demo-hint">
        <li>
          Focus. The list changes in place, also after Back, so bring it to the
          reader with <code>useResultsFocus()</code> once the rows have changed
          or the request has failed, as this example does. Pagination moves
          focus off a button it disables only when <code>page</code> changes at
          once, and here it changes after the navigation.
        </li>
        <li>
          What a visitor may filter on. A shared link can name any parameter, so
          the request sends only the filters this reader may use, and the API
          decides what they may see.
        </li>
        <li>
          Secrets. The address is shared, logged and kept in the history: a key
          or a token never goes in a filter.
        </li>
      </ul>
    </section>

    <section class="demo-section" aria-labelledby="table-links">
      <h2 id="table-links">A cell that is one link</h2>
      <p class="demo-hint">
        A Button with <code>stretched</code> in a <code>th</code> or
        <code>td</code> covers that cell, not the row: the cell notices it and
        positions itself. Its focus ring is drawn inside the cell, where the
        table's sideways scroll cannot cut it off. Another link or button in the
        row keeps its own cell.
      </p>

      <Card>
        <Table aria-label="Components">
          <thead>
            <tr>
              <th scope="col">Component</th>
              <th scope="col">What it is</th>
            </tr>
          </thead>

          <tbody>
            <tr v-for="row in linkRows" :key="row.to">
              <th scope="row">
                <Button
                  :to="row.to"
                  :label="row.name"
                  variant="link"
                  stretched
                />
              </th>
              <td>{{ row.text }}</td>
            </tr>
          </tbody>
        </Table>
      </Card>

      <pre><code>&lt;th scope="row"&gt;
  &lt;Button to="/row-list" label="Row list" variant="link" stretched /&gt;
&lt;/th&gt;</code></pre>
    </section>
  </div>
</template>

<style>
.demo-page.table-page {
  .card {
    margin-block-end: 0;
  }

  pre {
    margin-block: var(--space-xl) 0;
  }

  .topbar-wrapper {
    margin-block: var(--space-xs) var(--space-md);
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: var(--space-xs);

    .search-form {
      flex-grow: 9;
    }
  }
}
</style>
