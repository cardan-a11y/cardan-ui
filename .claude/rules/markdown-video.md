---
paths:
  - "app/components/Markdown/**"
  - "app/components/Prose.vue"
  - "app/assets/css/prose.css"
  - "app/components/VideoPlayer.vue"
  - "app/utils/{markdown,video}.ts"
  - "server/routes/_cardan/**"
  - ".playground/pages/{markdown,prose,video}.vue"
  - "test/components/{MarkdownEditor,MarkdownPreview,Prose,VideoPlayer}.test.ts"
  - "test/utils/{markdown,video}.test.ts"
  - "test/browser/{prose,video}.spec.ts"
---

# Markdown, Prose and video

- **Prose** gives running text one rhythm, in `app/assets/css/prose.css`, which MarkdownPreview imports too (its block root and each `.markdown-chunk` carry `cardan-prose-flow`): space only above an element that follows another (`--prose-gap-item` 0.35em, `--prose-gap` 1em, `--prose-gap-heading` 0.5em under a heading, `--prose-gap-section` 2em above one), each in the em of the element that carries it, so the first and last child add nothing to a container's padding, also in flex and grid; no `margin-trim`, which Firefox lacks. The rules hold for direct children, a `blockquote` and a `section` that starts with a heading (its first heading carries the section's space, as in Markdown, which has no sections); a component's own `section` or `figure` (Callout, Toast, VideoPlayer) has no heading first and stays a block. Heading sizes and line length stay with the project. `test/browser/prose.spec.ts` measures the gaps: the rhythm is the second exception to "no visual assertions", after contrast.
- **MarkdownPreview** (`app/components/Markdown/`, markdown-it; highlight.js with the grammars in `highlight.ts` loads after mount, only when a text has a code block) is safe by default: raw HTML shows as text, `{…}` sets only `lang`, `dir` and `class`, and an image loads only from the page's origin or a first-party host in the app config's `cardan.markdownImageHosts`, else it is a link; `trusted` allows all three, for text the team wrote. `inline` renders a title or label in a `<span>`, `heading-offset` moves headings down. A bare YouTube or Vimeo link in a paragraph of its own renders as VideoPlayer, also without `trusted`; a link with its own text, or one in an `inline` text or with `videos-as-links` (a table cell), stays a link. A link opens in a new window only when it goes to another origin. Three notations of our own, in `extensions.ts`, work without `trusted`: a quote whose last paragraph starts with `-- ` is a `<figure>` with that source as `<figcaption>`; an image alone in its paragraph with a title is a `<figure>` with the title as caption, never the alt text (registered after `imageHostsExtension`, so a blocked image stays a link); `[[Ctrl]]` is a `<kbd>`, text only, and `[[1]](…)` stays a link. **MarkdownEditor** wraps md-editor-v3, with the same extensions in its preview and md-editor-v3's own `image` plugin removed (its figure takes the alt text as caption).
- **VideoPlayer** plays YouTube and Vimeo videos: a thumbnail and a play button first, the player after a click. `parseVideoUrl()` in `app/utils/video.ts` decides which URLs it plays, for MarkdownPreview too; any other web address is a plain link, without a request. Title and size come from the layer's route `/_cardan/video/<provider>/<id>` (`server/routes/_cardan/`, cached a day, 3 s to answer), never from the browser to the provider; the `title` prop skips it. It needs `@nuxt/image` in the project, which the layer does not register; the layer lists the thumbnail hosts in `image.domains` itself (README, "What the layer configures").
