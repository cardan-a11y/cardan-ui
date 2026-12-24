<script setup lang="ts">
import md from '~/data/demo.md?raw';
import {
  isMac,
  markdownEditorShortcuts,
  shortcutKeys,
} from '../../app/components/Markdown/editorKeys';

useHead({ title: 'Markdown Editor' });

const content = ref(md);
const editorDialogRef = useTemplateRef<DialogComponent>('editorDialog');
const dialogContent = ref('A note in a **dialog**.');
const dialogError = ref(false);
const note = ref('');

const stateContent = ref(
  'A text in a field that can be **disabled** or *read-only*.',
);
const stateDisabled = ref(false);
const stateReadonly = ref(false);
const stateInvalid = ref(false);
// autofocus works on mount: the switch remounts the editor
const stateAutofocus = ref(false);

const callout = ref(
  [
    'Before the callout.',
    '',
    ':::callout{color="orange"}',
    'Not every plan has this.',
    ':::',
    '',
    'After the callout.',
  ].join('\n'),
);

const summary = ref('A *short* summary.');
const posted = ref<string>();

function onPost(data: FormData) {
  posted.value = String(data.get('summary') ?? '');
}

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
  mac.value = isMac();
});
onBeforeUnmount(() => window.removeEventListener('keydown', onPageShortcut));
</script>

<template>
  <div class="demo-page markdown-editor-page">
    <p class="demo-eyebrow">Content</p>
    <h1>Markdown Editor</h1>
    <p class="demo-lead">
      <code>MarkdownEditor</code> is the rich text field that writes markdown,
      built on Tiptap. The text shows as
      <NuxtLink to="/markdown">MarkdownPreview</NuxtLink> renders it, and
      <code>v-model</code> is still the markdown.
    </p>

    <section class="demo-section" aria-labelledby="markdown-editor-empty">
      <h2 id="markdown-editor-empty">An empty editor and its markdown</h2>
      <p class="demo-hint">
        An empty editor, with a <code>placeholder</code> and an
        <code>instruction</code>. Under it stands the markdown it emits, as the
        API would store it. Type a list, a heading or a web address and watch
        the markdown change with it.
      </p>

      <Card>
        <MarkdownEditor
          v-model="note"
          label="Note"
          placeholder="Write a note"
          instruction="Markdown works: type ## for a heading or - for a list."
        />

        <pre class="markdown-editor-page-source" data-case="note-source">{{
          note
        }}</pre>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="markdown-editor-field">
      <h2 id="markdown-editor-field">An editor with a text</h2>
      <p class="demo-hint">
        There is no second pane with a preview: the text is the preview. The API
        stores what it stored before, since <code>v-model</code> is the
        markdown; this editor holds the same demo text that
        <NuxtLink to="/markdown">the Markdown page</NuxtLink> renders. A text
        nobody edited is emitted unchanged, byte for byte, and an edit rewrites
        only the block it is in: every other block keeps its own source, also a
        notation the editor has no button for.
      </p>

      <Card>
        <MarkdownEditor v-model="content" label="Markdown Editor" hide-label />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="markdown-editor-callout">
      <h2 id="markdown-editor-callout">A callout in the text</h2>
      <p class="demo-hint">
        A text with a callout, written as
        <NuxtLink to="/markdown">the Markdown page</NuxtLink> shows, has the
        same box in the editor, with text to edit. There is no button for a
        callout yet: its color, its icon and a new callout come from the
        markdown. Press <kbd>Enter</kbd> on an empty last line to leave the box.
      </p>

      <Card>
        <MarkdownEditor v-model="callout" label="Text with a callout" />

        <pre class="markdown-editor-page-source" data-case="callout-source">{{
          callout
        }}</pre>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="markdown-editor-states">
      <h2 id="markdown-editor-states">A field like the others</h2>
      <p class="demo-hint">
        MarkdownEditor renders through <code>FormField</code>, as Input,
        Textarea and ComboBox do, so it has their label, required chip, error
        and instruction, in the same places and with the same look. It takes
        their props too: <code>required</code>, <code>error-message</code>,
        <code>custom-error</code>, <code>show-invalid</code>,
        <code>disabled</code>, <code>readonly</code>, <code>name</code> and
        <code>aria-describedby</code>, and its <code>end</code> slot puts a
        control beside the field, such as a help Tooltip.
      </p>

      <Card>
        <div class="markdown-editor-page-switches">
          <Switch v-model="stateDisabled" label="disabled" />
          <Switch v-model="stateReadonly" label="readonly" />
          <Switch v-model="stateInvalid" label="required, show-invalid" />
          <Switch v-model="stateAutofocus" label="autofocus (remounts)" />
        </div>

        <MarkdownEditor
          :key="String(stateAutofocus)"
          v-model="stateContent"
          :autofocus="stateAutofocus"
          label="Description"
          instruction="What the course is about, in a few sentences."
          :disabled="stateDisabled"
          :readonly="stateReadonly"
          :required="stateInvalid"
          :show-invalid="stateInvalid"
        >
          <template #end>
            <Tooltip label="About the description">
              The description shows on the course's page, under its title.
            </Tooltip>
          </template>
        </MarkdownEditor>

        <ul class="markdown-editor-page-notes">
          <li>
            A disabled editor is dimmed as a disabled Textarea is, and has no
            tab stop: neither its text nor its toolbar can be reached with
            <kbd>Tab</kbd>. A read-only editor keeps its text in the tab order,
            so it can be read and selected, but it cannot be changed, and its
            toolbar has no tab stop. The browser checks neither: their error
            never shows.
          </li>
          <li>
            The error stands under the field and the instruction under the
            error, as in every other field. Switch on
            <em>required, show-invalid</em> and empty the text to see it.
          </li>
          <li>
            An attribute on the component, such as <code>aria-label</code> or
            <code>data-testid</code>, goes to the textbox;
            <code>class</code> and <code>style</code> go to the field around it.
            An editor without a <code>label</code> therefore takes its name from
            <code>aria-label</code> or <code>aria-labelledby</code>.
          </li>
          <li>
            A click on the label puts the caret in the text, as it does for a
            Textarea.
          </li>
          <li>
            With <code>autofocus</code> the caret is in the text as soon as the
            editor is on the page. The prop works on mount only, so the switch
            remounts this editor to show it.
          </li>
        </ul>
      </Card>

      <p class="demo-hint">
        With <code>name</code>, the value is in the form's data: a hidden
        textarea carries it, so a form that the browser posts itself sends the
        markdown, and the <code>FormData</code> that Form's
        <code>submit</code> event gives holds it too.
      </p>

      <Card>
        <Form class="markdown-editor-page-form" @submit="onPost">
          <MarkdownEditor
            v-model="summary"
            class="markdown-editor-page-summary"
            label="Summary"
            name="summary"
          />
          <Button type="submit" variant="primary" label="Submit" />
        </Form>
        <p class="markdown-editor-page-posted" role="status">
          <template v-if="posted !== undefined">
            The form's data holds <code>summary</code>:
            <code>{{ posted }}</code>
          </template>
        </p>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="markdown-editor-writing">
      <h2 id="markdown-editor-writing">Writing</h2>
      <p class="demo-hint">
        What a writer can type, paste and link, and how the editor writes it
        back as markdown.
      </p>

      <Card>
        <ul
          class="markdown-editor-page-notes markdown-editor-page-notes--first"
        >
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
            A web address or an e-mail address that is typed in the text shows
            as a link at once, where the reader's page would link it, and the
            markdown keeps it exactly as it was typed:
            <code>See https://example.com now</code>, without angle brackets or
            a link of its own.
          </li>
          <li>
            The link dialog (<kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>K</kbd> or the
            toolbar) writes a link for the selected words. A path, an anchor or
            a query (<code>/contact</code>, <code>#prices</code>) stays as it
            is, an e-mail address gets <code>mailto:</code> and a host, also one
            with a port such as <code>localhost:3000</code>, gets
            <code>https://</code>. Only the <code>http</code>,
            <code>https</code>, <code>mailto</code> and <code>tel</code>
            schemes are accepted: an address such as
            <code>javascript:alert(1)</code> is refused with an error on the
            field, and nothing is written. An empty address removes the link.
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
            space, becomes a space. An edit that is undone gives the block its
            own source back, so a list written with <code>*</code> keeps its
            stars after an edit and an undo.
          </li>
          <li>
            Text that markdown would read as syntax stays the text that was
            typed: a line that starts with <code>1)</code> or <code>#</code>, or
            an entity such as <code>&amp;nbsp;</code>, is written with a
            backslash before it.
          </li>
          <li>
            <kbd>Shift</kbd>+<kbd>Enter</kbd> starts a new line in a paragraph,
            a list item or a quote. It does nothing in a heading or a table
            cell, where markdown has no line break; a break that is pasted there
            is saved as a space.
          </li>
          <li>
            A code block has a Language select above its code. It lists the
            languages whose colours the editor and MarkdownPreview know, and
            keeps a language it does not list, which a fence named.
          </li>
        </ul>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="markdown-editor-keyboard">
      <h2 id="markdown-editor-keyboard">The keyboard</h2>
      <p class="demo-hint">
        <kbd>Tab</kbd> and <kbd>Shift</kbd>+<kbd>Tab</kbd> always leave the
        text, as in every other field, also in a list, a table and a Dialog:
        there is no mode to switch. The toolbar is one tab stop before the text;
        the arrow keys, <kbd>Home</kbd> and <kbd>End</kbd> move between its
        buttons, and a button pressed from the keyboard keeps the focus, so its
        new state is read out. Each button shows its shortcut on hover and on
        focus. While the toolbar sticks under the page's header, the caret is
        kept clear of it as the text scrolls. This is the editor's whole keymap
        on your platform, for a project to check before it binds a key of its
        own:
      </p>

      <Card>
        <ul class="markdown-editor-page-keymap">
          <li
            v-for="entry in keymap"
            :key="entry.name"
            class="markdown-editor-page-keymap-entry"
          >
            <span>{{ entry.name }}</span>
            <span class="markdown-editor-page-keys">
              <template v-for="(key, index) in entry.keys" :key="key">
                <template v-if="index">+</template><kbd>{{ key }}</kbd>
              </template>
            </span>
          </li>
        </ul>

        <ul class="markdown-editor-page-notes">
          <li>
            Indenting and outdenting a list item use the bracket keys, which a
            German, French or Belgian keyboard types with <kbd>AltGr</kbd>. The
            editor leaves <kbd>AltGr</kbd> to the page so that it types its
            character, so on those layouts these two shortcuts do not work: use
            the Indent and Outdent buttons of the toolbar there.
          </li>
          <li>
            On Windows and Linux the code block has no shortcut, since
            <kbd>Ctrl</kbd>+<kbd>Alt</kbd> is <kbd>AltGr</kbd> there; the
            toolbar and three backticks make one.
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
        <p class="markdown-editor-page-shortcut" role="status">
          The page's shortcut ran {{ pageShortcutCount }} times.
        </p>
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="markdown-editor-dialog">
      <h2 id="markdown-editor-dialog">In a dialog</h2>
      <p class="demo-hint">
        In a Dialog the editor behaves the same: <kbd>Tab</kbd> walks on to the
        dialog's next control and <kbd>Escape</kbd> closes the dialog. The
        toolbar does not stick there, since the dialog scrolls as a whole.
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
      class="markdown-editor-page-dialog"
    >
      <div class="markdown-editor-page-dialog-fields">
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
.markdown-editor-page {
  .card {
    margin-block-end: 0;
  }

  .markdown-editor-page-switches {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-xs) var(--space-xl);
    margin-block-end: var(--space-md);
  }

  .markdown-editor-page-source {
    min-block-size: 1lh;
    margin-block: var(--space-md) 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .markdown-editor-page-notes {
    margin-block: var(--space-xl) 0;
  }

  .markdown-editor-page-notes--first {
    margin-block-start: 0;
  }

  .markdown-editor-page-summary {
    flex-basis: 100%;
  }

  .markdown-editor-page-posted {
    min-block-size: 1lh;
    margin-block: var(--space-md) 0;
    overflow-wrap: anywhere;
  }

  .markdown-editor-page-keymap {
    display: grid;
    gap: var(--space-xs) var(--space-xl);
    margin: 0;
    padding: 0;
    list-style: none;

    @media (min-width: 768px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  .markdown-editor-page-keymap-entry {
    display: flex;
    justify-content: space-between;
    gap: var(--space-md);
  }

  .markdown-editor-page-keys {
    white-space: nowrap;
  }

  .markdown-editor-page-shortcut {
    margin-block: var(--space-md) 0;
  }
}

.markdown-editor-page-dialog {
  --dialog-max-width: 640px;

  .dialog-content {
    padding: var(--space-xl);
  }
}

.markdown-editor-page-dialog-fields {
  display: grid;
  gap: var(--space-md);
}
</style>
