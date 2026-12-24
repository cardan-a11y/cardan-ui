<script setup lang="ts">
/** MarkdownEditor's callout: the box its reader sees, around text to edit */
import { NodeViewContent, NodeViewWrapper } from '@tiptap/vue-3';
import type { NodeViewProps } from '@tiptap/vue-3';
import MarkdownCallout from './MarkdownCallout.vue';

defineProps<NodeViewProps>();

const root = useTemplateRef<HTMLElement>('root');

/** The caret skips what stands beside the text: the icon and the hidden word */
function lockSurroundings() {
  const box = root.value;
  const content = box?.querySelector('[data-node-view-content]');

  for (let at = content; at && at !== box; at = at.parentElement) {
    for (const sibling of at.parentElement?.children ?? []) {
      if (sibling !== at) sibling.setAttribute('contenteditable', 'false');
    }
  }
}

onMounted(lockSurroundings);
onUpdated(lockSurroundings);
</script>

<template>
  <NodeViewWrapper class="markdown-editor-callout">
    <div ref="root">
      <MarkdownCallout
        :color="node.attrs.color"
        :icon="node.attrs.icon ?? undefined"
      >
        <NodeViewContent class="cardan-prose-flow" />
      </MarkdownCallout>
    </div>
  </NodeViewWrapper>
</template>
