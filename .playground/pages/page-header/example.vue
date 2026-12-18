<script setup lang="ts">
useHead({ title: 'Audit of example.com' });

const route = useRoute();

const followers = [
  { id: 'markdown', label: 'MarkdownPreview' },
  { id: 'empty', label: 'EmptyMessage' },
  { id: 'list', label: 'List' },
] as const;

const follows = computed(
  () =>
    followers.find(({ id }) => id === route.query.follows)?.id ?? 'markdown',
);
</script>

<template>
  <div class="demo-page page-header-example">
    <PageHeader title="Audit of example.com" focusable>
      <p>The audit of the website, against WCAG 2.2 AA.</p>

      <template #actions>
        <Button
          variant="outline"
          icon="material-symbols:download-rounded"
          label="Download"
        />
        <Button variant="primary" label="Start the audit" />
      </template>
    </PageHeader>

    <MarkdownPreview
      v-if="follows === 'markdown'"
      content="The **scope** is the home page, the search and the checkout."
    />
    <EmptyMessage v-else-if="follows === 'empty'" text="No findings yet." />
    <ul v-else>
      <li>The home page</li>
      <li>The search</li>
    </ul>

    <nav aria-label="What follows the header" class="page-header-example-nav">
      <ButtonGroup>
        <Button
          v-for="follower in followers"
          :key="follower.id"
          variant="link"
          :to="{ query: { follows: follower.id } }"
          :label="follower.label"
          :aria-current="follows === follower.id ? 'page' : undefined"
        />
      </ButtonGroup>

      <Button
        variant="link"
        to="/page-header"
        icon="material-symbols:arrow-left-alt-rounded"
        label="Back to Page and section header"
      />
    </nav>
  </div>
</template>

<style>
.demo-page.page-header-example {
  .page-header-example-nav {
    display: grid;
    gap: var(--space-sm);
    margin-block-start: var(--space-xxxxl);
  }
}
</style>
