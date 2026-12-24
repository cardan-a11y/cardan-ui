import { describe, it, expect } from 'vitest';
import { Editor, getSchema } from '@tiptap/core';
import { EditorState } from '@tiptap/pm/state';
import { closeHistory } from '@tiptap/pm/history';
import type { Node as EditorNode } from '@tiptap/pm/model';
import { markdownEditorExtensions } from '../../app/components/Markdown/editorExtensions';
import {
  bareLinks,
  createMarkdownCodec,
} from '../../app/components/Markdown/editorMarkdown';
import { linkHref } from '../../app/components/Markdown/editorLink';
import { renderMarkdown } from '../markdown';

/**
 * MarkdownEditor's value: what the editor reads from markdown and writes
 * back. A reader of the saved text must see what the writer saw, so the
 * measure is MarkdownPreview's HTML, and for a block nobody touched its bytes.
 */

const schema = getSchema(
  markdownEditorExtensions({ imageHosts: () => [], onLink: () => {} }),
);

const render = (text: string) =>
  renderMarkdown(text, {
    origin: 'https://cardan.test',
    videosAsLinks: true,
  }).innerHTML;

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
  [
    'a callout',
    'Before.\n\n:::callout{color="orange"}\nA **bold** text.\n\n- One\n- Two\n:::\n\nAfter.',
  ],
  ['a callout without a color', ':::callout\nText\n:::'],
  [
    'a callout with an icon',
    ':::callout{icon="material-symbols:info-outline-rounded"}\nText\n:::',
  ],
  [
    'a callout with a color and an icon',
    ':::callout{color="default" icon="material-symbols:help-outline-rounded"}\nText\n:::',
  ],
  [
    'a callout with colons in it',
    '::::callout{color="red"}\n```\n:::\n```\n::::',
  ],
  ['keys', 'Press [[Ctrl]]+[[A]] or [[Tab]].'],
  ['a key that is a link', 'A footnote [[1]](https://example.com).'],
  [
    'code in a link',
    'See [the `alt` attribute](https://example.com/x) and [`foo()`](/foo "Foo").',
  ],
  [
    'a bare address after code in a link',
    '[`a` https://b.test](https://b.test)',
  ],
  [
    'code in bold, italic, struck and marked text',
    '**Use `alt`**, *`a` b*, ~~c `d`~~ and ==`e`==.',
  ],
  ['code in bold text in a link', '**Use [the `alt` text](/alt) always**'],
  ['a key in bold text', 'Press **[[A]] key** or *a [[B]]*.'],
  ['a key in brackets before an address', '[Press [[Ctrl]]](/keys)'],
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
  [
    'a list whose items start with a block',
    '- ```\n  code\n  ```\n- > quote\n- ## Heading\n- text',
  ],
  ['a numbered item that starts with code', '1. ```sh\n   pnpm dev\n   ```'],
  ['a list item that is a rule', '- ***\n- text'],
  ['a list item that starts with a list', '- - nested\n- text'],
  ['a line break in a list item', '- one\\\n  two\n- three'],
  ['a line break in bold text', '**one\\\ntwo** three'],
  ['a line break in a quote', '> one\\\n> two'],
  ['an escaped entity', 'A &amp;nbsp; and \\&copy; B'],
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

  it.each([
    'See [the `alt` attribute](https://example.com/x) here.',
    '[`foo()`](https://example.com)',
    '**Use `alt` always**',
    '**Press [[Ctrl]] now**',
  ])('keeps %s as written when its block is edited', (text) => {
    expect(rewritten(text)).toBe(text);
    expect(rewritten(`- one\n- ${text}`)).toBe(`- one\n- ${text}`);
    expect(rewritten(`> One\n>\n> ${text}`)).toBe(`> One\n>\n> ${text}`);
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

  describe('what the writer saw is what the reader gets', () => {
    type Marks = ('bold' | 'italic' | 'code' | 'kbd' | 'link')[];
    const text = (value: string, ...marks: Marks) =>
      schema.text(
        value,
        marks.map((name) =>
          schema.marks[name]!.create(name === 'link' ? { href: '/x' } : null),
        ),
      );
    const br = (...marks: Marks) =>
      schema.node(
        'hardBreak',
        null,
        undefined,
        marks.map((name) => schema.marks[name]!.create()),
      );
    const block = (type: string, ...children: EditorNode[]) =>
      schema.node(type, null, children);
    const write = (...blocks: EditorNode[]) =>
      createMarkdownCodec(schema).serialize(schema.node('doc', null, blocks));
    const read = (...blocks: EditorNode[]) => render(write(...blocks)).trim();

    it('writes a line break in a heading or a table cell as a space', () => {
      expect(read(block('heading', text('A'), br(), text('B')))).toBe(
        '<h1>A B</h1>',
      );
      // A setext heading holds a break in markdown
      expect(rewritten('A\\\nB\n===')).toBe('# A B');

      const cell = (type: string, ...children: EditorNode[]) =>
        block('tableRow', block(type, block('paragraph', ...children)));
      const html = read(
        block(
          'table',
          cell('tableHeader', text('Head')),
          cell('tableCell', text('A'), br(), text('B')),
        ),
      );
      expect(html).toContain('<td>A B</td>');
    });

    it.each([
      '- one',
      '* one',
      '+ one',
      '+',
      '1. one',
      '1.',
      '1) one',
      '# one',
      '> one',
      '  - one',
      '===',
      '---',
      '~~~',
      '    one',
    ])('keeps "%s" text, at the start of a block and after a break', (line) => {
      const shown = line.trim().replace('>', '&gt;');

      expect(read(paragraph(line))).toBe(`<p>${shown}</p>`);
      const lines = [text('Steps:'), br(), text(line), br(), text(line)];
      const html = `<p>Steps:<br>\n${shown}<br>\n${shown}</p>`;
      expect(read(block('paragraph', ...lines))).toBe(html);
      expect(
        read(
          block('bulletList', block('listItem', block('paragraph', ...lines))),
        ),
      ).toBe(`<ul>\n<li>${html.slice(3, -4)}</li>\n</ul>`);
    });

    it('keeps lines that look like a table text', () => {
      const lines = [text('a | b'), br(), text('| - | - |')];
      expect(read(block('paragraph', ...lines))).toBe(
        '<p>a | b<br>\n| - | - |</p>',
      );
    });

    it('keeps the lines of a callout typed as text', () => {
      const [open, close] = [paragraph(':::callout'), paragraph(':::')];
      expect(read(open, paragraph('Text'), close)).toBe(
        '<p>:::callout</p>\n<p>Text</p>\n<p>:::</p>',
      );
      const lines = [text(':::callout'), br(), text('Text'), br(), text(':::')];
      expect(read(block('paragraph', ...lines))).toBe(
        '<p>:::callout<br>\nText<br>\n:::</p>',
      );

      const colored = paragraph(':::callout{color="red"}');
      expect(read(colored, close)).not.toContain('markdown-callout');
      expect(write(paragraph('::: tip'))).toBe('::: tip');
    });

    it('keeps bold and italic text whole around a line break', () => {
      const cases: [EditorNode[], string][] = [
        [[text('Title', 'bold'), br('bold')], '<strong>Title</strong>'],
        [
          [text('Title', 'bold'), br('bold'), text('text')],
          '<strong>Title</strong><br>\ntext',
        ],
        [
          [text('Title', 'bold'), br('bold'), br('bold'), text('text')],
          '<strong>Title</strong><br>\n<br>\ntext',
        ],
        [[text('a'), br('italic'), text('b', 'italic')], 'a<br>\n<i>b</i>'],
        [
          [text('a', 'bold'), br('bold'), text('- b', 'bold')],
          '<strong>a<br>\n- b</strong>',
        ],
        [[text('a', 'bold'), br('bold'), text(' ')], '<strong>a</strong>'],
      ];

      for (const [content, html] of cases) {
        expect(read(block('paragraph', ...content))).toBe(`<p>${html}</p>`);
      }
    });

    it('breaks a line between code and between keys', () => {
      expect(
        read(
          block('paragraph', text('a', 'code'), br('code'), text('b', 'code')),
        ),
      ).toBe('<p><code>a</code><br>\n<code>b</code></p>');
      expect(
        read(block('paragraph', text('a', 'kbd'), br('kbd'), text('b', 'kbd'))),
      ).toBe('<p><kbd>a</kbd><br>\n<kbd>b</kbd></p>');
    });

    it('keeps an entity typed as text, and an ampersand as it is', () => {
      const typed = 'Use &nbsp; &#8212; &#x2014; or <button> & R&D';
      expect(read(paragraph(typed))).toBe(
        '<p>Use &amp;nbsp; &amp;#8212; &amp;#x2014; or &lt;button&gt; &amp; R&amp;D</p>',
      );
      expect(write(paragraph('R&D & co; a'))).toBe('R&D & co; a');
      expect(render(rewritten('A &amp;nbsp; B'))).toBe(
        render('A &amp;nbsp; B'),
      );
    });

    it('keeps equals signs typed as text', () => {
      expect(read(paragraph('Not ==marked== but a==b==c'))).toBe(
        '<p>Not ==marked== but a==b==c</p>',
      );
      expect(write(paragraph('if a == b == c'))).toBe('if a == b == c');
    });

    it('writes an address with a space that is its own link as a link', () => {
      const href = 'https://example.com/my file.pdf';
      const link = schema.marks.link!.create({ href });

      expect(read(block('paragraph', schema.text(href, [link])))).toContain(
        'href="https://example.com/my%20file.pdf"',
      );
    });

    it('keeps an entity name in the address of a link', () => {
      const link = schema.marks.link!.create({ href: '/a?b=1&copy;=2' });

      expect(read(block('paragraph', schema.text('text', [link])))).toContain(
        'href="/a?b=1&amp;copy;=2"',
      );
    });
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

  it('keeps the source of a block whose edit was undone, while another edit stays', () => {
    const editor = new Editor({
      extensions: markdownEditorExtensions({
        imageHosts: () => [],
        onLink: () => {},
      }),
    });
    const codec = createMarkdownCodec(editor.schema);
    editor.view.updateState(
      EditorState.create({
        doc: codec.parse('* item\n\nOne'),
        plugins: editor.state.plugins,
      }),
    );
    codec.keep(editor.state.doc);
    const loaded = editor.state.doc.firstChild;

    // An edit in the paragraph, then one in the list, which is undone
    const end = editor.state.doc.content.size - 1;
    editor.view.dispatch(closeHistory(editor.state.tr.insertText('!', end)));
    editor.view.dispatch(editor.state.tr.insertText('s', 7));
    expect(codec.serialize(editor.state.doc)).toBe('- items\n\nOne!');
    editor.commands.undo();

    // The undo rebuilt the list: a node of its own, equal to the one loaded
    expect(editor.state.doc.firstChild).not.toBe(loaded);
    expect(codec.serialize(editor.state.doc)).toBe('* item\n\nOne!');
    editor.destroy();
  });

  it('gives a block that an undo rebuilt, equal to the one loaded at its place, its own source back', () => {
    const text = '* item\n* other\n\nOne.';
    const { codec, document } = load(text);
    // An undo puts back a new node, equal to the one it replaced
    const edited = withBlocks(document, ([list]) => [
      schema.nodeFromJSON(list!.toJSON()),
      paragraph('Two.'),
    ]);

    expect(codec.serialize(edited)).toBe('* item\n* other\n\nTwo.');
  });

  it('rewrites a block that differs from the one loaded at its place', () => {
    const { codec, document } = load('* item\n\nOne.');
    const edited = withBlocks(document, ([, last]) => [
      schema.nodeFromJSON({
        type: 'bulletList',
        content: [
          {
            type: 'listItem',
            content: [
              { type: 'paragraph', content: [{ type: 'text', text: 'items' }] },
            ],
          },
        ],
      }),
      last!,
    ]);

    expect(codec.serialize(edited)).toBe('- items\n\nOne.');
  });
});

describe("MarkdownEditor's link dialog", () => {
  it.each([
    ['example.com/page', 'https://example.com/page'],
    ['www.example.com', 'https://www.example.com'],
    ['example.com:8080/x', 'https://example.com:8080/x'],
    ['localhost:3000', 'https://localhost:3000'],
    ['info@example.com', 'mailto:info@example.com'],
    ['  https://example.com  ', 'https://example.com'],
    ['HTTP://example.com', 'HTTP://example.com'],
    ['mailto:info@example.com', 'mailto:info@example.com'],
    ['tel:+31201234567', 'tel:+31201234567'],
    ['tel:0201234567', 'tel:0201234567'],
    ['/contact', '/contact'],
    ['//example.com', '//example.com'],
    ['#prices', '#prices'],
    ['?page=2', '?page=2'],
    ['./guide', './guide'],
  ])('writes %s as %s', (address, href) => {
    expect(linkHref(address)).toBe(href);
  });

  it.each([
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox',
    'ftp://example.com',
    'file:///etc/passwd',
  ])('refuses %s', (address) => {
    expect(linkHref(address)).toBeNull();
  });
});

describe("MarkdownEditor's bare links", () => {
  it('finds what MarkdownPreview links, and only that, as typed', () => {
    const text =
      'See https://example.com/a_b, www.example.com and a@b.nl or example.com now.';
    const found = bareLinks(text);
    const hrefs = [...render(text).matchAll(/href="([^"]+)"/g)].map(
      (match) => match[1],
    );

    expect(found.map((link) => link.href)).toEqual(hrefs);
    expect(found.map((link) => link.text)).toContain('https://example.com/a_b');
    expect(found.map((link) => link.text)).toContain('a@b.nl');
  });
});
