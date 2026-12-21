<script setup lang="ts">
const { arrangement } = defineProps<{
  arrangement: 'sidebar' | 'centered' | 'stacked' | 'none';
}>();

const showsBand = useState('shell-demo-band', () => true);

const about = {
  sidebar:
    'The sidebar runs the full height of the viewport beside the header, the band, main and the footer, from 768px wide (sidebar-beside="md"). As in Cardan Academy and All-Access.',
  centered:
    'The header and the band run across; the sidebar sits beside main in a centred box as wide as the app, from 1024px wide. As in this playground and Cardan Support.',
  stacked:
    'Header, band, main and footer, one under the other, without a sidebar. The header shows its navigation from 1024px wide, where the menu button goes: it reads --app-nav-display. As in the Auditor and the website.',
  none: 'AppShell without layout, as before 2.9: its parts follow each other as blocks and the shell is as tall as they are.',
};

const title = computed(
  () => shellArrangements.find((item) => item.id === arrangement)?.label,
);

const sections = [
  'Perceivable',
  'Operable',
  'Understandable',
  'Robust',
  'Keyboard accessible',
  'Navigable',
];
</script>

<template>
  <div class="shell-demo-page">
    <p class="demo-eyebrow">AppShell layout</p>
    <h1 class="shell-demo-title">{{ title }}</h1>
    <p class="demo-lead">{{ about[arrangement] }}</p>

    <ul role="list" class="shell-demo-links">
      <li v-for="item in shellArrangements" :key="item.id">
        <Button
          variant="link"
          :to="item.to"
          :label="item.label"
          :aria-current="item.id === arrangement ? 'page' : undefined"
        />
      </li>
    </ul>

    <Switch v-model="showsBand" label="Show the band" />

    <Card v-for="section in sections" :key="section" class="shell-demo-card">
      <h2>{{ section }}</h2>

      <p>
        Information and user interface components must be presentable to users
        in ways they can perceive, operate and understand, in a wide variety of
        user agents, including assistive technologies.
      </p>
    </Card>
  </div>
</template>

<style>
.shell-demo-page {
  .shell-demo-title {
    font-size: var(--font-size-xxxl);
  }

  .shell-demo-links {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-xs) var(--space-xl);
    margin-block: 0 var(--space-xl);
  }

  .shell-demo-card {
    margin-block-start: var(--space-xl);
  }
}
</style>
