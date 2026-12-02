---
paths:
  - "app/components/Markdown/**"
  - "app/components/VideoPlayer.vue"
  - "app/utils/{markdown,video}.ts"
  - "server/routes/_cardan/**"
  - ".playground/pages/{markdown,video}.vue"
  - "test/components/{MarkdownEditor,MarkdownPreview,VideoPlayer}.test.ts"
  - "test/utils/{markdown,video}.test.ts"
  - "test/browser/video.spec.ts"
---

# Markdown and video

- **MarkdownPreview** (`app/components/Markdown/`, markdown-it; highlight.js with the grammars in `highlight.ts` loads after mount, only when a text has a code block) is safe by default: raw HTML shows as text, `{…}` sets only `lang`, `dir` and `class`, and an image loads only from the page's origin or a first-party host in the app config's `cardan.markdownImageHosts`, else it is a link; `trusted` allows all three, for text the team wrote. `inline` renders a title or label in a `<span>`, `heading-offset` moves headings down. A bare YouTube or Vimeo link in a paragraph of its own renders as VideoPlayer, also without `trusted`; a link with its own text, or one in an `inline` text or with `videos-as-links` (a table cell), stays a link. A link opens in a new window only when it goes to another origin. **MarkdownEditor** wraps md-editor-v3.
- **VideoPlayer** plays YouTube and Vimeo videos: a thumbnail and a play button first, the player after a click. `parseVideoUrl()` in `app/utils/video.ts` decides which URLs it plays, for MarkdownPreview too; any other web address is a plain link, without a request. Title and size come from the layer's route `/_cardan/video/<provider>/<id>` (`server/routes/_cardan/`, cached a day, 3 s to answer), never from the browser to the provider; the `title` prop skips it. It needs `@nuxt/image` in the project, which the layer does not register; the layer lists the thumbnail hosts in `image.domains` itself (README, "What the layer configures").
