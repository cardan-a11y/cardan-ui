import { describe, it, expect, afterEach } from 'vitest';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { DateTime } from '#components';
import { expectNoViolations } from '../a11y';

// Node reads `TZ` again whenever it changes
const machineZone = process.env.TZ;

afterEach(async () => {
  if (machineZone === undefined) delete process.env.TZ;
  else process.env.TZ = machineZone;
  await useNuxtApp().$i18n.setLocale('en');
});

// 10 November 2026, 23:30 UTC
const lateEvening = '2026-11-10T23:30:00Z';

describe('DateTime', () => {
  it('is a time element with the moment and its text in the long format', async () => {
    process.env.TZ = 'Asia/Tokyo';
    const wrapper = await mountSuspended(DateTime, {
      props: { datetime: lateEvening },
      attachTo: document.body,
    });

    expect(wrapper.element.tagName).toBe('TIME');
    expect(wrapper.attributes('datetime')).toBe('2026-11-10T23:30:00.000Z');
    expect(wrapper.text()).toBe('11 November 2026');
    await expectNoViolations();
  });

  it('shows a moment in the zone of the machine: the reader’s browser', async () => {
    process.env.TZ = 'America/Los_Angeles';
    const wrapper = await mountSuspended(DateTime, {
      props: { datetime: lateEvening, format: 'datetime' },
    });

    expect(wrapper.text()).toBe('10/11/2026, 15:30');
  });

  it('writes the app’s language', async () => {
    process.env.TZ = 'Europe/Amsterdam';
    await useNuxtApp().$i18n.setLocale('nl');
    const wrapper = await mountSuspended(DateTime, {
      props: { datetime: lateEvening, format: 'datetimeLong' },
    });

    expect(wrapper.text()).toBe('11 november 2026 om 00:30');
  });

  it('shows a day without a time as that day in every zone', async () => {
    process.env.TZ = 'America/Los_Angeles';
    const wrapper = await mountSuspended(DateTime, {
      props: { datetime: '2026-11-10' },
    });

    expect(wrapper.text()).toBe('10 November 2026');
  });

  it('names a day without a time as that day in its attribute, not as a moment', async () => {
    process.env.TZ = 'Asia/Tokyo';
    const wrapper = await mountSuspended(DateTime, {
      props: { datetime: ' 2026-11-10 ' },
    });

    expect(wrapper.element.tagName).toBe('TIME');
    expect(wrapper.attributes('datetime')).toBe('2026-11-10');
    expect(wrapper.text()).toBe('10 November 2026');
  });

  it('takes Intl options, with their time zone', async () => {
    process.env.TZ = 'Asia/Tokyo';
    const wrapper = await mountSuspended(DateTime, {
      props: {
        datetime: lateEvening,
        format: {
          day: 'numeric',
          month: 'long',
          hour: '2-digit',
          minute: '2-digit',
          timeZone: 'America/New_York',
        },
      },
    });

    expect(wrapper.text()).toBe('10 November at 18:30');
  });

  it('renders nothing for no date or one that is not a date', async () => {
    for (const datetime of [undefined, null, '', 'not a date', '2026-13-45']) {
      const wrapper = await mountSuspended(DateTime, { props: { datetime } });

      expect(wrapper.find('time').exists()).toBe(false);
      expect(wrapper.text()).toBe('');
    }
  });
});
