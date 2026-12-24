import type { MarkdownIt, StateCore, StateInline, Token } from 'markdown-it';
import { isExternalUrl } from '../../utils/url';
import { parseVideoUrl } from '../../utils/video';

/** What the extensions note on a token for MarkdownPreview */
export type MarkdownMeta = {
  /** The URL a paragraph's VideoPlayer plays */
  video?: string;
  /** The color and icon of a Callout, on its open token */
  callout?: CalloutAttributes;
  /** The language of a code block's text */
  language?: string;
};

export const markdownMeta = (token: Token): MarkdownMeta => token.meta ?? {};

const COLOR_COMPONENT = String.raw`[\d.+-]+(%|deg|turn|rad|grad)?`;
const COLOR_VALUE = new RegExp(
  String.raw`^(#[0-9a-f]{3}|#[0-9a-f]{6}|(rgb|hsl)a?\(\s*${COLOR_COMPONENT}(\s*[\s,/]\s*${COLOR_COMPONENT})*\s*\))$`,
  'i',
);

/** Every inline token of the text, outside an image's alt text */
function inlineTokens(state: StateCore) {
  return state.tokens.flatMap((token) =>
    token.type === 'inline' ? (token.children ?? []) : [],
  );
}

/** The color of inline code that is only a color, for its swatch */
export function swatchExtension(md: MarkdownIt) {
  md.core.ruler.push('swatch', (state) => {
    for (const token of inlineTokens(state)) {
      if (token.type === 'code_inline' && COLOR_VALUE.test(token.content)) {
        token.attrPush(['data-color', token.content]);
        token.attrPush(['style', `--markdown-swatch-color:${token.content}`]);
      }
    }
  });
}

export type TargetBlankOptions = {
  /** Hidden text of the link; a function follows a locale switch */
  label?: string | (() => string);
};

/** The site's origin: `env.origin`, else the browser's; none on a server without one */
function siteOrigin(env: unknown) {
  const origin = (env as { origin?: unknown } | undefined)?.origin;

  if (typeof origin === 'string') return origin;

  return typeof window === 'undefined' ? undefined : window.location.origin;
}

/**
 * A link to another site opens in a new window, without access to this one,
 * with hidden text that says so from `env.newWindowLabel`, else the `label`
 * option.
 */
export function targetBlankExtension(
  md: MarkdownIt,
  { label = 'open in new window' }: TargetBlankOptions = {},
) {
  const text = (env: unknown) => {
    const fromEnv = (env as { newWindowLabel?: unknown } | undefined)
      ?.newWindowLabel;

    if (typeof fromEnv === 'string') return fromEnv;

    return typeof label === 'function' ? label() : label;
  };

  md.core.ruler.push('target_blank', (state) => {
    const site = siteOrigin(state.env);

    for (const block of state.tokens) {
      if (block.type !== 'inline' || !block.children) continue;

      let opensWindow = false;

      block.children = block.children.flatMap((token) => {
        if (token.type === 'link_open') {
          const href = token.attrGet('href');

          if (typeof href === 'string' && isExternalUrl(href, site)) {
            token.attrSet('target', '_blank');
            token.attrSet('rel', 'noopener');
          }
          opensWindow = token.attrGet('target') === '_blank';
        }

        if (token.type !== 'link_close' || !opensWindow) return [token];

        const open = new state.Token('new_window_open', 'span', 1);
        open.attrSet('class', 'visuallyhidden');
        const hidden = new state.Token('text', '', 0);
        hidden.content = ` (${text(state.env)})`;

        return [
          open,
          hidden,
          new state.Token('new_window_close', 'span', -1),
          token,
        ];
      });
    }
  });
}

/** Moves every heading down by `env.headingOffset` levels, to `<h6>` at most */
export function headingOffsetExtension(md: MarkdownIt) {
  md.core.ruler.push('heading_offset', (state) => {
    const offset = Number(state.env?.headingOffset ?? 0);
    if (!(offset > 0)) return;

    for (const token of state.tokens) {
      if (token.type === 'heading_open' || token.type === 'heading_close') {
        token.tag = `h${Math.min(6, Number(token.tag.slice(1)) + offset)}`;
      }
    }
  });
}

export function italicExtension(md: MarkdownIt) {
  md.core.ruler.push('italic', (state) => {
    for (const token of inlineTokens(state)) {
      if (token.type === 'em_open' || token.type === 'em_close') {
        token.tag = 'i';
      }
    }
  });
}

/** A table in a focusable scroll region named by `env.tableLabel` */
export function tableScrollExtension(md: MarkdownIt) {
  md.core.ruler.push('table_scroll', (state) => {
    const region = (type: string, nesting: 1 | -1) => {
      const token = new state.Token(type, 'div', nesting);
      token.block = true;
      return token;
    };

    state.tokens = state.tokens.flatMap((token) => {
      if (token.type === 'th_open') token.attrSet('scope', 'col');
      if (token.type === 'table_close') {
        return [token, region('table_scroll_close', -1)];
      }
      if (token.type !== 'table_open') return [token];

      const open = region('table_scroll_open', 1);
      open.attrSet('class', 'markdown-table');
      open.attrSet('role', 'region');
      open.attrSet('tabindex', '0');
      open.attrSet('aria-label', String(state.env?.tableLabel ?? 'Table'));

      return [open, token];
    });
  });
}

/**
 * A fenced code block as a `<pre>` with a `<code>`, whose text is a
 * `code_text` token with the fence's language in `meta.language`, for
 * highlight.js
 */
export function codeBlockExtension(md: MarkdownIt) {
  md.core.ruler.push('code_block', (state) => {
    state.tokens = state.tokens.flatMap((token): Token[] => {
      if (token.type !== 'fence') return [token];

      const [language] = md.utils.unescapeAll(token.info).trim().split(/\s+/);

      const open = new state.Token('pre_open', 'pre', 1);
      open.attrs = token.attrs;

      const code = new state.Token('code_open', 'code', 1);
      code.attrSet('class', 'hljs');
      if (language) code.attrSet('data-lang', language);

      const text = new state.Token('code_text', '', 0);
      text.content = token.content;
      text.meta = { language };

      const close = new state.Token('pre_close', 'pre', -1);
      close.block = true;

      return [
        open,
        code,
        text,
        new state.Token('code_close', 'code', -1),
        close,
      ];
    });
  });
}

/**
 * Puts the URL of a top-level paragraph of only a bare YouTube or Vimeo link
 * in `meta.video`, for MarkdownPreview's VideoPlayer; not with
 * `env.videosAsLinks`
 */
export function videoExtension(md: MarkdownIt) {
  md.core.ruler.push('video', (state) => {
    if (state.env?.videosAsLinks) return;

    state.tokens.forEach((token, index) => {
      const inline = state.tokens[index + 1];
      const [open, text, close, ...rest] = inline?.children ?? [];
      const url = open?.attrGet('href');

      if (
        token.type === 'paragraph_open' &&
        token.level === 0 &&
        inline?.type === 'inline' &&
        open?.type === 'link_open' &&
        open.info === 'auto' &&
        text?.type === 'text' &&
        close?.type === 'link_close' &&
        rest.length === 0 &&
        typeof url === 'string' &&
        parseVideoUrl(url)
      ) {
        token.meta = { ...token.meta, video: url };
      }
    });
  });
}

export type ImageHostsOptions = {
  /** Hosts besides the site's own, the `env.imageHosts` default; a function follows a config change */
  hosts?: readonly string[] | (() => readonly string[]);
};

/** The origin of a listed host: a bare host is `https`, a URL gives its own */
function hostOrigin(host: string) {
  try {
    return new URL(host.includes('://') ? host : `https://${host}`).origin;
  } catch {
    return undefined;
  }
}

/** Whether an image may load: from `site`, a listed host or a `data:` address */
export function imageLoads(
  src: string,
  site: string | undefined,
  hosts: readonly string[],
) {
  // A data: image makes no request
  if (/^data:image\//i.test(src)) return true;

  const allowed = new Set([site, ...hosts.map(hostOrigin)].filter(Boolean));
  // Without a site, a relative address resolves here: never allowed
  const base = site ?? 'https://no-site.invalid';

  try {
    return allowed.has(new URL(src, base).origin);
  } catch {
    return false;
  }
}

/**
 * Lets an image load only from the site's origin (`env.origin`, else the
 * browser's), a host in `env.imageHosts`, else the `hosts` option, or a
 * `data:` address: none of them tells a third party who reads the text. Any other
 * image becomes a link to it with its alt text (its address when it has
 * none), as plain text, which loads only when the reader asks; inside a link,
 * its alt text.
 */
export function imageHostsExtension(
  md: MarkdownIt,
  { hosts = [] }: ImageHostsOptions = {},
) {
  md.core.ruler.push('image_hosts', (state) => {
    const site = siteOrigin(state.env);
    const fromEnv = (state.env as { imageHosts?: unknown } | undefined)
      ?.imageHosts;
    const listed = Array.isArray(fromEnv)
      ? fromEnv
      : typeof hosts === 'function'
        ? hosts()
        : hosts;
    const loads = (src: string) => imageLoads(src, site, listed.map(String));

    for (const block of state.tokens) {
      if (block.type !== 'inline' || !block.children) continue;

      let inLink = 0;

      block.children = block.children.flatMap((token) => {
        if (token.type === 'link_open') inLink += 1;
        if (token.type === 'link_close') inLink -= 1;

        const attr = token.attrGet('src');
        const src = attr === null ? null : String(attr);

        if (token.type !== 'image' || src === null || loads(src)) {
          return [token];
        }

        // Plain text: alt text is inline markdown, and may hold an image or a link
        const text = new state.Token('text', '', 0);
        text.content =
          md.renderer.renderInlineAsText(
            token.children ?? [],
            md.options,
            state.env,
          ) || src;
        const alt = [text];

        if (inLink) return alt;

        const open = new state.Token('link_open', 'a', 1);
        open.attrSet('href', src);
        const title = token.attrGet('title');
        if (title) open.attrSet('title', title);

        return [open, ...alt, new state.Token('link_close', 'a', -1)];
      });
    }
  });
}

/**
 * An image alone in its paragraph, with a title, becomes a `<figure>` with the
 * title as its `<figcaption>`; the alt text stays the image's own. Register
 * after `imageHostsExtension`, so a blocked image gets no figure.
 */
export function figureExtension(md: MarkdownIt) {
  md.core.ruler.push('figure', (state) => {
    state.tokens.forEach((token, index) => {
      const inline = state.tokens[index + 1];
      const close = state.tokens[index + 2];
      const [image, ...rest] = inline?.children ?? [];
      const caption = image?.attrGet('title');

      if (
        token.type !== 'paragraph_open' ||
        inline?.type !== 'inline' ||
        close?.type !== 'paragraph_close' ||
        image?.type !== 'image' ||
        rest.length ||
        !caption
      ) {
        return;
      }

      image.attrs = image.attrs?.filter(([name]) => name !== 'title') ?? null;

      const text = new state.Token('text', '', 0);
      text.content = String(caption);

      const captionOpen = new state.Token('figcaption_open', 'figcaption', 1);
      captionOpen.attrSet('class', 'markdown-caption');

      inline.children = [
        image,
        captionOpen,
        text,
        new state.Token('figcaption_close', 'figcaption', -1),
      ];
      token.tag = 'figure';
      token.hidden = false;
      close.tag = 'figure';
      close.hidden = false;
    });
  });
}

const KEY = /^\[\[([^[\]\n]+)\]\](?![([])/;

/**
 * `[[Ctrl]]` renders as `<kbd>Ctrl</kbd>`, as text only. Followed by `(` or
 * `[` it stays a link, such as `[[1]](https://…)`.
 */
export function keyExtension(md: MarkdownIt) {
  md.inline.ruler.before('link', 'key', (state, silent) => {
    const match = KEY.exec(state.src.slice(state.pos));
    const key = match?.[1]?.trim();

    if (!match || !key) return false;

    if (!silent) {
      state.push('kbd_open', 'kbd', 1);
      state.push('text', '', 0).content = key;
      state.push('kbd_close', 'kbd', -1);
    }

    state.pos += match[0].length;

    return true;
  });
}

const EQUALS = 0x3d;
const LONE_EQUALS = '=';
const NO_RULE_OF_THREE = 0;

function moveBehindClosingMarks(tokens: StateInline['tokens'], from: number) {
  let to = from + 1;
  while (tokens[to]?.type === 'mark_close') to++;
  to--;
  const token = tokens[to]!;
  tokens[to] = tokens[from]!;
  tokens[from] = token;
}

function turnPairsIntoMarks(
  state: StateInline,
  delimiters: StateInline['delimiters'],
) {
  const loneEquals: number[] = [];

  for (const start of delimiters) {
    if (start.marker !== EQUALS || start.end === -1) continue;

    const end = delimiters[start.end]!;

    for (const [{ token }, type, nesting] of [
      [start, 'mark_open', 1],
      [end, 'mark_close', -1],
    ] as const) {
      Object.assign(state.tokens[token]!, {
        type,
        nesting,
        tag: 'mark',
        markup: '==',
        content: '',
      });
    }

    const before = state.tokens[end.token - 1]!;
    if (before.type === 'text' && before.content === LONE_EQUALS) {
      loneEquals.push(end.token - 1);
    }
  }

  while (loneEquals.length) {
    moveBehindClosingMarks(state.tokens, loneEquals.pop()!);
  }
}

/**
 * `==text==` renders as `<mark>`, delimited and nested as `~~` is by
 * markdown-it's strikethrough
 */
export function markExtension(md: MarkdownIt) {
  md.inline.ruler.before('emphasis', 'mark', (state, silent) => {
    if (silent || state.src.charCodeAt(state.pos) !== EQUALS) return false;

    const run = state.scanDelims(state.pos, true);
    let { length } = run;
    if (length < 2) return false;

    const isOddRun = length % 2 === 1;
    if (isOddRun) {
      state.push('text', '', 0).content = LONE_EQUALS;
      length--;
    }

    for (let i = 0; i < length; i += 2) {
      state.push('text', '', 0).content = '==';

      if (run.can_open || run.can_close) {
        state.delimiters.push({
          marker: EQUALS,
          length: NO_RULE_OF_THREE,
          token: state.tokens.length - 1,
          end: -1,
          open: run.can_open,
          close: run.can_close,
        });
      }
    }

    state.pos += run.length;

    return true;
  });

  md.inline.ruler2.before('emphasis', 'mark', (state) => {
    turnPairsIntoMarks(state, state.delimiters);

    for (const meta of state.tokens_meta) {
      if (meta?.delimiters) turnPairsIntoMarks(state, meta.delimiters);
    }

    return true;
  });
}

const SOURCE = '-- ';
const PARAGRAPH_TOKENS = 3;

/**
 * A quote whose last paragraph starts with `-- ` becomes a
 * `<figure class="markdown-quote">` with that paragraph, without the dashes,
 * as its `<figcaption>`. A quote of only a source line stays a plain quote.
 */
export function quoteSourceExtension(md: MarkdownIt) {
  md.core.ruler.push('quote_source', (state) => {
    const tokens = state.tokens;
    const opens: number[] = [];
    const sourced = new Set<number>();

    tokens.forEach((token, index) => {
      if (token.type === 'blockquote_open') opens.push(index);
      if (token.type !== 'blockquote_close') return;

      const open = opens.pop()!;
      const level = tokens[open]!.level + 1;
      const start = index - PARAGRAPH_TOKENS;
      const [first, inline, last] = tokens.slice(start, index);

      if (
        start > open + 1 &&
        first?.type === 'paragraph_open' &&
        first.level === level &&
        inline?.type === 'inline' &&
        inline.content.startsWith(SOURCE) &&
        last?.type === 'paragraph_close'
      ) {
        sourced.add(open);
      }
    });

    if (!sourced.size) return;

    const result: typeof tokens = [];

    const block = (type: string, tag: string, nesting: 1 | -1) => {
      const token = new state.Token(type, tag, nesting);
      token.block = true;
      return token;
    };

    tokens.forEach((token, index) => {
      if (sourced.has(index)) {
        const figure = block('figure_open', 'figure', 1);
        figure.attrSet('class', 'markdown-quote');
        result.push(figure, token);
        opens.push(index);
        return;
      }

      if (token.type === 'blockquote_open') opens.push(index);

      if (token.type === 'blockquote_close') {
        const open = opens.pop()!;

        if (!sourced.has(open)) {
          result.push(token);
          return;
        }

        const [, inline] = result.splice(-PARAGRAPH_TOKENS, PARAGRAPH_TOKENS);
        const text = inline!.children?.[0];

        if (text?.content.startsWith(SOURCE)) {
          text.content = text.content.slice(SOURCE.length);
        }

        const caption = block('figcaption_open', 'figcaption', 1);
        caption.attrSet('class', 'markdown-caption');

        result.push(
          token,
          caption,
          inline!,
          block('figcaption_close', 'figcaption', -1),
          block('figure_close', 'figure', -1),
        );
        return;
      }

      result.push(token);
    });

    state.tokens = result;
  });
}

export const CALLOUT_COLORS = [
  'default',
  'accent',
  'blue',
  'green',
  'orange',
  'red',
] as const;

export type CalloutColor = (typeof CALLOUT_COLORS)[number];

export const DEFAULT_CALLOUT_COLOR: CalloutColor = 'default';

const CALLOUT_OPEN = /^(:{3,})callout(?:\{([^{}]*)\})?\s*$/;
const CALLOUT_CLOSE = /^(:+)\s*$/;
const CALLOUT_ATTRIBUTE =
  /(?:^|\s)(color|icon)=(?:"([^"]*)"|'([^']*)'|([^\s"']+))/g;
const CALLOUT_ICON = /^material-symbols:[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type CalloutAttributes = { color: CalloutColor; icon?: string };

/** A known color, else the default one, and an icon only from Material Symbols, which every project installs */
export function calloutAttributes(
  color?: string,
  icon?: string,
): CalloutAttributes {
  return {
    color:
      CALLOUT_COLORS.find((known) => known === color) ?? DEFAULT_CALLOUT_COLOR,
    icon: icon && CALLOUT_ICON.test(icon) ? icon : undefined,
  };
}

function parseCalloutAttributes(source = '') {
  const values = new Map<string, string>();

  for (const [, name, ...found] of source.matchAll(CALLOUT_ATTRIBUTE)) {
    const value = found.find((candidate) => candidate !== undefined);
    if (name && value !== undefined && !values.has(name)) {
      values.set(name, value);
    }
  }

  return calloutAttributes(values.get('color'), values.get('icon'));
}

/**
 * The blocks between `:::callout{color="orange"}` and `:::` become a Callout,
 * whose color and icon are in the open token's `meta.callout`. It takes no
 * other attribute, stands at the top level of the text only, and stays text
 * without its closing line. More colons hold a line of three.
 */
export function calloutExtension(md: MarkdownIt) {
  md.block.ruler.before(
    'fence',
    'callout',
    (state, startLine, endLine, silent) => {
      const line = (index: number) =>
        state.src.slice(
          state.bMarks[index]! + state.tShift[index]!,
          state.eMarks[index]!,
        );
      const isCode = (index: number) =>
        state.sCount[index]! - state.blkIndent >= 4;

      // Asked whether it ends the list or table above it
      const endsBlock =
        silent &&
        (state.sCount[startLine]! < state.blkIndent ||
          (state.blkIndent === 0 &&
            ['list', 'table'].includes(state.parentType)));

      if ((state.level !== 0 && !endsBlock) || isCode(startLine)) return false;

      const [open, colons, attributes] =
        CALLOUT_OPEN.exec(line(startLine)) ?? [];
      if (open === undefined || !colons) return false;

      const isClosing = (index: number) => {
        const [, closing = ''] = CALLOUT_CLOSE.exec(line(index)) ?? [];
        return closing.length >= colons.length;
      };
      let closeLine = startLine + 1;
      while (
        closeLine < endLine &&
        (isCode(closeLine) || !isClosing(closeLine))
      ) {
        closeLine += 1;
      }
      if (closeLine >= endLine) return false;
      if (silent) return true;

      const token = state.push('callout_open', 'div', 1);
      token.block = true;
      token.map = [startLine, closeLine + 1];
      token.meta = { callout: parseCalloutAttributes(attributes) };
      token.attrSet('class', 'markdown-callout');

      const { lineMax, parentType } = state;
      state.lineMax = closeLine;
      state.md.block.tokenize(state, startLine + 1, closeLine);
      state.lineMax = lineMax;
      state.parentType = parentType;

      state.push('callout_close', 'div', -1).block = true;
      state.line = closeLine + 1;

      return true;
    },
    { alt: ['paragraph', 'reference', 'blockquote', 'list'] },
  );
}
