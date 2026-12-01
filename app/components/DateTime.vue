<script setup lang="ts">
/**
 * A date or a time in a template: a `<time datetime>` with the text
 * `formatDateTime()` gives, in the app's language. `format` is a named format
 * ('long' by default, 'short', 'numeric', 'datetime', 'datetimeLong') or Intl
 * options. A moment shows in the reader's time zone, or in the `timeZone` of
 * the options; a day without a time ("2026-11-09") is that day in every zone.
 * It renders nothing for no date or one that is not a date. `datetime` holds
 * the moment, or the day as it was given for a day without a time.
 * Of the Intl options it takes those NuxtTime has a prop for (not
 * `fractionalSecondDigits`).
 *
 * A moment is Nuxt's `<NuxtTime>` with the layer's formats: on a server-rendered
 * page an inline script writes the reader's own time before the page shows,
 * where `formatDateTime()` shows Amsterdam time until the page has hydrated.
 * A Content Security Policy has to let that script run (a nonce or hash, as
 * nuxt-security adds). For a text in script, an attribute or a translation's
 * parameter, use `formatDateTime()`.
 */
const { datetime = undefined, format = 'long' } = defineProps<{
  datetime?: number | string | Date | null;
  format?: string | Intl.DateTimeFormatOptions;
}>();

const { locale } = useI18n();

const options = computed(() => dateTimeOptions(datetime, format));
const day = computed(() => dateWithoutTime(datetime));
</script>

<template>
  <time v-if="day && options" :datetime="day">{{
    formatDateTime(day, format, locale)
  }}</time>
  <NuxtTime
    v-else-if="datetime && options"
    :datetime="datetime"
    :locale="numberLocale(locale)"
    v-bind="options"
  />
</template>
