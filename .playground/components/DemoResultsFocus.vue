<script setup lang="ts">
/** useResultsFocus() after a filter is applied: the list changes in place */
const courses = [
  { name: 'Keyboard navigation', level: 'A' },
  { name: 'Alternative texts', level: 'A' },
  { name: 'Forms and labels', level: 'A' },
  { name: 'Colour and contrast', level: 'AA' },
  { name: 'Zoom and reflow', level: 'AA' },
  { name: 'Status messages', level: 'AA' },
  { name: 'Sign language', level: 'AAA' },
  { name: 'Reading level', level: 'AAA' },
];
const levels = [
  { value: '', label: 'All levels' },
  { value: 'A', label: 'Level A' },
  { value: 'AA', label: 'Level AA' },
  { value: 'AAA', label: 'Level AAA' },
];

const draft = ref('');
const level = ref('');

const found = computed(() =>
  courses.filter((course) => !level.value || course.level === level.value),
);

const heading = useTemplateRef<HTMLElement>('heading');
const { focusResults } = useResultsFocus(heading);

async function applyFilter() {
  level.value = draft.value;
  await focusResults();
}
</script>

<template>
  <div class="demo-results">
    <Form class="demo-results-filter" @submit="applyFilter">
      <Select
        v-model="draft"
        :options="levels"
        label="Course level"
        size="sm"
      />
      <Button type="submit" label="Show courses" size="sm" />
    </Form>

    <h3 ref="heading" class="demo-results-heading" tabindex="-1">
      {{ found.length }} of {{ courses.length }} courses
    </h3>

    <ul class="demo-results-list">
      <li v-for="course in found" :key="course.name">
        {{ course.name }}, level {{ course.level }}
      </li>
    </ul>
  </div>
</template>

<style>
.demo-results {
  display: grid;
  gap: var(--space-md);
}

.demo-results-heading {
  margin: 0;
  outline: 1px solid transparent;
  font-size: var(--font-size-md);
}

.demo-results-list {
  margin: 0;
  padding-inline-start: var(--space-lg);
}
</style>
