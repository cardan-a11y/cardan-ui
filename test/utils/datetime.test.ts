import { describe, it, expect, afterEach } from 'vitest';
import {
  dateTimeZone,
  dateWithoutTime,
  formatDateTime,
  serverTimeZone,
} from '../../app/utils/datetime';

// Node reads `TZ` again whenever it changes
const machineZone = process.env.TZ;

afterEach(() => {
  if (machineZone === undefined) delete process.env.TZ;
  else process.env.TZ = machineZone;
  dateTimeZone.value = undefined;
});

const zones = ['UTC', 'Europe/Amsterdam', 'America/Los_Angeles', 'Asia/Tokyo'];

/** The same call under each machine zone, which must give one answer */
function underEveryZone(format: () => string | undefined) {
  const results = zones.map((zone) => {
    process.env.TZ = zone;
    return format();
  });
  expect(new Set(results).size, results.join(' | ')).toBe(1);
  return results[0];
}

// 10 November 2026, 23:30 UTC: 00:30 on 11 November in Amsterdam
const lateEvening = '2026-11-10T23:30:00Z';
// 10 November 2026, 12:00 UTC: 13:00 in Amsterdam
const noon = '2026-11-10T12:00:00Z';

describe('formatDateTime', () => {
  it('writes English dates day first, as British numbers', () => {
    expect(underEveryZone(() => formatDateTime(noon, 'numeric', 'en'))).toBe(
      '10/11/2026',
    );
    expect(underEveryZone(() => formatDateTime(noon, 'long', 'en'))).toBe(
      '10 November 2026',
    );
    expect(underEveryZone(() => formatDateTime(noon, 'short', 'en'))).toBe(
      '10 Nov 2026',
    );
  });

  it('writes Dutch dates in Dutch', () => {
    expect(underEveryZone(() => formatDateTime(noon, 'numeric', 'nl'))).toBe(
      '10-11-2026',
    );
    expect(underEveryZone(() => formatDateTime(noon, 'long', 'nl'))).toBe(
      '10 november 2026',
    );
  });

  it('gives a moment in the zone of the machine: the reader’s browser', () => {
    const shown = zones.map((zone) => {
      process.env.TZ = zone;
      return formatDateTime(lateEvening, 'datetime', 'en');
    });

    expect(shown).toEqual([
      '10/11/2026, 23:30',
      '11/11/2026, 00:30',
      '10/11/2026, 15:30',
      '11/11/2026, 08:30',
    ]);
  });

  it('gives a day with spaces around it as that day in every zone', () => {
    expect(
      underEveryZone(() => formatDateTime(' 2026-11-10 ', 'long', 'en')),
    ).toBe('10 November 2026');
  });

  it('gives a day without a time as that day in every zone', () => {
    expect(
      underEveryZone(() => formatDateTime('2026-11-10', 'long', 'en')),
    ).toBe('10 November 2026');
    expect(
      underEveryZone(() => formatDateTime('2026-11-10', 'numeric', 'nl')),
    ).toBe('10-11-2026');
    expect(
      underEveryZone(() =>
        formatDateTime(
          '2026-11-10',
          { day: 'numeric', month: 'long', timeZone: 'America/Los_Angeles' },
          'en',
        ),
      ),
    ).toBe('10 November');
  });

  it('takes the time zone of the options', () => {
    expect(
      underEveryZone(() =>
        formatDateTime(
          lateEvening,
          { day: 'numeric', month: 'long', timeZone: 'America/New_York' },
          'en',
        ),
      ),
    ).toBe('10 November');
  });

  it('gives only the time for options that name only a time', () => {
    expect(
      underEveryZone(() =>
        formatDateTime(
          lateEvening,
          { hour: '2-digit', minute: '2-digit', timeZone: 'America/New_York' },
          'nl',
        ),
      ),
    ).toBe('18:30');
  });

  it('keeps summer time in a named zone', () => {
    expect(
      underEveryZone(() =>
        formatDateTime(
          '2026-07-01T12:00:00Z',
          { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Amsterdam' },
          'en',
        ),
      ),
    ).toBe('14:00');
  });

  it('formats in the server’s zone while `dateTimeZone` holds it', () => {
    dateTimeZone.value = serverTimeZone;

    expect(
      underEveryZone(() => formatDateTime(lateEvening, 'datetimeLong', 'en')),
    ).toBe('11 November 2026 at 00:30');
    expect(
      underEveryZone(() =>
        formatDateTime(
          lateEvening,
          { day: 'numeric', timeZone: 'America/New_York' },
          'en',
        ),
      ),
    ).toBe('10');
  });

  it('passes a full locale code as it is', () => {
    expect(underEveryZone(() => formatDateTime(noon, 'numeric', 'en-US'))).toBe(
      '11/10/2026',
    );
  });

  it('is undefined for no date or one that is not a date', () => {
    expect(formatDateTime('', 'long', 'en')).toBeUndefined();
    expect(formatDateTime('not a date', 'long', 'en')).toBeUndefined();
  });
});

describe('dateWithoutTime', () => {
  it('gives a day without a time, without the spaces around it', () => {
    expect(dateWithoutTime('2026-11-10')).toBe('2026-11-10');
    expect(dateWithoutTime(' 2026-11-10 ')).toBe('2026-11-10');
  });

  it('gives nothing for a moment, a day that does not exist or no string', () => {
    expect(dateWithoutTime('2026-11-10T23:30:00Z')).toBeUndefined();
    expect(dateWithoutTime('2026-11-10 23:30:00')).toBeUndefined();
    expect(dateWithoutTime('2026-02-30')).toBeUndefined();
    expect(dateWithoutTime('2026-13-45')).toBeUndefined();
    expect(dateWithoutTime(new Date())).toBeUndefined();
    expect(dateWithoutTime(null)).toBeUndefined();
  });
});
