---
paths:
  - "app/components/{ErrorMessage,EmptyMessage,ErrorPageContent,Callout}.vue"
  - "app/components/Toast/**"
  - "app/error.vue"
  - "auth/app/components/*Dialog.vue"
  - "app/utils/{api,file}.ts"
  - "app/types/**"
  - "app/composables/{useErrorMessage,useApiAction,usePagedList,useToast,useResultsFocus,useHashFocus}.ts"
  - ".playground/pages/empty-message.vue"
  - ".playground/pages/error-page/**"
  - "test/fetch.ts"
  - "test/components/{ErrorMessage,EmptyMessage,ErrorPageContent,Callout,Toast}.test.ts"
  - "test/composables/{useApiAction,usePagedList,useResultsFocus,useHashFocus}.test.ts"
  - "test/utils/{api,file}.test.ts"
  - "test/browser/{error-page,toast,api,paged-list}.spec.ts"
---

# Errors, empty lists, toasts and results

- **ErrorMessage** is the error box of a form or a page, in every project and the auth layer. `extractApiError()` (`app/utils/api.ts`) reads what a failed request threw, in either shape the Laravel APIs answer in (Laravel's `{ message, errors: { field: [...] } }`, the JSON:API envelope of the Academy's `/api/v1`), with the `Content-Language` (English without one), and the first JSON:API error's `code` and `meta` for a page that acts on why the API refused (ErrorMessage never shows them); `useErrorMessage()` keeps it as `errorData` for the box. Without a usable answer the box says, in the page's language, that the browser was offline (read from `navigator.onLine` as the request fails, so the text does not change when the connection comes back) or that something went wrong (an HTML error page, a server that did not answer). Its `text` prop is page text, shown before the API's messages; it takes no outer margin. A `class` lands on the `role="alert"` wrapper, which is there without an error too, so the box's own space is `--error-message-margin-block` and `--error-message-margin-inline` (0 by default), set in a project's `main.css` or on a class on the component.
- **EmptyMessage** is the text of an empty list or search, with an `actions` slot for a button such as "Reset filters"; its docblock lists the variables for its look. It takes no outer margin and is not a live region: a list that changes in place tells the reader through `useResultsFocus()` or the page's own status element, and an action that removes the message moves focus itself.
- **The error page** (`app/error.vue`) is every project's that has none of its own: **ErrorPageContent** in the route's layout, so the layout, not `app.vue`, holds the frame (AppShell, the header, `<main>`), and CSS and `titleTemplate` come from `nuxt.config.ts`. A heading and text per status, also the title, and one link on: back to the page before (Vue Router's `history.state.back`, or a same-origin referrer), else home. A page's own text goes in `data: { text }`; `statusText` and the stack show in development only. It reads nothing but the error. A page that answers 404 itself renders ErrorPageContent too.
- **Callout** has `solid` (default) and `outline` variants.
- `useToast()` queues the toasts that **ToastManager** shows and hides one by its id (not for a message from an open modal Dialog or MobileMenu: the toast is under its backdrop, out of reach and unannounced, so that message shows in the dialog, with ErrorMessage). A navigation to another path closes the toasts, except one created since the user's last input (pointer, key, click, the back button), which stays on the next page so a "Saved" before `navigateTo()` is seen.
- `useApiAction()` takes the steps around a save on `useErrorMessage()` and `useToast()`: `run(call, { success, errorToast, onError })` answers `{ ok, data }`, keeps `loading` and `errorData`, and refuses a run of the same action while one runs (one `useApiAction()` per action); `errorToast` follows the toast rule above.
- `usePagedList(key, request, options)` holds a Laravel API's paged list on `useAsyncData()`: the caller's `request` gets `{ page, per_page }` and a `signal` and returns `{ data, meta }`, since the base layer does not know `useAuth()`. One request per change (a page loads that page; a page size or a source in `watch` loads page 1), only the last answer kept, the rows kept while another page loads or fails, a page past the last one replaced by the last inside the same load. `page` and `perPage` may be the caller's refs; focus stays with the caller (`goTo()` resolves once the page is shown). A key per list: two lists under one key share the first one's request. The auth layer's tables use it through `useEndpointList()`.
- `useResultsFocus()` brings a list of results to the reader after it changes in place (pagination, filters), and `useHashFocus()` focuses the element the address's hash names once a page's content has rendered.
- Shared types are `declare global` in `app/types/index.ts`, `PaginationMeta` (the `meta` of a Laravel API's paged list, which Pagination takes whole as its `meta` prop, in place of `last-page`) among them. Next to `extractApiError()`, `responseStatus()`, `isNetworkError()` and `isRetryableError()` read a failed request (`app/utils/api.ts`; the auth layer's `isUnauthenticated()` builds on `responseStatus()`), and `saveBlob()` (`app/utils/file.ts`) saves a file the page holds to the downloads; one the API serves in the session is the auth layer's `fetchDownload()` (auth/CLAUDE.md).
