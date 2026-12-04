---
paths:
  - "app/composables/{useDate,useNumber}.ts"
  - "app/utils/{datetime,number}.ts"
  - "app/components/DateTime.vue"
  - "app/plugins/time-zone.client.ts"
  - ".playground/pages/{dates,numbers}.vue"
  - "test/components/DateTime.test.ts"
  - "test/composables/{useDate,useNumber}.test.ts"
  - "test/utils/{datetime,number}.test.ts"
  - "test/browser/time-zone.spec.ts"
---

# Dates and numbers

- `useDate()` formats relative dates in the current locale; `useNumber()` formats numbers, percentages and prices in it (`app/utils/number.ts`); `formatDateTime()` formats dates with the same locale map (`en` is `en-GB`), a moment in the reader's time zone (Europe/Amsterdam on the server and until a server-rendered page has hydrated, `app/plugins/time-zone.client.ts`) or in the `timeZone` of its options, and a day without a time as that day in every zone (`app/utils/datetime.ts`). **DateTime** shows the same text in a template as a `<time>`, on Nuxt's `<NuxtTime>`: on a server-rendered page the reader's own time is in the HTML before it hydrates; `formatDateTime()` is for a text in script, an attribute or a translation's parameter.
