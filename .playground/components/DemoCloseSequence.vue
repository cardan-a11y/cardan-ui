<script setup lang="ts">
// Shows the order of close() and open(): the page's status line tells the result
const { dialogKey } = defineProps<{
  dialogKey: 'demo-shortcuts' | 'demo-menu';
}>();

const { open, close } = useDialog<OpenableDialog>(dialogKey);
const status = useState('demo:close-sequence', () => '');

function result() {
  return document.querySelector('dialog[open]')
    ? 'it is open'
    : 'it has closed';
}

async function closeAndTell() {
  status.value = '';
  await close();
  status.value = `close() resolved: ${result()}.`;
}

async function closeThenOpen() {
  status.value = '';
  const closed = close();
  open();
  await closed;
  status.value = `close() then open(): ${result()}.`;
}

async function closeOpenClose() {
  status.value = '';
  const closed = close();
  open();
  close();
  await closed;
  status.value = `close(), open(), close(): ${result()}.`;
}
</script>

<template>
  <div class="demo-close-sequence">
    <Button label="Close and tell" variant="outline" @click="closeAndTell" />
    <Button label="Close, then open" variant="outline" @click="closeThenOpen" />
    <Button
      label="Close, open, close"
      variant="outline"
      @click="closeOpenClose"
    />
  </div>
</template>

<style>
.demo-close-sequence {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-xs);
  margin-block-start: var(--space-md);
}
</style>
