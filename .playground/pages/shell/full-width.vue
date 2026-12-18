<script setup lang="ts">
definePageMeta({
  layout: 'shell-demo',
  shellLayout: 'stacked',
  fullWidth: true,
});

// `?status=404` answers with that error page, which keeps the content box
const route = useRoute();
if (route.query.status) {
  throw showError({ status: Number(route.query.status) });
}

useHead({ title: 'AppShell: A page with full-width parts' });

const sections = ['Perceivable', 'Operable', 'Understandable', 'Robust'];
</script>

<template>
  <div class="full-width-page">
    <div class="full-width-page-hero">
      <PageContainer>
        <p class="demo-eyebrow">AppShell layout</p>
        <h1 class="full-width-page-title">A page with full-width parts</h1>
        <p class="demo-lead">
          This page turns AppMain's content box off with
          <code>definePageMeta({ fullWidth: true })</code>: the layout renders
          AppMain without <code>contained</code>. Its coloured bands run from
          edge to edge, and each centred part is a PageContainer, as wide as the
          content of the other pages and with the same padding at its sides.
        </p>

        <Button variant="link" to="/layout" label="Back to App layout" />
      </PageContainer>
    </div>

    <PageContainer as="section" aria-labelledby="full-width-principles">
      <h2 id="full-width-principles" class="full-width-page-heading">
        Principles
      </h2>

      <Card
        v-for="section in sections"
        :key="section"
        class="full-width-page-card"
      >
        <h3>{{ section }}</h3>

        <p>
          Information and user interface components must be presentable to users
          in ways they can perceive, operate and understand.
        </p>
      </Card>
    </PageContainer>

    <div class="full-width-page-band">
      <PageContainer>
        <p class="full-width-page-band-text">
          A second full-width part, with centred text in a PageContainer.
        </p>
      </PageContainer>
    </div>
  </div>
</template>

<style>
.full-width-page {
  padding-block-end: 5rem;

  .full-width-page-hero {
    padding-block: var(--space-xxxl);
    background-color: var(--color-grey-bg);
  }

  .full-width-page-title {
    font-size: var(--font-size-xxxl);
  }

  .full-width-page-heading {
    margin-block: var(--space-xxxl) 0;
  }

  .full-width-page-card {
    margin-block-start: var(--space-xl);
  }

  .full-width-page-band {
    margin-block-start: var(--space-xxxl);
    padding-block: var(--space-xxl);
    border-block: 1px solid var(--color-grey-light);
    background-color: var(--color-grey-bg);
  }

  .full-width-page-band-text {
    margin: 0;
  }
}
</style>
