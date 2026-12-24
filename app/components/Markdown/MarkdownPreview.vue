<script setup lang="ts">
/**
 * Markdown as HTML, safe by default: raw HTML shows as text, `{…}` sets only
 * `lang`, `dir` and `class`, and an image loads only from the page's origin
 * or a host in the app config's `cardan.markdownImageHosts`, else it is a
 * link; `trusted` allows all three, for text the team wrote. A bare YouTube or
 * Vimeo link in a paragraph of its own renders as a VideoPlayer, unless
 * `videos-as-links`, and `:::callout{color="orange"}` to `:::` as a Callout.
 * `inline` is for a title or label.
 */
import { computed, onMounted, useTemplateRef, watch } from 'vue';
import { renderMarkdown, renderMarkdownSegments } from './renderer';
import type { MarkdownSegment } from './renderer';
import MarkdownCallout from './MarkdownCallout.vue';
import 'highlight.js/styles/stackoverflow-dark.css';

const {
  content = '',
  fontSize = undefined,
  inline = false,
  videosAsLinks = false,
  trusted = false,
  headingOffset = 0,
  framedImages = false,
} = defineProps<{
  content?: string;
  /** Without it the text takes the size around it, as in Prose. */
  fontSize?: FontSize;
  /** Inline markup only (emphasis, code, links), in a `<span>`. */
  inline?: boolean;
  /** A bare YouTube or Vimeo link stays a link instead of a VideoPlayer. */
  videosAsLinks?: boolean;
  /** Allow raw HTML, every `{…}` attribute and any image: only for text the team wrote. */
  trusted?: boolean;
  /** Levels to move the text's own headings down: 1 turns `##` into `<h3>`. */
  headingOffset?: number;
  /** Every image in a frame of a fixed height, so nothing moves when it loads. */
  framedImages?: boolean;
}>();

const computedStyle = computed(() => ({
  '--prose-font-size': fontSize ? `var(--font-size-${fontSize})` : 'initial',
}));

const { t } = useI18n();
const { origin } = useRequestURL();
const appConfig = useAppConfig();

const options = computed(() => ({
  trusted,
  headingOffset,
  tableLabel: t('aria.table'),
  newWindowLabel: t('aria.open-new-window'),
  origin,
  imageHosts: appConfig.cardan?.markdownImageHosts ?? [],
}));

const segments = computed<MarkdownSegment[]>(() =>
  inline
    ? [
        {
          type: 'html',
          html: renderMarkdown(content, { ...options.value, inline }),
        },
      ]
    : renderMarkdownSegments(content, { ...options.value, videosAsLinks }),
);

const html = computed(() => {
  const [segment, ...rest] = segments.value;

  return segment?.type === 'html' && rest.length === 0
    ? segment.html
    : undefined;
});

const root = useTemplateRef<HTMLElement>('root');

const codeBlocks = () =>
  Array.from(
    root.value?.querySelectorAll<HTMLElement>('code.hljs[data-lang]') ?? [],
  );

async function highlightCode() {
  if (!codeBlocks().length) return;

  const { hljs } = await import('./highlight');

  for (const block of codeBlocks()) {
    const language = block.dataset.lang;

    if (language && hljs.getLanguage(language)) {
      block.innerHTML = hljs.highlight(block.textContent ?? '', {
        language,
        ignoreIllegals: true,
      }).value;
    }
  }
}

onMounted(highlightCode);
watch(segments, highlightCode, { flush: 'post' });

// v-html is safe: the renderer escapes raw HTML unless `trusted`, and
// highlight.js escapes the code it colours
/* eslint-disable vue/no-v-html */
</script>

<template>
  <span
    v-if="inline"
    ref="root"
    class="cardan-markdown-preview"
    :style="computedStyle"
    v-html="html"
  />
  <div
    v-else-if="html !== undefined"
    ref="root"
    class="cardan-markdown-preview cardan-prose-flow"
    :class="{ 'markdown-framed-images': framedImages }"
    :style="computedStyle"
    v-html="html"
  />
  <div
    v-else
    ref="root"
    class="cardan-markdown-preview cardan-prose-flow"
    :class="{ 'markdown-framed-images': framedImages }"
    :style="computedStyle"
  >
    <template
      v-for="(segment, index) in segments"
      :key="segment.type === 'video' ? `${index}:${segment.url}` : index"
    >
      <VideoPlayer
        v-if="segment.type === 'video'"
        :url="segment.url"
        loading="lazy"
      />
      <MarkdownCallout
        v-else-if="segment.type === 'callout'"
        :color="segment.color"
        :icon="segment.icon"
      >
        <div class="cardan-prose-flow" v-html="segment.html" />
      </MarkdownCallout>
      <div
        v-else
        class="markdown-chunk cardan-prose-flow"
        v-html="segment.html"
      />
    </template>
  </div>
</template>

<style>
@import '../../assets/css/prose.css';

.dark-mode {
  .cardan-markdown-preview {
    pre code {
      border-color: var(--color-grey-bg);
    }
  }
}

.cardan-markdown-preview {
  font-size: var(--prose-font-size, inherit);

  &.markdown-framed-images img {
    inline-size: 100%;
    aspect-ratio: 1;
    max-block-size: 18rem;
    object-fit: scale-down;
    border: 1px solid var(--color-grey-light);
    border-radius: var(--radius-md);
  }

  .markdown-caption {
    margin-block-start: var(--flow-md);
    font-size: smaller;
    color: var(--color-grey-text);
  }

  code {
    &[data-color]::before {
      display: inline-block;
      content: '';
      width: 1em;
      height: 1em;
      border: 1px solid var(--color-card-bg);
      border-radius: var(--radius-full);
      vertical-align: middle;
      margin-inline-end: var(--space-xxs);
      margin-block-start: -2px;
      background-color: var(--markdown-swatch-color);
    }
  }

  pre code {
    border: 1px solid transparent;
    font-size: inherit;

    &.hljs {
      display: inline-block;
    }
  }

  .markdown-table {
    max-width: 100%;
    overflow-x: auto;

    &:focus-visible {
      outline: 2px solid var(--focus-color);
      outline-offset: 2px;
    }
  }

  table {
    border-collapse: collapse;
  }

  th,
  td {
    padding: var(--space-xs);
    border: 1px solid var(--color-grey-light);
    text-align: start;

    /* `anywhere` lets a narrow column break a word of code in the middle */
    code {
      overflow-wrap: break-word;
    }
  }

  a {
    overflow-wrap: anywhere;

    &[target='_blank']::after {
      content: '' / '';
      display: inline-block;
      vertical-align: middle;
      width: 1em;
      height: 1em;
      margin-inline: 0.25em 0.1em;
      background-color: var(--color-grey-text);
      mask-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24"><path fill="currentColor" d="M5 21q-.825 0-1.412-.587T3 19V5q0-.825.588-1.412T5 3h6q.425 0 .713.288T12 4t-.288.713T11 5H5v14h14v-6q0-.425.288-.712T20 12t.713.288T21 13v6q0 .825-.587 1.413T19 21zM19 6.4L10.4 15q-.275.275-.7.275T9 15t-.275-.7t.275-.7L17.6 5H15q-.425 0-.712-.288T14 4t.288-.712T15 3h5q.425 0 .713.288T21 4v5q0 .425-.288.713T20 10t-.712-.288T19 9z"/></svg>');
      mask-size: contain;
      mask-repeat: no-repeat;
    }

    &:hover {
      color: var(--color-accent-text);

      &::after {
        background-color: var(--color-accent-graphic);
      }
    }
  }
}
</style>
