<template>
  <DemoNavTabs title="Text contrast in the footer">
    <p class="demo-hint">
      This page is under <code>/nav-tabs/findings</code>: Findings has no
      <code>exact</code>, so it stays current here, with
      <code>aria-current="true"</code> where its own page has
      <code>aria-current="page"</code>.
    </p>

    <Card>
      <p class="nav-tabs-finding-text">
        The links in the footer are grey on a dark background, at 3.1:1. Text
        needs 4.5:1 (WCAG 1.4.3).
      </p>
      <Button
        variant="link"
        to="/nav-tabs/findings"
        icon="material-symbols:arrow-left-alt-rounded"
        label="Back to the findings"
      />
    </Card>
  </DemoNavTabs>
</template>

<style>
.demo-nav-tabs .nav-tabs-finding-text {
  margin-block: 0 var(--flow-md);
}
</style>
