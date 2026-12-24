import markdownit from 'markdown-it';
import type { Token } from 'markdown-it';
import type { HLJSApi } from 'highlight.js';
import { attrs } from '@mdit/plugin-attrs';
import {
  calloutExtension,
  codeBlockExtension,
  figureExtension,
  headingOffsetExtension,
  imageHostsExtension,
  swatchExtension,
  italicExtension,
  keyExtension,
  markdownMeta,
  markExtension,
  quoteSourceExtension,
  tableScrollExtension,
  targetBlankExtension,
  videoExtension,
} from './extensions';
import type { CalloutAttributes } from './extensions';

/**
 * What `{…}` may set in an untrusted text. `markdownNodes()` passes these to
 * Vue's `h()`, so never a name with a meaning there: `on…`, `innerHTML`,
 * `key`, `ref`.
 */
export const SAFE_ATTRIBUTES = ['lang', 'dir', 'class'];

function createRenderer(trusted: boolean) {
  const md = markdownit({ html: trusted, linkify: true });

  md.use(videoExtension);
  md.use(attrs, trusted ? {} : { allowed: SAFE_ATTRIBUTES });
  if (!trusted) md.use(imageHostsExtension);
  md.use(figureExtension);
  md.use(keyExtension);
  md.use(calloutExtension);
  md.use(quoteSourceExtension);
  md.use(markExtension);
  // Last: they dress up what the extensions above leave
  md.use(swatchExtension);
  md.use(targetBlankExtension);
  md.use(italicExtension);
  md.use(headingOffsetExtension);
  md.use(tableScrollExtension);
  md.use(codeBlockExtension);

  md.renderer.rules.code_text = (tokens, index, _options, env) => {
    const token = tokens[index]!;
    const { language = '' } = markdownMeta(token);
    const hljs = (env as { hljs?: HLJSApi }).hljs;

    return hljs?.getLanguage(language)
      ? hljs.highlight(token.content, { language, ignoreIllegals: true }).value
      : md.utils.escapeHtml(token.content);
  };

  return md;
}

const renderers = {
  safe: createRenderer(false),
  trusted: createRenderer(true),
};

export type MarkdownOptions = {
  /**
   * Allow raw HTML, every `{…}` attribute and images from any host: only for
   * text the team wrote.
   */
  trusted?: boolean;
  /** Inline content only (emphasis, code, links), without `<p>` or blocks. */
  inline?: boolean;
  /** A bare YouTube or Vimeo link stays a link. */
  videosAsLinks?: boolean;
  /** Levels to move the text's own headings down: 1 turns `##` into `<h3>`. */
  headingOffset?: number;
  /** Accessible name of the scroll region around a table. */
  tableLabel?: string;
  /** Hidden text of a link, which opens in a new window. */
  newWindowLabel?: string;
  /**
   * The site's origin, which a link must leave to open in a new window. The
   * browser's own by default; the server has none, so pass it there.
   */
  origin?: string;
  /**
   * First-party hosts an image may load from besides `origin`, as a host
   * (`https`) or an origin; any other image becomes a link. Not with `trusted`.
   */
  imageHosts?: readonly string[];
};

/**
 * The text as markdown-it's tokens, for `markdownNodes()`; those of a
 * `trusted` text, which may hold raw HTML, for `trustedSegments()`
 */
export function parseMarkdown(
  content: string,
  {
    trusted = false,
    inline = false,
    videosAsLinks = false,
    headingOffset = 0,
    tableLabel = 'Table',
    newWindowLabel = 'open in new window',
    origin,
    imageHosts = [],
  }: MarkdownOptions = {},
): Token[] {
  const md = trusted ? renderers.trusted : renderers.safe;
  const env = {
    videosAsLinks,
    headingOffset,
    tableLabel,
    newWindowLabel,
    origin,
    imageHosts,
  };

  return inline ? md.parseInline(content, env) : md.parse(content, env);
}

/** Whether the text has code in a language, which highlight.js may know */
export function hasCode(tokens: Token[]) {
  return tokens.some((token) => markdownMeta(token).language);
}

/** The tokens that `meta.video` stands for: the paragraph and its link */
export const VIDEO_TOKENS = 3;

/**
 * A piece of a trusted text as HTML, a video to render with VideoPlayer, or a
 * Callout with its text as HTML.
 */
export type MarkdownSegment =
  | { type: 'html'; html: string }
  | { type: 'video'; url: string }
  | ({ type: 'callout'; html: string } & CalloutAttributes);

/**
 * A trusted text as HTML between its videos and callouts, and each of those
 * on its own, with its code coloured once there is an `hljs`
 */
export function trustedSegments(
  tokens: Token[],
  hljs?: HLJSApi,
): MarkdownSegment[] {
  const { renderer, options } = renderers.trusted;
  const segments: MarkdownSegment[] = [];
  let run: Token[] = [];

  const takeRun = () => {
    const html = renderer.render(run, options, { hljs });
    run = [];
    return html;
  };

  const flush = () => {
    if (run.length) segments.push({ type: 'html', html: takeRun() });
  };

  let attributes: CalloutAttributes = { color: 'accent' };

  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]!;
    const { callout, video } = markdownMeta(token);

    if (callout) {
      flush();
      attributes = callout;
    } else if (token.type === 'callout_close') {
      segments.push({ type: 'callout', ...attributes, html: takeRun() });
    } else if (video) {
      flush();
      segments.push({ type: 'video', url: video });
      index += VIDEO_TOKENS - 1;
    } else {
      run.push(token);
    }
  }

  flush();

  return segments.length ? segments : [{ type: 'html', html: '' }];
}
