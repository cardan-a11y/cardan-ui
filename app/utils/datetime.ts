import { shallowRef } from 'vue';
import { numberLocale } from './number';

/**
 * The zone a server render formats in, and the browser while it hydrates that
 * HTML: the server cannot know the reader's
 */
export const serverTimeZone = 'Europe/Amsterdam';

/**
 * The zone of a date formatted without a `timeZone` option; undefined is the
 * zone of whatever runs the code, in a browser the reader's own. The layer's
 * plugin `time-zone.client.ts` holds it at `serverTimeZone` until a
 * server-rendered page has hydrated; a template that formatted with it then
 * renders again.
 */
export const dateTimeZone = shallowRef<string | undefined>(
  import.meta.server ? serverTimeZone : undefined,
);

const dateOnly = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The value itself when it is a calendar day without a time ("2026-11-09",
 * as a Laravel `date` column is sent), else undefined
 */
export function dateWithoutTime(date: unknown) {
  if (typeof date !== 'string') return;

  const day = date.trim();
  if (!dateOnly.test(day)) return;

  const parsed = new Date(day);
  const exists =
    !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(day);
  return exists ? day : undefined;
}

/**
 * The Intl options of a named format or of the given options, for
 * `formatDateTime()` and DateTime; undefined for no date or one that is not a
 * date. A day without a time is read as midnight UTC, so its `timeZone` is
 * UTC whatever the options say.
 */
export function dateTimeOptions(
  date: number | string | Date | null | undefined,
  format: string | Intl.DateTimeFormatOptions,
): Intl.DateTimeFormatOptions | undefined {
  if (!date || Number.isNaN(new Date(date).getTime())) return;

  const options = typeof format === 'string' ? formats[format] : format;

  return dateWithoutTime(date)
    ? { ...options, timeZone: 'UTC' }
    : { ...options };
}

/**
 * A date in a named format ('long': "9 November 2026"; 'short', 'numeric',
 * 'datetime' and 'datetimeLong') or in the given Intl options, in the given
 * locale; undefined for no date or one that is not a date. The locale maps as
 * numbers do (`en` is British: "09/11/2026"). A moment in time shows in the
 * reader's zone (`dateTimeZone`), or in the `timeZone` of the options; a day
 * without a time ("2026-11-09") is that day in every zone. Options that name
 * only a time give only the time ("18:30"). In a template,
 * DateTime shows the same text in a `<time>`.
 */
export function formatDateTime(
  date: number | string | Date,
  format: string | Intl.DateTimeFormatOptions,
  locale: string,
) {
  const options = dateTimeOptions(date, format);
  if (!options) return;

  return new Intl.DateTimeFormat(numberLocale(locale), {
    ...options,
    timeZone: options.timeZone ?? dateTimeZone.value,
  }).format(new Date(dateWithoutTime(date) ?? date));
}

const formats: { [key: string]: Intl.DateTimeFormatOptions } = {
  long: {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  },
  short: {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  },
  numeric: {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  },
  datetime: {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  },
  datetimeLong: {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  },
};
