import { describe, it, expect, afterEach } from 'vitest';
import { formatDateTime } from '../../app/utils/datetime';

// Node reads `TZ` again whenever it changes
const machineZone = process.env.TZ;

afterEach(() => {
  if (machineZone === undefined) delete process.env.TZ;
  else process.env.TZ = machineZone;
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

  it('gives the time and the day in Amsterdam, whatever the machine’s zone', () => {
    expect(underEveryZone(() => formatDateTime(noon, 'datetime', 'en'))).toBe(
      '10/11/2026, 13:00',
    );
    expect(
      underEveryZone(() => formatDateTime(lateEvening, 'datetime', 'nl')),
    ).toBe('11-11-2026, 00:30');
    expect(
      underEveryZone(() => formatDateTime(lateEvening, 'datetimeLong', 'en')),
    ).toBe('11 November 2026 at 00:30');
  });

  it('keeps Amsterdam summer time', () => {
    expect(
      underEveryZone(() =>
        formatDateTime('2026-07-01T12:00:00Z', 'datetime', 'en'),
      ),
    ).toBe('01/07/2026, 14:00');
  });

  it('ignores a time zone in the options: the zone is fixed', () => {
    expect(
      underEveryZone(() =>
        formatDateTime(
          lateEvening,
          { day: 'numeric', month: 'long', timeZone: 'America/New_York' },
          'en',
        ),
      ),
    ).toBe('11 November');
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
