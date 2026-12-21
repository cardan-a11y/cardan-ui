<script setup lang="ts">
import md from '~/data/demo.md?raw';
import {
  markdownEditorShortcuts,
  shortcutKeys,
} from '../../app/components/Markdown/editorKeys';

useHead({ title: 'Markdown components' });

const content = ref(md);
// autofocus works on mount: the switch remounts the editor
const editorAutofocus = ref(false);
const editorDialogRef = useTemplateRef<DialogComponent>('editorDialog');
const dialogContent = ref('A note in a **dialog**.');
const dialogError = ref(false);
const note = ref('');

const FORMAT_NAMES: Record<string, string> = {
  bold: 'Bold',
  italic: 'Italic',
  code: 'Inline code',
  heading2: 'Heading 2',
  heading3: 'Heading 3',
  heading4: 'Heading 4',
  bulletList: 'Bulleted list',
  orderedList: 'Numbered list',
  outdent: 'Outdent a list item',
  indent: 'Indent a list item',
  blockquote: 'Quote',
  codeBlock: 'Code block',
  link: 'Add or edit a link',
  undo: 'Undo',
  redo: 'Redo',
};

// The server does not know the platform: the keys follow after mount
const mac = ref(false);
const keymap = computed(() =>
  Object.entries(markdownEditorShortcuts(mac.value)).flatMap(
    ([format, shortcut]) =>
      shortcut
        ? [
            {
              name: FORMAT_NAMES[format] ?? format,
              keys: shortcutKeys(shortcut, mac.value),
            },
          ]
        : [],
  ),
);

// A page-level shortcut as a project binds one: cancelled on `window`
const pageShortcut = ref(false);
const pageShortcutCount = ref(0);

function onPageShortcut(event: KeyboardEvent) {
  if (!event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.code !== 'KeyS' && event.code !== 'KeyN') return;

  event.preventDefault();
  pageShortcutCount.value++;
}

watch(pageShortcut, (bound) => {
  if (bound) window.addEventListener('keydown', onPageShortcut);
  else window.removeEventListener('keydown', onPageShortcut);
});

onMounted(() => {
  mac.value = /Mac|iP(hone|ad|od)/.test(navigator.platform);
});
onBeforeUnmount(() => window.removeEventListener('keydown', onPageShortcut));

const untrusted = [
  'A <b onclick="alert(1)">bold</b> word and <img src="x" onerror="alert(1)">.',
  '',
  'A phrase in *English*{lang=en onclick=alert(1)} and a `#ff0000` swatch.',
  '',
  'Not a swatch: `rgb(0 0 0);background:url(https://example.com/x.png)`',
  '',
  'An image from this site: ![The Cardan symbol](/favicon.svg){.markdown-demo-image}',
  '',
  'An image from another host, which becomes a link: ![A tracking pixel](https://example.com/pixel.png)',
].join('\n');

const trustedContent = [
  'Press <kbd>Ctrl</kbd> + <kbd>C</kbd>.',
  '',
  '<details><summary>More</summary>A details element.</details>',
].join('\n');

const video = [
  'A video from a link in a paragraph of its own:',
  '',
  'https://youtube.com/watch?v=PGvgdZuQu6w',
  '',
  'A link with its own text stays a link: [the same video](https://youtube.com/watch?v=PGvgdZuQu6w).',
].join('\n');

const plainSource = [
  '## Getting *started*',
  '',
  '> Install the **layer**, then run `pnpm dev`. See [the README](/readme){lang=en}.',
  '',
  '```sh',
  'pnpm add github:cardan-a11y/cardan-ui',
  '```',
].join('\n');

const notations = [
  {
    id: 'markdown-quote',
    title: 'A quote with a source',
    content: [
      '> Information and user interface components must be presentable to users in ways they can perceive.',
      '>',
      '> -- **W3C**, [WCAG 2.2](https://www.w3.org/TR/WCAG22/), principle 1',
    ].join('\n'),
  },
  {
    id: 'markdown-figure',
    title: 'An image with a caption',
    content:
      '![The Cardan symbol](/favicon.svg "The favicon of this playground, drawn at 4rem")',
  },
  {
    id: 'markdown-keys',
    title: 'Keyboard keys',
    content: 'Press [[Ctrl]]+[[A]] to select all text, or [[Tab]] to move on.',
  },
];

const framed = [
  'Which heading level fits the footer of this design?',
  '',
  '![The Cardan symbol, standing in for a design](/favicon.svg)',
].join('\n');

const grammars = [
  '| Fence | Grammar |',
  '| --- | --- |',
  '| `html`, `xml`, `svg` | `xml` |',
  '| `css` | `css` |',
  '| `js`, `javascript`, `jsx` | `javascript` |',
  '| `ts`, `typescript`, `tsx` | `typescript` |',
  '| `json` | `json` |',
  '| `bash`, `sh` | `bash` |',
].join('\n');

const title = 'Chapter with *emphasis* and `code`';
const fontSize = ref<FontSize>('md');
const fontSizeOptions: { value: FontSize; label: string }[] = [
  {
    value: 'lg',
    label: 'lg',
  },
  {
    value: 'md',
    label: 'md',
  },
  {
    value: 'sm',
    label: 'sm',
  },
  {
    value: 'xs',
    label: 'xs',
  },
  {
    value: 'xxs',
    label: 'xxs',
  },
];
</script>

<template>
  <div class="demo-page markdown">
    <p class="demo-eyebrow">Content</p>
    <h1>Markdown components</h1>
    <p class="demo-lead">
      <code>MarkdownPreview</code> renders markdown as HTML, safe by default.
      <code>MarkdownEditor</code> is the rich text field that writes it, built
      on Tiptap.
    </p>

    <section class="demo-section" aria-labelledby="markdown-preview">
      <h2 id="markdown-preview">Markdown Preview</h2>
      <p class="demo-hint">
        <code>content</code> is the markdown. Without <code>font-size</code> the
        text takes the size around it, as in Prose, and
        <code>heading-offset</code> moves the text’s own headings down: 1 turns
        <code>##</code> into an <code>&lt;h3&gt;</code>.
      </p>

      <Card>
        <SectionHeader :level="3" title="The demo text">
          <template #actions>
            <Popover icon="material-symbols:settings-rounded">
              <div class="popover-settings-content">
                <h2 class="mbe-1">Props</h2>

                <div class="props-wrapper">
                  <Select
                    v-model="fontSize"
                    :options="fontSizeOptions"
                    label="fontSize"
                    size="sm"
                  />

                  <code
                    >{{`<MarkdownPreview :font-size="${fontSize}" />`}}</code
                  >
                </div>
              </div>
            </Popover>
          </template>
        </SectionHeader>

        <MarkdownPreview
          :content="content"
          :font-size="fontSize"
          data-case="demo"
        />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="markdown-safety">
      <h2 id="markdown-safety">Safe by default</h2>
      <p class="demo-hint">
        Without <code>trusted</code>, raw HTML shows as text,
        <code>{…}</code> sets only <code>lang</code>, <code>dir</code> and
        <code>class</code>, and an image loads only from a first-party host.
        <code>trusted</code> allows all three, only for text the team wrote.
      </p>

      <Card>
        <div class="markdown-cases">
          <section aria-labelledby="markdown-safe">
            <h3 id="markdown-safe">Default</h3>
            <MarkdownPreview :content="untrusted" data-case="safe" />
          </section>

          <section aria-labelledby="markdown-trusted">
            <h3 id="markdown-trusted"><code>trusted</code></h3>
            <MarkdownPreview
              :content="trustedContent"
              trusted
              data-case="trusted"
            />
          </section>
        </div>

        <ul class="markdown-notes">
          <li>
            An image in a text a user or an API wrote loads only from the page's
            own origin, or from a host the project lists in its
            <code>app.config.ts</code>. Any other address would tell that host
            who opened the text, and when: whoever wrote the text could follow
            every reader with an invisible image.
          </li>
          <li>
            Such an image becomes a link to its address, with the alt text as
            the link's text (the address itself when the image has no alt text),
            so nothing is lost: it loads only when the reader follows the link.
            Inside a link, it is only its alt text. An image written as a
            <code>data:</code> address (PNG, JPEG, GIF or WebP) still shows,
            since it asks no host for anything.
          </li>
          <li>
            A project lists its own hosts, such as the bucket its uploads are
            in, as a host (<code>cdn.example.com</code>, which means
            <code>https</code>) or an origin:
            <code
              >defineAppConfig({ cardan: { markdownImageHosts:
              ['cdn.example.com'] } })</code
            >. The list holds first-party hosts only: a third party's host on it
            would learn who reads the text after all. MarkdownEditor's preview
            follows the same list.
          </li>
          <li>
            A link to another origin opens in a new window with
            <code>rel="noopener"</code>, and so does a protocol-relative link
            (<code>//example.com</code>).
          </li>
        </ul>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="markdown-video">
      <h2 id="markdown-video">Video</h2>
      <p class="demo-hint">
        A bare YouTube or Vimeo link in a paragraph of its own renders as a
        <NuxtLink to="/video">VideoPlayer</NuxtLink>, also without
        <code>trusted</code>. A link with its own text stays a link, and with
        <code>videos-as-links</code> every link does, for a place a player does
        not fit, such as a table cell.
      </p>

      <Card>
        <div class="markdown-cases">
          <section aria-labelledby="markdown-video-default">
            <h3 id="markdown-video-default">As a player</h3>
            <MarkdownPreview :content="video" data-case="video" />
          </section>

          <section aria-labelledby="markdown-video-links">
            <h3 id="markdown-video-links"><code>videos-as-links</code></h3>
            <MarkdownPreview
              :content="video"
              videos-as-links
              data-case="videos-as-links"
            />
          </section>
        </div>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="markdown-notations">
      <h2 id="markdown-notations">Quotes, figures and keys</h2>
      <p class="demo-hint">
        Three notations give a text the HTML element a screen reader announces:
        a quote with its source, an image with its caption and a key on the
        keyboard. They are plain markdown, so they work without
        <code>trusted</code>, and MarkdownEditor's preview shows them the same
        way.
      </p>

      <Card>
        <div
          v-for="notation in notations"
          :key="notation.id"
          class="markdown-cases markdown-notation"
        >
          <section :aria-labelledby="`${notation.id}-source`">
            <h3 :id="`${notation.id}-source`">
              {{ notation.title }}: written as
            </h3>
            <pre
              class="markdown-notation-source"
            ><code>{{ notation.content }}</code></pre>
          </section>

          <section :aria-labelledby="`${notation.id}-result`">
            <h3 :id="`${notation.id}-result`">
              {{ notation.title }}: rendered
            </h3>
            <MarkdownPreview
              :content="notation.content"
              class="markdown-notation-result"
              :data-case="notation.id"
            />
          </section>
        </div>

        <ul class="markdown-notes">
          <li>
            A quote gets a source when its last paragraph starts with two dashes
            and a space (<code>-- </code>), after an empty
            <code>&gt;</code> line. The quote and its source are then a
            <code>&lt;figure&gt;</code> with the
            <code>&lt;blockquote&gt;</code> and a
            <code>&lt;figcaption&gt;</code>, so the source is not read as part
            of the quote. The source is ordinary markdown: write the name in
            bold and a description after it. A quote without that line, or of
            only that line, stays a plain <code>&lt;blockquote&gt;</code>, and a
            line with dashes inside a list in the quote is not a source.
          </li>
          <li>
            Quotes are upright, in medium weight, since long italic text is
            harder to read. The quotation marks open on the first block of the
            quote and close on its last, also when it holds a list.
          </li>
          <li>
            An image alone in its paragraph, with a title in quotes after its
            address, becomes a <code>&lt;figure&gt;</code> with the title as its
            <code>&lt;figcaption&gt;</code>. The caption never comes from the
            alt text: the alt text describes the image for whoever cannot see
            it, the caption adds to it for everyone. Without a title, or next to
            other text, the image stays an <code>&lt;img&gt;</code> in its
            paragraph.
          </li>
          <li>
            An image from a host that is not listed in
            <code>cardan.markdownImageHosts</code> stays a link, without a
            figure or a caption.
          </li>
          <li>
            A key in double brackets, <code>[[Ctrl]]</code>, becomes a
            <code>&lt;kbd&gt;</code> with its text only: markup inside it shows
            as text. Followed by a parenthesis or a bracket it stays a link, so
            <code>[[1]](https://…)</code> is a link with the text
            <code>[1]</code>. A raw <code>&lt;kbd&gt;</code> still shows as text
            without <code>trusted</code>.
          </li>
          <li>
            In an <code>inline</code> text, such as a title, only keys work: it
            has no room for a figure or a quote.
          </li>
        </ul>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="markdown-framed">
      <h2 id="markdown-framed">Framed images</h2>
      <p class="demo-hint">
        A markdown image has no width and height, so whatever stands below it
        moves down when it loads. With <code>framed-images</code> every image
        gets a frame of a fixed height, so nothing moves. Use it where the
        reader is about to press something below the image, such as the answers
        to a question.
      </p>

      <Card>
        <MarkdownPreview
          :content="framed"
          framed-images
          data-case="framed-images"
        />

        <ul class="markdown-notes">
          <li>
            The frame is as wide as the text and as high as it is wide, with a
            maximum of <code>18rem</code>, so what stands below it stays in view
            on a laptop. The height does not depend on the screen, so zooming in
            the browser enlarges the image.
          </li>
          <li>
            The image is centred in the frame and shown whole: a large image
            shrinks to fit, a small one keeps its own size. A wide, low image
            therefore leaves empty space above and below it.
          </li>
          <li>
            An image that does not load shows its alt text. An
            <code>inline</code> text has no frame.
          </li>
          <li>
            The frame applies to every image in the text, also one that stands
            in a sentence. Leave the prop off for an article with small images.
          </li>
        </ul>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="markdown-inline">
      <h2 id="markdown-inline">Inline</h2>
      <p class="demo-hint">
        For a title or label: inline markup in a <code>&lt;span&gt;</code>,
        valid inside a button, link or label, in the size around it.
      </p>

      <Card>
        <Button variant="outline" data-case="inline">
          <MarkdownPreview :content="title" inline />
        </Button>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="markdown-plain">
      <h2 id="markdown-plain">Plain text</h2>
      <p class="demo-hint">
        <code>removeMarkdown(text)</code> gives the text of markdown without its
        syntax, for a page title or a meta description. A fenced code block goes
        with its code; inline code keeps its text. The result is text, not safe
        HTML: never put it in <code>v-html</code> unescaped.
      </p>

      <Card>
        <div class="markdown-cases">
          <section aria-labelledby="markdown-plain-source">
            <h3 id="markdown-plain-source">Markdown</h3>
            <pre class="markdown-notation-source">{{ plainSource }}</pre>
          </section>

          <section aria-labelledby="markdown-plain-result">
            <h3 id="markdown-plain-result"><code>removeMarkdown()</code></h3>
            <p class="markdown-plain-result" data-case="plain">
              {{ removeMarkdown(plainSource) }}
            </p>
          </section>
        </div>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="markdown-highlighting">
      <h2 id="markdown-highlighting">Code highlighting</h2>
      <p class="demo-hint">
        A fenced code block (<code>```css</code>) is colored with highlight.js,
        after the text is in the page. A text without a code block never loads
        highlight.js.
      </p>

      <Card>
        <MarkdownPreview :content="grammars" />

        <ul class="markdown-notes">
          <li>
            The block is dark with plain text first; its tokens get their colors
            a moment later.
          </li>
          <li>
            The table lists the most common fence names of each grammar.
            highlight.js knows a few more aliases, such as <code>mjs</code>,
            <code>xhtml</code> and <code>zsh</code>.
          </li>
          <li>
            A fence in another language, or without one, stays plain text in the
            same dark block, with the name in <code>data-lang</code> on the
            <code>&lt;code&gt;</code> element.
          </li>
          <li>
            Another grammar is registered in
            <code>app/components/Markdown/highlight.ts</code>, so every project
            gets it: the layer has no per-project list.
          </li>
        </ul>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="markdown-editor">
      <h2 id="markdown-editor">Markdown Editor</h2>
      <p class="demo-hint">
        <code>MarkdownEditor</code> is a rich text field: the text shows as
        <code>MarkdownPreview</code> renders it, and there is no second pane
        with a preview. <code>v-model</code> is still the markdown, so the API
        stores what it stored before; this editor edits the demo text at the top
        of the page. A text nobody edited is emitted unchanged, byte for byte,
        and an edit rewrites only the block it is in: every other block keeps
        its own source, also a notation the editor has no button for.
        <code>autofocus</code> works on mount, so the switch remounts the
        editor.
      </p>

      <Card>
        <div class="markdown-editor-switch">
          <Switch v-model="editorAutofocus" label="autofocus (remounts)" />
        </div>

        <MarkdownEditor
          :key="String(editorAutofocus)"
          v-model="content"
          :autofocus="editorAutofocus"
          label="Markdown Editor"
          hide-label
        />
      </Card>

      <p class="demo-hint">
        An empty editor, with a <code>placeholder</code> and an
        <code>instruction</code>. Under it stands the markdown it emits, as the
        API would store it.
      </p>

      <Card>
        <MarkdownEditor
          v-model="note"
          label="Note"
          placeholder="Write a note"
          instruction="Markdown works: type ## for a heading or - for a list."
        />

        <pre
          class="markdown-notation-source markdown-note-source"
          data-case="note-source"
          >{{ note }}</pre>
      </Card>

      <h3 id="markdown-editor-writing">Writing</h3>
      <Card>
        <ul class="markdown-notes markdown-notes--first">
          <li>
            Typing markdown formats the text: <code>## </code> starts a heading,
            <code>- </code> and <code>1. </code> a list, <code>&gt; </code> a
            quote and three backticks a code block; <code>**bold**</code>,
            <code>*italic*</code>, a pair of backticks,
            <code>==marked==</code> and <code>[[Ctrl]]</code> format the words
            between them. Pasted text is read as markdown, and pasted HTML is
            reduced to what the editor knows: no styles, no scripts.
          </li>
          <li>
            Raw HTML stays text, as in <code>MarkdownPreview</code>'s safe mode,
            and so do the <code>{…}</code> attributes, which the reader's page
            applies. An image loads only from this site or a host in
            <code>cardan.markdownImageHosts</code>; any other shows as its alt
            text. A bare YouTube or Vimeo link is a link here and a player for
            the reader.
          </li>
          <li>
            Where an edit rewrites a block, it writes one notation:
            <code>-</code> for a bullet, <code>*</code> and <code>**</code> for
            italic and bold, <code>#</code> for a heading, <code>---</code> for
            a rule and a fence of backticks for code, also for code that was
            indented. A line break inside a paragraph, which a reader sees as a
            space, becomes a space.
          </li>
        </ul>
      </Card>

      <h3 id="markdown-editor-keyboard">The keyboard</h3>
      <p class="demo-hint">
        <kbd>Tab</kbd> and <kbd>Shift</kbd>+<kbd>Tab</kbd> always leave the
        text, as in every other field, also in a list, a table and a Dialog:
        there is no mode to switch. The toolbar is one tab stop before the text;
        the arrow keys, <kbd>Home</kbd> and <kbd>End</kbd> move between its
        buttons, and a button pressed from the keyboard keeps the focus, so its
        new state is read out. Each button shows its shortcut on hover and on
        focus. This is the editor's whole keymap on your platform, for a project
        to check before it binds a key of its own:
      </p>

      <Card>
        <ul class="markdown-keymap">
          <li v-for="entry in keymap" :key="entry.name">
            <span>{{ entry.name }}</span>
            <span class="markdown-keymap-keys">
              <template v-for="(key, index) in entry.keys" :key="key">
                <template v-if="index">+</template><kbd>{{ key }}</kbd>
              </template>
            </span>
          </li>
        </ul>
      </Card>

      <h3 id="markdown-editor-page-keys">The page's own shortcuts</h3>
      <p class="demo-hint">
        The editor binds nothing to <kbd>Option</kbd> (<kbd>Alt</kbd>) with a
        letter, with <kbd>Enter</kbd> or with an arrow up or down, and it does
        not act on a key the page has cancelled. So a project can bind such a
        key on <code>window</code> and cancel its <code>keydown</code>: the
        shortcut runs and nothing is typed, where macOS would otherwise type ß
        for <kbd>Option</kbd>+<kbd>S</kbd> or start an accent for
        <kbd>Option</kbd>+<kbd>N</kbd>. Without a binding the same keys type
        their character, as do the <kbd>AltGr</kbd> combinations of a Windows or
        Linux layout. Switch the shortcut on and press <kbd>Option</kbd>+<kbd
          >S</kbd
        >
        or <kbd>Option</kbd>+<kbd>N</kbd> in an editor above.
      </p>

      <Card>
        <Switch
          v-model="pageShortcut"
          label="Bind Option+S and Option+N on the page"
        />
        <p class="markdown-page-shortcut" role="status">
          The page's shortcut ran {{ pageShortcutCount }} times.
        </p>
      </Card>

      <p class="demo-hint">
        In a Dialog the editor behaves the same: <kbd>Tab</kbd> walks on to the
        dialog's next control and <kbd>Escape</kbd> closes the dialog.
      </p>

      <Card>
        <Button
          label="Open editor in a dialog"
          @click="editorDialogRef?.openDialog()"
        />
      </Card>
    </section>

    <Dialog
      ref="editorDialog"
      label="Edit a note"
      class="markdown-editor-dialog"
    >
      <div class="markdown-editor-dialog-fields">
        <Input label="Title" />
        <Switch v-model="dialogError" label="custom-error" />
        <MarkdownEditor
          v-model="dialogContent"
          label="Note"
          :custom-error="
            dialogError ? 'The note could not be saved.' : undefined
          "
        />
      </div>
    </Dialog>
  </div>
</template>

<style>
.demo-page.markdown {
  .card {
    margin-block-end: 0;
  }

  .markdown-demo-image {
    inline-size: 1.5rem;
    vertical-align: middle;
  }

  .markdown-cases {
    display: grid;
    gap: var(--space-xl);

    @media (min-width: 768px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    h3 {
      margin-block: 0 var(--space-xs);
      font-size: var(--font-size-md);
    }
  }

  .markdown-notation + .markdown-notation {
    margin-block-start: var(--space-xl);
  }

  .markdown-notation-result img {
    inline-size: 4rem;
  }

  .markdown-notation-source {
    margin: 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .markdown-plain-result {
    margin: 0;
  }

  .markdown-notes {
    margin-block: var(--space-xl) 0;
  }

  .markdown-notes--first {
    margin-block-start: 0;
  }

  .markdown-editor-switch {
    margin-block-end: var(--space-md);
  }

  .markdown-keymap {
    display: grid;
    gap: var(--space-xs) var(--space-xl);
    margin: 0;
    padding: 0;
    list-style: none;

    @media (min-width: 768px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    li {
      display: flex;
      justify-content: space-between;
      gap: var(--space-md);
    }
  }

  .markdown-keymap-keys {
    white-space: nowrap;
  }

  .markdown-note-source {
    min-block-size: 1lh;
    margin-block-start: var(--space-md);
  }

  .markdown-page-shortcut {
    margin-block: var(--space-md) 0;
  }
}

.markdown-editor-dialog {
  --dialog-max-width: 600px;

  .dialog-content {
    padding: var(--space-xl);
  }
}

.markdown-editor-dialog-fields {
  display: grid;
  gap: var(--space-md);
}
</style>
