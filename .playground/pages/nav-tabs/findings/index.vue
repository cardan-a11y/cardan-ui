<script setup lang="ts">
const findings = [
  {
    to: '/nav-tabs/findings/contrast',
    title: 'Text contrast in the footer',
    criterion: '1.4.3 Contrast (Minimum)',
  },
  {
    to: '/nav-tabs/findings/contrast',
    title: 'Placeholder text as the only label',
    criterion: '3.3.2 Labels or Instructions',
  },
  {
    to: '/nav-tabs/findings/contrast',
    title: 'Focus hidden under the cookie banner',
    criterion: '2.4.11 Focus Not Obscured (Minimum)',
  },
];
</script>

<template>
  <DemoNavTabs title="Findings">
    <p class="demo-hint">
      Open a finding: its page is under <code>/nav-tabs/findings</code>, so
      Findings stays the current item there.
    </p>

    <Card>
      <RowList>
        <RowListItem v-for="finding in findings" :key="finding.title">
          <Button variant="link" :to="finding.to" :label="finding.title" />
          <span class="nav-tabs-finding-criterion">{{
            finding.criterion
          }}</span>
        </RowListItem>
      </RowList>
    </Card>
  </DemoNavTabs>
</template>

<style>
.demo-nav-tabs .nav-tabs-finding-criterion {
  color: var(--color-grey-text);
  font-size: var(--font-size-sm);
}
</style>
