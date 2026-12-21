import { describe, it, expect } from 'vitest';
import { getSchema } from '@tiptap/core';
import type { Node as EditorNode } from '@tiptap/pm/model';
import { markdownEditorExtensions } from '../../app/components/Markdown/editorExtensions';
import { createMarkdownCodec } from '../../app/components/Markdown/editorMarkdown';
import { renderMarkdown } from '../../app/components/Markdown/renderer';

/**
 * MarkdownEditor's value: what the editor reads from markdown and writes
 * back. A reader of the saved text must see what the writer saw, so the
 * measure is MarkdownPreview's HTML, and for a block nobody touched its bytes.
 */

const schema = getSchema(
  markdownEditorExtensions({ imageHosts: () => [], onLink: () => {} }),
);

const render = (text: string) =>
  renderMarkdown(text, { origin: 'https://cardan.test' });

/** As the editor loads a text: parsed, its blocks tied to their source */
function load(text: string) {
  const codec = createMarkdownCodec(schema);
  const document = codec.parse(text);
  codec.keep(document);
  return { codec, document };
}

/** Written anew, as after an edit in every block */
function rewritten(text: string) {
  const codec = createMarkdownCodec(schema);
  return codec.serialize(codec.parse(text));
}

function withBlocks(
  document: EditorNode,
  change: (children: EditorNode[]) => EditorNode[],
) {
  const children: EditorNode[] = [];
  document.forEach((child) => children.push(child));
  return schema.node('doc', null, change(children));
}

const paragraph = (text: string) =>
  schema.node('paragraph', null, [schema.text(text)]);

/** One case per notation MarkdownPreview renders in its safe mode */
const NOTATIONS: [name: string, text: string][] = [
  ['a paragraph with a trailing space', 'A text with a trailing space '],
  ['blank lines at the end', 'A text\n\n\n'],
  ['more blank lines than one between blocks', 'One\n\n\n\nTwo'],
  ['a soft line break', 'Line one\nline two'],
  ['a hard break with two spaces', 'Line one  \nline two'],
  ['a hard break with a backslash', 'Line one\\\nline two'],
  ['Windows line ends', 'One\r\n\r\nTwo'],
  ['headings', '# One\n\n## Two\n\n###### Six'],
  ['a setext heading', 'Title\n=====\n\nSub\n---'],
  ['a closed heading', '## Title ##'],
  ['bold and italic with underscores', 'An _italic_, __bold__ and ***both***.'],
  ['strikethrough', 'A ~~struck~~ word.'],
  ['marked text', 'Some ==marked== text.'],
  ['inline code', 'Run `pnpm dev` and ``a ` tick``.'],
  ['a colour swatch', 'A `#ff0000` swatch and `rgb(0 0 0)`.'],
  ['keys', 'Press [[Ctrl]]+[[A]] or [[Tab]].'],
  ['a key that is a link', 'A footnote [[1]](https://example.com).'],
  ['a link with a title', '[text](https://example.com "A title")'],
  ['a link to a path', 'See [the README](/readme).'],
  ['a bare address', 'See https://example.com/a_b_c and www.example.com.'],
  ['an address in angle brackets', '<https://example.com> and <a@example.com>'],
  [
    'a reference link',
    '[text][ref] and [ref].\n\n[ref]: https://example.com "Title"',
  ],
  [
    'a video link',
    'Intro:\n\nhttps://youtube.com/watch?v=PGvgdZuQu6w\n\nAfter.',
  ],
  ['an image in a line', 'Text ![alt](/favicon.svg) text.'],
  ['an image with a caption', '![The symbol](/favicon.svg "A caption")'],
  ['an image from another host', '![A pixel](https://example.com/pixel.png)'],
  ['an attribute on a phrase', 'A phrase in *English*{lang=en} here.'],
  ['an attribute on a paragraph', 'Een alinea in het Nederlands.\n{lang=nl}'],
  ['an attribute on a heading', '## Titel {lang=nl dir=ltr}'],
  ['a class on an image', '![Symbol](/favicon.svg){.markdown-demo-image}'],
  ['raw HTML', 'A <b onclick="alert(1)">bold</b> word and <img src="x">.'],
  ['an HTML block', '<details><summary>More</summary>Text</details>'],
  ['an HTML comment', '<!-- a comment -->\n\nText'],
  ['entities', 'A &amp; B &copy; < > "quotes"'],
  ['escaped characters', 'A \\* star, a \\_ and 2 * 3 * 4, snake_case_name.'],
  ['an escaped number at the start', '2024\\. was a year. 1986. A great year.'],
  ['Dutch quotes and dashes', 'Zie „WCAG” – ‘Contrast (minimum)’'],
  ['a quote', '> One\n>\n> Two'],
  [
    'a quote with a source',
    '> A quote.\n>\n> -- **W3C**, [WCAG 2.2](https://www.w3.org/TR/WCAG22/)',
  ],
  ['a quote in a quote, with a list', '> One\n>\n> > Two\n>\n> - item'],
  ['a list with stars, nested', '* one\n* two\n  * nested\n* three'],
  ['a loose list', '- one\n\n- two\n\n  second paragraph\n\n- three'],
  ['a numbered list that starts at 3', '3. three\n4. four\n5. five'],
  ['a numbered list with brackets', '1) one\n2) two'],
  ['code in a list', '1. Step:\n\n   ```sh\n   pnpm dev\n   ```\n2. Next'],
  ['a task list', '- [ ] open\n- [x] done'],
  ['a code block with a language', '```ts\nconst a = 1;\n\n  indented();\n```'],
  ['a fence in a fence', '~~~\n```\nnested fence\n```\n~~~'],
  ['a rule', 'A\n\n***\n\nB'],
  [
    'a table',
    '| A | B |\n| --- | :-: |\n| `x` | **y** |\n| 1 \\| 2 | [l](/x) |',
  ],
];

describe("MarkdownEditor's markdown", () => {
  describe.each(NOTATIONS)('%s', (name, text) => {
    it('comes back unchanged from a text nobody edited', () => {
      const { codec, document } = load(text);

      expect(codec.serialize(document)).toBe(text);
    });

    it('survives an edit elsewhere in the text, byte for byte', () => {
      const { codec, document } = load(`First.\n\n${text}`);
      const edited = withBlocks(document, ([, ...rest]) => [
        paragraph('Edited.'),
        ...rest,
      ]);

      expect(codec.serialize(edited)).toBe(`Edited.\n\n${text}`);
    });

    it('reads the same in MarkdownPreview after an edit in its own block', () => {
      // A line break in a paragraph is a space to a reader, and is written as one
      const read =
        name === 'a soft line break' ? text.replace('\n', ' ') : text;

      expect(render(rewritten(text))).toBe(render(read));
    });
  });

  it('writes an edited block in one notation', () => {
    expect(rewritten('* one\n* two')).toBe('- one\n- two');
    expect(rewritten('An _italic_ and __bold__ word.')).toBe(
      'An *italic* and **bold** word.',
    );
    expect(rewritten('Title\n=====')).toBe('# Title');
    expect(rewritten('A\n\n***\n\nB')).toBe('A\n\n---\n\nB');
    expect(rewritten('~~~\ncode\n~~~')).toBe('```\ncode\n```');
    expect(rewritten('Line one\nline two')).toBe('Line one line two');
    expect(rewritten('    indented code')).toBe('```\nindented code\n```');
  });

  it('keeps a link definition when the block before it is edited', () => {
    const text = '[text][ref]\n\nLast.\n\n[ref]: https://example.com';
    const { codec, document } = load(text);
    const edited = withBlocks(document, ([first]) => [
      first!,
      paragraph('Edited.'),
    ]);

    expect(codec.serialize(edited)).toBe(
      '[text][ref]\n\nEdited.\n\n[ref]: https://example.com',
    );
  });

  it('writes a link whose address has a space or angle bracket as a link', () => {
    const link = schema.marks.link!.create({ href: 'https://a.test/a b<c>' });
    const edited = schema.node('doc', null, [
      schema.node('paragraph', null, [schema.text('text', [link])]),
    ]);
    const text = createMarkdownCodec(schema).serialize(edited);

    expect(render(text)).toContain('href="https://a.test/a%20b%3Cc%3E"');
  });

  it('leaves out the empty paragraph the editor keeps after a last block', () => {
    const text = '```\ncode\n```\n';
    const { codec, document } = load(text);
    const edited = withBlocks(document, (blocks) => [
      ...blocks,
      schema.node('paragraph'),
    ]);

    expect(codec.serialize(edited)).toBe(text);
  });
});
