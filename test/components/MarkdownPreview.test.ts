import { describe, it, expect, onTestFinished, vi } from 'vitest';
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime';
import { MarkdownPreview } from '#components';
import { useAppConfig } from '#imports';
import { accessibleName, expectNoViolations } from '../a11y';
import { renderMarkdown } from '../markdown';

// Counts every use of highlight.js (the component reads `hljs` once per
// load), so a text without a code block provably does not load it
const { useHighlight } = vi.hoisted(() => ({ useHighlight: vi.fn() }));
vi.mock('../../app/components/Markdown/highlight', async (importOriginal) => {
  const original = await importOriginal<{ hljs: unknown }>();

  return {
    get hljs() {
      useHighlight();
      return original.hljs;
    },
  };
});

describe('MarkdownPreview', () => {
  it('loads highlight.js only once a text has a code block', async () => {
    useHighlight.mockClear();

    const wrapper = await mountSuspended(MarkdownPreview, {
      props: { content: 'No code here.' },
      attachTo: document.body,
    });

    expect(wrapper.find('pre').exists()).toBe(false);
    expect(useHighlight).not.toHaveBeenCalled();

    await wrapper.setProps({ content: '```js\nconst a = 1;\n```' });

    await vi.waitFor(() =>
      expect(wrapper.find('code.hljs .hljs-keyword').exists()).toBe(true),
    );
    expect(useHighlight).toHaveBeenCalledTimes(1);
    await expectNoViolations();
  });

  it('colours a code block after mount and keeps its text', async () => {
    const wrapper = await mountSuspended(MarkdownPreview, {
      props: { content: '```css\n.a { color: red; }\n```' },
      attachTo: document.body,
    });

    const code = wrapper.get('pre code.hljs');
    expect(code.attributes('data-lang')).toBe('css');

    // highlight.js loads after mount, on demand
    await vi.waitFor(() =>
      expect(code.find('.hljs-selector-class').exists()).toBe(true),
    );
    expect(code.text()).toContain('.a { color: red; }');
    await expectNoViolations();
  });

  it('colours a changed code block anew, also with spaces at its start', async () => {
    const wrapper = await mountSuspended(MarkdownPreview, {
      props: { content: '```js\nconst a = 1;\n```' },
    });
    const keywords = () =>
      wrapper.findAll('.hljs-keyword').map((keyword) => keyword.text());
    await vi.waitFor(() => expect(keywords()).toEqual(['const']));

    await wrapper.setProps({ content: '```js\n\n  let b = 2;\n```\n\nText' });

    expect(keywords()).toEqual(['let']);
    expect(wrapper.get('code').element.textContent).toBe('\n  let b = 2;\n');
    expect(wrapper.get('p').text()).toBe('Text');
  });

  it('colours the code of a trusted text, in its HTML', async () => {
    const wrapper = await mountSuspended(MarkdownPreview, {
      props: {
        content: '<b>Raw</b>\n\n```js\nconst a = "<i>";\n```',
        trusted: true,
      },
    });

    await vi.waitFor(() =>
      expect(wrapper.find('.hljs-keyword').exists()).toBe(true),
    );
    expect(wrapper.get('b').text()).toBe('Raw');
    expect(wrapper.find('i').exists()).toBe(false);
    expect(wrapper.get('code').text()).toBe('const a = "<i>";');
  });

  it('gives the header cells of a table a scope', async () => {
    const wrapper = await mountSuspended(MarkdownPreview, {
      props: { content: '| Fence | Grammar |\n| --- | --- |\n| css | css |' },
      attachTo: document.body,
    });

    const headers = wrapper.findAll('th');
    expect(headers).toHaveLength(2);
    expect(headers.map((th) => th.attributes('scope'))).toEqual(['col', 'col']);
    await expectNoViolations();
  });

  it('says in hidden text that a link opens in a new window', async () => {
    const wrapper = await mountSuspended(MarkdownPreview, {
      props: {
        content:
          'The [guide](https://example.com/guide "The guide") and the [docs](https://example.com/docs).',
      },
      attachTo: document.body,
    });

    const [guide, docs] = wrapper.findAll('a');
    expect(guide?.attributes('target')).toBe('_blank');
    expect(guide?.attributes('title')).toBe('The guide');
    expect(docs?.attributes('title')).toBeUndefined();
    expect(guide?.get('.visuallyhidden').text()).toBe('(open in new window)');
    expect(docs?.get('.visuallyhidden').text()).toBe('(open in new window)');
    await expectNoViolations();
  });

  it('renders a bare video link as a player, or as a link with videos-as-links', async () => {
    // VideoPlayer asks the layer's own route for the title; the test
    // environment's fetch serves a registered endpoint
    const oembed = vi.fn(() => ({
      title: 'Never Gonna Give You Up',
      width: 480,
      height: 270,
    }));
    onTestFinished(
      registerEndpoint('/_cardan/video/youtube/dQw4w9WgXcQ', oembed),
    );

    const content =
      'Watch this:\n\nhttps://www.youtube.com/watch?v=dQw4w9WgXcQ';
    const player = await mountSuspended(MarkdownPreview, {
      props: { content },
      attachTo: document.body,
    });
    const link = await mountSuspended(MarkdownPreview, {
      props: { content, videosAsLinks: true },
    });

    expect(player.find('a[href*="youtube.com"]').exists()).toBe(false);
    await vi.waitFor(() =>
      expect(accessibleName(player.get('button'))).toBe(
        'Play video: Never Gonna Give You Up',
      ),
    );
    expect(oembed).toHaveBeenCalledOnce();
    expect(link.get('a[href*="youtube.com"]').attributes('target')).toBe(
      '_blank',
    );
    expect(link.find('button').exists()).toBe(false);
    expect(link.text()).toContain('Watch this:');
  });

  it('gives a new video in the same place a fresh player, with its own title', async () => {
    const titles: Record<string, string> = {
      dQw4w9WgXcQ: 'Never Gonna Give You Up',
      '9bZkp7q19f0': 'Gangnam Style',
    };
    for (const [id, title] of Object.entries(titles)) {
      onTestFinished(
        registerEndpoint(`/_cardan/video/youtube/${id}`, () => ({
          title,
          width: 480,
          height: 270,
        })),
      );
    }
    const wrapper = await mountSuspended(MarkdownPreview, {
      props: { content: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
      attachTo: document.body,
    });
    await vi.waitFor(() =>
      expect(accessibleName(wrapper.get('button'))).toBe(
        'Play video: Never Gonna Give You Up',
      ),
    );

    await wrapper.get('button').trigger('click');
    await wrapper.setProps({
      content: 'https://www.youtube.com/watch?v=9bZkp7q19f0',
    });

    await vi.waitFor(() =>
      expect(accessibleName(wrapper.get('button'))).toBe(
        'Play video: Gangnam Style',
      ),
    );
    expect(wrapper.find('iframe').exists()).toBe(false);
  });

  it('keeps a link to the site itself in the window', async () => {
    const { origin } = window.location;
    const wrapper = await mountSuspended(MarkdownPreview, {
      props: {
        content: `The [course](${origin}/courses/1), the [route](/courses/2) and the [guide](https://example.com/guide).`,
      },
      attachTo: document.body,
    });

    const [course, route, guide] = wrapper.findAll('a');
    for (const link of [course, route]) {
      expect(link?.attributes('target')).toBeUndefined();
      expect(link?.attributes('title')).toBeUndefined();
      expect(link?.find('.visuallyhidden').exists()).toBe(false);
    }
    expect(guide?.attributes('target')).toBe('_blank');
    expect(guide?.get('.visuallyhidden').text()).toBe('(open in new window)');
    await expectNoViolations();
  });

  it('judges a link by the origin it is given, as on the server', () => {
    const page = renderMarkdown(
      'The [course](https://cardan.academy/courses/1) and the [guide](https://example.com/guide).',
      { origin: 'https://cardan.academy' },
    );
    const [course, guide] = page.querySelectorAll('a');
    expect(course?.hasAttribute('target')).toBe(false);
    expect(course?.querySelector('.visuallyhidden')).toBeNull();
    expect(guide?.getAttribute('target')).toBe('_blank');
  });

  it('leaves a code block in an unknown language plain and escaped', async () => {
    useHighlight.mockClear();

    const wrapper = await mountSuspended(MarkdownPreview, {
      props: { content: '```brainfuck\n<b>+[-]</b>\n```' },
      attachTo: document.body,
    });

    const code = wrapper.get('pre code.hljs');
    expect(code.attributes('data-lang')).toBe('brainfuck');
    expect(code.find('b').exists()).toBe(false);
    expect(code.text()).toContain('<b>+[-]</b>');

    // highlight.js loaded, found no grammar: the block keeps its escaped text
    await vi.waitFor(() => expect(useHighlight).toHaveBeenCalled());
    expect(code.find('span').exists()).toBe(false);
    await expectNoViolations();
  });

  it('keeps hostile input inert on its default path, between videos too', async () => {
    onTestFinished(
      registerEndpoint('/_cardan/video/youtube/dQw4w9WgXcQ', () => ({
        title: 'Never Gonna Give You Up',
        width: 480,
        height: 270,
      })),
    );
    const hostile = [
      '<script>alert(1)</script>',
      '<img src="x" onerror="alert(1)">',
      '<style>body { display: none }</style>',
      'A [link](javascript:alert(1)) and *text*{onclick="alert(1)" style="display:none"}.',
      '![Pixel](https://evil.example/track.png)',
    ].join('\n\n');

    const wrapper = await mountSuspended(MarkdownPreview, {
      props: {
        content: `${hostile}\n\nhttps://www.youtube.com/watch?v=dQw4w9WgXcQ\n\n${hostile}`,
      },
      attachTo: document.body,
    });

    expect(
      wrapper
        .find('script, style, [onerror], [onclick], [style*="display"]')
        .exists(),
    ).toBe(false);
    expect(wrapper.find('img[src*="evil.example"]').exists()).toBe(false);
    expect(wrapper.find('a[href^="javascript"]').exists()).toBe(false);
    expect(wrapper.text().split('<script>alert(1)</script>')).toHaveLength(3);
    const links = wrapper.findAll('a[href="https://evil.example/track.png"]');
    expect(links).toHaveLength(2);
    for (const link of links) expect(link.text()).toContain('Pixel');
  });

  it("shows an image from the page's origin and a host from the app config", async () => {
    const { cardan } = useAppConfig();
    const before = [...cardan.markdownImageHosts];
    cardan.markdownImageHosts.push('cdn.cardan.academy');
    onTestFinished(() => {
      cardan.markdownImageHosts.splice(0, Infinity, ...before);
    });

    const wrapper = await mountSuspended(MarkdownPreview, {
      props: {
        content: [
          '![Own](/media/own.png)',
          '![Listed](https://cdn.cardan.academy/listed.png)',
          '![Other](https://evil.example/other.png)',
        ].join('\n\n'),
      },
      attachTo: document.body,
    });

    expect(wrapper.findAll('img').map((img) => img.attributes('alt'))).toEqual([
      'Own',
      'Listed',
    ]);
    expect(
      wrapper.get('a[href="https://evil.example/other.png"]').text(),
    ).toContain('Other');
  });

  it('shows an image from any host with trusted', async () => {
    const wrapper = await mountSuspended(MarkdownPreview, {
      props: {
        content: '![Chart](https://example.com/chart.png)',
        trusted: true,
      },
    });

    expect(wrapper.get('img').attributes('src')).toBe(
      'https://example.com/chart.png',
    );
  });

  it('keeps markup in a highlighted code block as text', async () => {
    const wrapper = await mountSuspended(MarkdownPreview, {
      props: {
        content:
          '```html\n</code></pre><img src="x" onerror="alert(1)"><script>alert(1)</script>\n```',
      },
      attachTo: document.body,
    });

    const code = wrapper.get('pre code.hljs');
    // highlight.js has coloured it: the markup is in its spans, as text
    await vi.waitFor(() => expect(code.find('.hljs-tag').exists()).toBe(true));
    expect(wrapper.find('img, script, [onerror]').exists()).toBe(false);
    expect(code.text()).toContain('<img src="x" onerror="alert(1)">');
    expect(wrapper.findAll('pre')).toHaveLength(1);
  });

  it('keeps a hostile language name in data-lang only', async () => {
    const lang = '"><img/src=x/onerror=alert(1)>';
    const wrapper = await mountSuspended(MarkdownPreview, {
      props: { content: `\`\`\`${lang}\nplain\n\`\`\`` },
      attachTo: document.body,
    });

    expect(wrapper.find('img, [onerror]').exists()).toBe(false);
    expect(wrapper.get('pre code.hljs').attributes('data-lang')).toBe(lang);
    expect(wrapper.get('pre code').text()).toBe('plain');
  });
});

describe('MarkdownPreview: quotes, figures and keys', () => {
  const origin = 'https://site.test';
  const html = (content: string, inline = false) =>
    renderMarkdown(content, { origin, inline });

  it('gives a quote whose last paragraph starts with -- its source in a figcaption', async () => {
    const wrapper = await mountSuspended(MarkdownPreview, {
      props: {
        content: [
          '> Content is perceivable.',
          '>',
          '> - Text alternatives',
          '>',
          '> -- **W3C**, [WCAG 2.2](https://www.w3.org/TR/WCAG22/)',
        ].join('\n'),
      },
      attachTo: document.body,
    });

    const figure = wrapper.get('figure');
    expect(figure.get('blockquote').text()).toContain(
      'Content is perceivable.',
    );
    expect(figure.get('blockquote li').text()).toBe('Text alternatives');
    expect(figure.get('blockquote').text()).not.toContain('W3C');
    expect(figure.get('figcaption').text()).toMatch(/^W3C, WCAG 2\.2/);
    expect(figure.get('figcaption strong').text()).toBe('W3C');
    expect(figure.get('figcaption a').attributes('href')).toBe(
      'https://www.w3.org/TR/WCAG22/',
    );
    await expectNoViolations();
  });

  it('keeps a quote without a source line, or of only one, a plain quote', () => {
    for (const content of [
      '> Only a quote',
      '> -- Only a source',
      '> A line\n> -- in the same paragraph',
      '> A quote\n>\n> - -- in a list',
    ]) {
      const root = html(content);
      expect(root.querySelector('figure, figcaption')).toBeNull();
      expect(root.querySelector('blockquote')).not.toBeNull();
    }
  });

  it('gives a nested quote and the quote around it each their own source', () => {
    const root = html(
      [
        '> Outer',
        '>',
        '> > Inner',
        '> >',
        '> > -- Inner source',
        '>',
        '> -- Outer source',
      ].join('\n'),
    );

    const [outer, inner] = root.querySelectorAll('figure');
    expect(outer?.querySelector(':scope > figcaption')?.textContent).toBe(
      'Outer source',
    );
    expect(inner?.parentElement?.tagName).toBe('BLOCKQUOTE');
    expect(inner?.querySelector(':scope > figcaption')?.textContent).toBe(
      'Inner source',
    );
  });

  it('gives an image alone in its paragraph its title as a caption, never its alt text', async () => {
    const wrapper = await mountSuspended(MarkdownPreview, {
      props: {
        content: [
          '![A bar chart](/media/chart.png "Visitors per month")',
          '',
          '![No title](/media/plain.png)',
          '',
          'Text and ![an image](/media/inline.png "In a sentence") together',
        ].join('\n'),
      },
      attachTo: document.body,
    });

    const figures = wrapper.findAll('figure');
    expect(figures).toHaveLength(1);
    expect(figures[0]!.get('img').attributes()).toMatchObject({
      src: '/media/chart.png',
      alt: 'A bar chart',
    });
    expect(figures[0]!.get('img').attributes('title')).toBeUndefined();
    expect(figures[0]!.get('figcaption').text()).toBe('Visitors per month');
    expect(
      wrapper.get('img[alt="No title"]').element.parentElement?.tagName,
    ).toBe('P');
    expect(
      wrapper.get('img[alt="an image"]').element.parentElement?.tagName,
    ).toBe('P');
    await expectNoViolations();
  });

  it('gives a blocked image no figure: it stays a link', () => {
    const root = html('![Pixel](https://evil.example/track.png "Caption")');

    expect(root.querySelector('figure, figcaption, img')).toBeNull();
    expect(
      root.querySelector('a[href="https://evil.example/track.png"]')
        ?.textContent,
    ).toContain('Pixel');
  });

  it('renders [[Ctrl]]+[[A]] as keys, and [[1]](…) as a link', async () => {
    const wrapper = await mountSuspended(MarkdownPreview, {
      props: {
        content:
          'Press [[Ctrl]]+[[A]], see [[1]](https://example.com/note) and [[2]][ref].\n\n[ref]: https://example.com/ref',
      },
      attachTo: document.body,
    });

    expect(wrapper.findAll('kbd').map((kbd) => kbd.text())).toEqual([
      'Ctrl',
      'A',
    ]);
    expect(wrapper.get('p').text()).toContain('Press Ctrl+A,');
    expect(wrapper.get('a[href="https://example.com/note"]').text()).toContain(
      '[1]',
    );
    expect(wrapper.get('a[href="https://example.com/ref"]').text()).toContain(
      '[2]',
    );
    await expectNoViolations();
  });

  it('renders :::callout as a Callout that says its kind, with markdown inside', async () => {
    const wrapper = await mountSuspended(MarkdownPreview, {
      props: {
        content:
          'Before\n:::callout{color="orange" onclick="alert(1)"}\nSee [the docs][ref].\n\n- One\n\n<b>raw</b>\n:::\nAfter\n\n[ref]: /docs',
      },
      attachTo: document.body,
    });

    const callout = wrapper.getComponent({ name: 'Callout' });
    expect(callout.props('color')).toBe('orange');
    expect(callout.get('strong').text()).toBe('Warning');
    expect(callout.get('a').attributes('href')).toBe('/docs');
    expect(callout.findAll('li')).toHaveLength(1);
    expect(callout.text()).toContain('<b>raw</b>');
    expect(callout.attributes('onclick')).toBeUndefined();
    expect(callout.text()).not.toMatch(/Before|After|:::/);
    expect(wrapper.text()).toMatch(/^Before[\s\S]*After$/);
    await expectNoViolations();
  });

  it.each([
    ['a list', '- One\n- Two', 'ul'],
    ['a loose list', '1. One\n\n2. Two', 'ol'],
    ['a nested list', '- One\n  - Two', 'ul'],
    ['a quote', '> A quote', 'blockquote'],
    ['a table', '| A |\n| --- |\n| One |', 'table'],
  ])('starts a callout right under %s', async (_, above, tag) => {
    const wrapper = await mountSuspended(MarkdownPreview, {
      props: { content: `${above}\n:::callout\nText\n:::\nAfter` },
    });

    expect(wrapper.getComponent({ name: 'Callout' }).text()).toBe('Text');
    expect(wrapper.get(tag).text()).not.toMatch(/Text|After|:::/);
  });

  it('keeps a callout where videos stay links', async () => {
    const wrapper = await mountSuspended(MarkdownPreview, {
      props: { content: ':::callout\nText\n:::', videosAsLinks: true },
    });

    expect(wrapper.getComponent({ name: 'Callout' }).text()).toBe('Text');
  });

  it.each([
    ['without its closing line', ':::callout\nText'],
    ['in a list', '- :::callout\n  Text\n  :::'],
    ['under text in a list', '- One\n  :::callout\n  Text\n  :::'],
    ['in a quote', '> One\n> :::callout\n> Text\n> :::'],
    ['with another name', ':::note\nText\n:::'],
    ['in code', '```\n:::callout\nText\n:::\n```'],
  ])('leaves a callout %s as text', async (_, content) => {
    const wrapper = await mountSuspended(MarkdownPreview, {
      props: { content },
    });

    expect(wrapper.findComponent({ name: 'Callout' }).exists()).toBe(false);
    expect(wrapper.text()).toContain('Text');
    expect(wrapper.text()).toContain(':::');
  });

  it.each([
    ['{icon="material-symbols:info-outline-rounded"}', 'accent', /^Text$/],
    [
      "{icon='material-symbols:info-outline-rounded' color=default}",
      'default',
      /^Notice\s*Text$/,
    ],
  ])('gives a callout the icon in %s', async (attributes, color, text) => {
    const wrapper = await mountSuspended(MarkdownPreview, {
      props: { content: `:::callout${attributes}\nText\n:::` },
    });

    const callout = wrapper.getComponent({ name: 'Callout' });
    expect(callout.props('color')).toBe(color);
    expect(callout.props('icon')).toBe('material-symbols:info-outline-rounded');
    expect(callout.find('.iconify, svg').exists()).toBe(true);
    expect(callout.text()).toMatch(text);
  });

  it.each(['lightbulb', 'https://evil.test/x.svg', 'mdi:home'])(
    'keeps the icon of the color when the one given is %s',
    async (icon) => {
      const wrapper = await mountSuspended(MarkdownPreview, {
        props: {
          content: `:::callout{color="orange" icon="${icon}"}\nText\n:::`,
        },
      });

      const callout = wrapper.getComponent({ name: 'Callout' });
      expect(callout.props('icon')).toBeUndefined();
      expect(callout.find('.iconify, svg').exists()).toBe(true);
    },
  );

  it('gives a callout in a trusted text its color and icon too', async () => {
    const wrapper = await mountSuspended(MarkdownPreview, {
      props: {
        content:
          ':::callout{color="red" icon="material-symbols:info-outline-rounded"}\n<b>Raw</b>\n:::',
        trusted: true,
      },
    });

    const callout = wrapper.getComponent({ name: 'Callout' });
    expect(callout.props('color')).toBe('red');
    expect(callout.props('icon')).toBe('material-symbols:info-outline-rounded');
    expect(callout.get('b').text()).toBe('Raw');
  });

  it('gives a callout of an unknown color the default one', async () => {
    const wrapper = await mountSuspended(MarkdownPreview, {
      props: { content: ':::callout{color="pink"}\nText\n:::' },
    });

    expect(wrapper.getComponent({ name: 'Callout' }).props('color')).toBe(
      'accent',
    );
  });

  it('keeps HTML in a caption and a key as text, trusted too', async () => {
    const content = [
      '![Chart](/media/chart.png "<img src=x onerror=alert(1)>")',
      '',
      'Press [[<b onclick="alert(1)">Ctrl</b>]].',
    ].join('\n');

    for (const trusted of [false, true]) {
      const wrapper = await mountSuspended(MarkdownPreview, {
        props: { content, trusted },
      });
      const root = wrapper.element;

      expect(root.querySelectorAll('img')).toHaveLength(1);
      expect(root.querySelector('b, [onerror], [onclick]')).toBeNull();
      expect(root.querySelector('figure figcaption')?.textContent).toBe(
        '<img src=x onerror=alert(1)>',
      );
      expect(root.querySelector('kbd')?.textContent).toBe(
        '<b onclick="alert(1)">Ctrl</b>',
      );
    }
  });

  it('keeps HTML in a source line as text, as in the rest of the quote', () => {
    const root = html('> A quote\n>\n> -- <script>alert(1)</script>');

    expect(root.querySelector('script')).toBeNull();
    expect(root.querySelector('blockquote + figcaption')?.textContent).toBe(
      '<script>alert(1)</script>',
    );
  });

  it('makes no figure or quote in an inline text, only keys', () => {
    const root = html(
      '[[Esc]] closes ![the dialog](/media/dialog.png "A caption")',
      true,
    );

    expect(root.querySelector('figure, figcaption, p')).toBeNull();
    expect(root.querySelector('kbd')?.textContent).toBe('Esc');
    expect(root.querySelector('img')?.getAttribute('alt')).toBe('the dialog');
  });

  it('keeps a figure and a quote with a source next to a video', async () => {
    onTestFinished(
      registerEndpoint('/_cardan/video/youtube/dQw4w9WgXcQ', () => ({
        title: 'Never Gonna Give You Up',
        width: 480,
        height: 270,
      })),
    );

    const wrapper = await mountSuspended(MarkdownPreview, {
      props: {
        content: [
          '![Chart](/media/chart.png "Visitors")',
          '',
          'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
          '',
          '> A quote',
          '>',
          '> -- A source',
        ].join('\n'),
      },
      attachTo: document.body,
    });

    const [figure, quote] = wrapper.findAll('figure:not(.video-player)');
    expect(figure!.get('figcaption').text()).toBe('Visitors');
    expect(quote!.get('blockquote').text()).toBe('A quote');
    expect(quote!.get('figcaption').text()).toBe('A source');
  });
});

describe('MarkdownPreview: marked text', () => {
  const inline = (text: string) =>
    renderMarkdown(text, { inline: true }).innerHTML;

  it.each([
    ['==text==', '<mark>text</mark>'],
    [
      '==*a* **b** `c` [d](/e)==',
      '<mark><i>a</i> <strong>b</strong> <code>c</code> <a href="/e">d</a></mark>',
    ],
    [
      '**==bold==** [==link==](/e)',
      '<strong><mark>bold</mark></strong> <a href="/e"><mark>link</mark></a>',
    ],
    ['un==mark==ed', 'un<mark>mark</mark>ed'],
    ['==a ==b== c==', '<mark>a <mark>b</mark> c</mark>'],
    ['====a====', '<mark><mark>a</mark></mark>'],
    ['===a===', '=<mark>a</mark>='],
    ['=====a=====', '=<mark><mark>a</mark></mark>='],
    ['==a== b==', '<mark>a</mark> b=='],
    ['==a **b== c**', '<mark>a **b</mark> c**'],
    ['==a\nb==', '<mark>a\nb</mark>'],
  ])('renders %j as a mark', (text, html) => {
    expect(inline(text)).toBe(html);
  });

  it.each([
    '==unclosed',
    'unopened==',
    '==',
    '====',
    'a == b == c',
    '== spaced ==',
    '=one=',
  ])('leaves %j as text', (text) => {
    expect(inline(text)).toBe(text);
  });

  it('leaves an escaped == and one in code as text', () => {
    expect(inline('\\==a== `==b==`')).toBe('==a== <code>==b==</code>');
  });
});
