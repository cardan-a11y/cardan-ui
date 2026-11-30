import { numberLocale } from './number';

/** The zone of every date the layer formats: the Cardan apps show Dutch time */
const timeZone = 'Europe/Amsterdam';

/**
 * A date in a named format ('long': "9 November 2026"; 'short', 'numeric',
 * 'datetime' and 'datetimeLong') or in the given Intl options, in the given
 * locale; undefined for no date or one that is not a date. The locale maps as
 * numbers do (`en` is British: "09/11/2026"), and the zone is always
 * Europe/Amsterdam, whatever runs the code; a `timeZone` option is ignored.
 */
export function formatDateTime(
  date: number | string | Date,
  format: string | Intl.DateTimeFormatOptions,
  locale: string,
) {
  if (!date) return;

  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return;

  return value.toLocaleDateString(numberLocale(locale), {
    ...(typeof format === 'string' ? formats[format] : format),
    timeZone,
  });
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
