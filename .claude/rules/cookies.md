---
paths:
  - "app/components/{CookiesButton,CookiesDialog}.vue"
  - "app/composables/useCookiesDialog.ts"
  - ".playground/pages/cookies.vue"
  - "test/components/CookiesDialog.test.ts"
  - "test/browser/cookies.spec.ts"
---

# Cookie consent

- `useCookiesDialog()` holds the cookie consent that **CookiesDialog** collects and applies (after an Accept it loads GTM with `runtimeConfig.public.gtmId`, and nothing from Google without one; a project never registers GTM itself and sends its own events with `pushDataLayer()`, dropped until an Accept), and the open flag the dialog follows (`openCookiesDialog()`), so any component reads it without repeating that work.
