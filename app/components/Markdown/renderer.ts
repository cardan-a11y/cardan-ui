import markdownit from 'markdown-it';
import type { Token } from 'markdown-it';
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

/**
 * What `{…}` may set. `markdownNodes()` passes these to
 * Vue's `h()`, so never a name with a meaning there: `on…`, `innerHTML`,
 * `key`, `ref`.
 */
export const SAFE_ATTRIBUTES = ['lang', 'dir', 'class'];

function createParser() {
  const md = markdownit({ html: false, linkify: true });

  md.use(videoExtension);
  md.use(attrs, { allowed: SAFE_ATTRIBUTES });
  md.use(imageHostsExtension);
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

  return md;
}

const md = createParser();

export type MarkdownOptions = {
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
   * (`https`) or an origin; any other image becomes a link.
   */
  imageHosts?: readonly string[];
};

/** The text as markdown-it's tokens, for `markdownNodes()` */
export function parseMarkdown(
  content: string,
  {
    inline = false,
    videosAsLinks = false,
    headingOffset = 0,
    tableLabel = 'Table',
    newWindowLabel = 'open in new window',
    origin,
    imageHosts = [],
  }: MarkdownOptions = {},
): Token[] {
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
