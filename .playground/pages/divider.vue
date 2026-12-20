<script setup lang="ts">
useHead({ title: 'Divider' });

const rules = [
  {
    title: 'The space is a prop',
    text: 'size sets the space above and below the line, size-start and size-end one side. No margins by hand around an hr.',
  },
  {
    title: 'One look',
    text: 'Divider draws its own line, 1px in --color-grey-light, the same as RowList’s, without the main.css template’s hr rule. A project sets no colour or thickness of its own.',
  },
  {
    title: 'A separator, or rhythm',
    text: 'A Divider is a separator between two sections for a screen reader. decorative hides a line that is only visual rhythm.',
  },
  {
    title: 'Not between list items',
    text: 'Lines between the items of a list are a RowList: a Divider per item would break the list and be read after every item.',
  },
];

const sizes: { label: string; value: DividerSize | '' }[] = [
  { label: 'none', value: '' },
  { label: 'xs (0.5rem)', value: 'xs' },
  { label: 'sm (0.75rem)', value: 'sm' },
  { label: 'md (1rem)', value: 'md' },
  { label: 'lg (1.25rem)', value: 'lg' },
  { label: 'xl (1.5rem)', value: 'xl' },
  { label: 'xxl (2rem)', value: 'xxl' },
];

const size = ref<DividerSize | ''>('md');
const sizeStart = ref<DividerSize | ''>('');
const sizeEnd = ref<DividerSize | ''>('');
const bleed = ref(false);
const decorative = ref(false);

const dividerCode = computed(() => {
  const attrs = [
    size.value && `size="${size.value}"`,
    sizeStart.value && `size-start="${sizeStart.value}"`,
    sizeEnd.value && `size-end="${sizeEnd.value}"`,
    bleed.value && 'bleed',
    decorative.value && 'decorative',
  ].filter(Boolean);
  return `<Divider${attrs.length ? ' ' + attrs.join(' ') : ''} />`;
});

const sections = reactive({ profile: true, notifications: true, danger: true });
</script>

<template>
  <div class="demo-page divider-page">
    <PageHeader title="Divider">
      <template #before>
        <p class="demo-eyebrow">Layout</p>
      </template>

      <p>
        Divider is a line between two sections, with the space around it as a
        prop. With <code>collapse</code> it is not drawn when it separates
        nothing, so a parent writes its sections and the dividers between them
        without conditions.
      </p>
    </PageHeader>

    <ul role="list" class="demo-grid demo-tips">
      <li v-for="rule in rules" :key="rule.title" class="demo-tile">
        <strong>{{ rule.title }}</strong>
        <span>{{ rule.text }}</span>
      </li>
    </ul>

    <section class="demo-section" aria-labelledby="divider-props">
      <SectionHeader
        id="divider-props"
        :level="2"
        font-size="xxl"
        title="Size, bleed and decorative"
      />
      <p class="demo-hint">
        <code>size</code> takes the steps from <code>xs</code> (0.5rem) to
        <code>xxl</code> (2rem); without it the line has no margin, which is
        right in a <code>gap</code> layout. <code>size-start</code> and
        <code>size-end</code> set one side over <code>size</code>.
        <code>bleed</code> lets the line reach the edges of its container
        through its inline padding, which the container declares in
        <code>--divider-bleed</code>: Card, Dialog, Popover, UserMenu,
        AppSidebar and MobileMenu do, and a project sets it on a container of
        its own. <code>decorative</code> hides the line from assistive
        technology.
      </p>

      <Card class="divider-demo-controls">
        <Select v-model="size" :options="sizes" label="size" size="sm" />
        <Select
          v-model="sizeStart"
          :options="sizes"
          label="size-start"
          size="sm"
        />
        <Select v-model="sizeEnd" :options="sizes" label="size-end" size="sm" />
        <Checkbox v-model="bleed" label="bleed" />
        <Checkbox v-model="decorative" label="decorative" />
      </Card>

      <Card class="divider-demo-live">
        <p>The first section of a card: a name and an e-mail address.</p>
        <Divider
          :size="size || undefined"
          :size-start="sizeStart || undefined"
          :size-end="sizeEnd || undefined"
          :bleed
          :decorative
        />
        <p>The second section: the language and the colour mode.</p>
      </Card>

      <Card>
        <pre><code>{{ dividerCode }}</code></pre>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="divider-collapse">
      <SectionHeader
        id="divider-collapse"
        :level="2"
        font-size="xxl"
        title="Collapse"
      />
      <p class="demo-hint">
        Switch the sections off. With <code>collapse</code> a Divider is not
        drawn as the first or last element of its parent, nor right after
        another Divider, so a leading, trailing or doubled line disappears by
        itself. Without it every Divider shows. The rule is CSS and sees element
        siblings only: a section left out by <code>v-if</code> does not count,
        but one that is rendered and shows nothing (an empty wrapper,
        <code>v-show</code>, <code>display: none</code>) does. A Divider in a
        wrapper of its own, or the last child of each item of a list, has
        nothing after it and is never drawn: lines between the items of a list
        are a <Button variant="link" to="/row-list" label="RowList" />.
      </p>

      <Card class="divider-demo-controls">
        <Checkbox v-model="sections.profile" label="Profile" />
        <Checkbox v-model="sections.notifications" label="Notifications" />
        <Checkbox v-model="sections.danger" label="Delete account" />
      </Card>

      <div class="divider-demo-columns">
        <section aria-labelledby="divider-with-collapse">
          <h3 id="divider-with-collapse">With collapse</h3>
          <Card class="divider-demo-sections">
            <p v-if="sections.profile">Profile</p>
            <Divider size="md" collapse />
            <p v-if="sections.notifications">Notifications</p>
            <Divider size="md" collapse />
            <p v-if="sections.danger">Delete account</p>
          </Card>
        </section>

        <section aria-labelledby="divider-without-collapse">
          <h3 id="divider-without-collapse">Without collapse</h3>
          <Card class="divider-demo-sections">
            <p v-if="sections.profile">Profile</p>
            <Divider size="md" />
            <p v-if="sections.notifications">Notifications</p>
            <Divider size="md" />
            <p v-if="sections.danger">Delete account</p>
          </Card>
        </section>
      </div>

      <Card>
        <pre><code>{{ `<ProfileSection v-if="canEditProfile" />
<Divider size="md" collapse />
<NotificationsSection v-if="hasNotifications" />
<Divider size="md" collapse />
<DeleteAccount v-if="canDelete" />` }}</code></pre>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="divider-menu-list">
      <SectionHeader
        id="divider-menu-list"
        :level="2"
        font-size="xxl"
        title="In a MenuList"
      />
      <p class="demo-hint">
        A MenuList draws its own lines: give its items a
        <code>group</code> and it puts a line where the group changes, never
        before the first item or after the last. The
        <Button variant="link" to="/tooltip" label="Popover" /> and the sidebar
        on
        <Button variant="link" to="/layout" label="the layout page" />
        show it.
      </p>
    </section>
  </div>
</template>

<style>
.demo-page.divider-page {
  .card {
    margin-block-end: var(--space-md);
  }

  .divider-demo-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: var(--space-md) var(--space-xl);
  }

  .divider-demo-live p,
  .divider-demo-sections p {
    margin: 0;
  }

  .divider-demo-columns {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr));
    gap: var(--space-md) var(--space-xl);

    h3 {
      margin-block: 0 var(--space-xs);
      font-size: var(--font-size-md);
    }
  }

  pre {
    margin: 0;
    white-space: pre-wrap;
  }

  code {
    overflow-wrap: anywhere;
  }
}
</style>
