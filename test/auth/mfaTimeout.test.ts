import type { Component } from 'vue';
import { describe, it, expect, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { MfaSettings, MfaSetup } from '#components';
import { expectFocused } from '../a11y';
import {
  QR_CODE,
  RECOVERY_CODES,
  buttonNamed,
  fakeTimeoutSignal,
  fortify,
  honourSignals,
  navigate,
  pending,
  refuse,
  requests,
  signIn,
  twoFactorApi,
  useScenario,
  type Handler,
  type Routes,
} from './fortify';
import { academy, allAccess, auditor } from './scenarios';

/**
 * The MFA settings and setup while the API does not answer within
 * `cardanAuth.signInTimeout`: a change may have gone through all the same.
 */

mockNuxtImport(
  'navigateTo',
  () =>
    (...args: unknown[]) =>
      navigate(...args),
);

const identity = `GET ${academy.sanctum.endpoints.user}` as const;
const enable = 'POST /api/user/two-factor-authentication';
const disable = 'DELETE /api/user/two-factor-authentication';
const confirm = 'POST /api/user/confirmed-two-factor-authentication';
const qrCode = 'GET /api/user/two-factor-qr-code';
const codes = 'GET /api/user/two-factor-recovery-codes';
const generate = 'POST /api/user/two-factor-recovery-codes';

const GENERAL_ERROR = 'Something went wrong. Please try again later.';
const STATUS_ON = 'Multi-factor authentication is enabled.';
const STATUS_OFF = 'Multi-factor authentication is not enabled.';
const STATUS_UNKNOWN =
  'We could not check whether multi-factor authentication is enabled.';

const noAnswer = () => pending().handler;

/** Answers in this order, the last one from then on */
function inTurn(...answers: Handler[]): Handler {
  let i = 0;
  return (body) => answers[Math.min(i++, answers.length - 1)]!(body);
}

const settingsUser = (enabled: boolean) => () => ({
  data: academy.user({ mfa_enabled: enabled }),
});

async function mounted(
  component: Component,
  {
    enabled = false,
    scenario = academy,
    user = academy.user({ mfa_enabled: enabled }),
    routes,
  }: {
    enabled?: boolean;
    scenario?: typeof academy;
    user?: Record<string, unknown>;
    routes: Routes;
  },
) {
  signIn(user);
  fortify(twoFactorApi(scenario, user, routes));
  honourSignals();
  const wrapper = await mountSuspended(component, { attachTo: document.body });
  await flushPromises();
  fakeTimeoutSignal();

  const root = () => {
    const open = wrapper.findAll('dialog[open]');
    return open.at(-1) ?? wrapper;
  };
  const press = async (name: string) => {
    await buttonNamed(root() as typeof wrapper, name).trigger('click');
    await flushPromises();
  };
  const timeOut = (ms = 30_000) => vi.advanceTimersByTimeAsync(ms);

  return {
    wrapper,
    press,
    timeOut,
    alert: () => root().get('[role="alert"]').text(),
    // Not by its whole name, which says "loading" while it is busy
    isBusy: (name: string) =>
      root()
        .findAll('button')
        .some(
          (button) =>
            button.text().includes(name) &&
            button.attributes('aria-busy') === 'true',
        ),
    status: () => wrapper.get('.mfa-settings-status').text(),
    enterCode: async (code: string) => {
      await root().get('input[name="code"]').setValue(code);
      await press('Confirm');
    },
    shownCodes: () =>
      root()
        .findAll('.mfa-recovery-code-list li')
        .map((item) => item.text()),
  };
}

describe('disabling MFA without an answer', () => {
  useScenario(academy);

  async function disabling(routes: Routes) {
    const settings = await mounted(MfaSettings, { enabled: true, routes });
    await settings.press('Disable MFA');
    await settings.press('Disable MFA');
    return settings;
  }

  it('ends after 30 seconds, says MFA may be off, and can be tried again', async () => {
    const { press, timeOut, alert, isBusy, status, wrapper } = await disabling({
      [disable]: inTurn(noAnswer(), () => ({})),
      [identity]: inTurn(settingsUser(true), settingsUser(false)),
    });

    await timeOut(29_999);
    expect(isBusy('Disable MFA')).toBe(true);
    await timeOut(1);

    expect(isBusy('Disable MFA')).toBe(false);
    expect(alert()).toBe(
      'No answer came in time, so multi-factor authentication may already be disabled. Try again to be sure.',
    );
    expect(status()).toBe(STATUS_ON);
    expect(wrapper.text()).not.toContain('has been disabled');

    await press('Disable MFA');
    expect(requests(disable)).toHaveLength(2);
    expect(wrapper.text()).toContain('has been disabled');
    expect(status()).toBe(STATUS_OFF);
  });

  it('says MFA is off when the user, read again, says so', async () => {
    const { timeOut, status, wrapper } = await disabling({
      [disable]: noAnswer(),
      [identity]: settingsUser(false),
    });

    await timeOut();

    expect(wrapper.text()).toContain('has been disabled');
    expect(status()).toBe(STATUS_OFF);
    expect(wrapper.emitted('refresh')).toHaveLength(1);
  });

  it('shows no status it does not know when the user cannot be read either, until it can', async () => {
    const { press, timeOut, status, wrapper } = await disabling({
      [disable]: noAnswer(),
      [identity]: inTurn(noAnswer(), refuse(502), settingsUser(false)),
    });

    await timeOut();
    await timeOut(10_000);
    await press('Close');

    expect(status()).toBe(STATUS_UNKNOWN);
    expect(wrapper.text()).not.toContain('Regenerate recovery codes');
    expect(document.activeElement?.textContent).toContain(STATUS_UNKNOWN);

    await press('Try again');
    expect(wrapper.get('[role="alert"]').text()).toBe(GENERAL_ERROR);
    expect(status()).toBe(STATUS_UNKNOWN);

    await press('Try again');
    expect(status()).toBe(STATUS_OFF);
    expect(document.activeElement).toBe(
      wrapper.get('.mfa-settings-status').element,
    );
    expect(wrapper.emitted('refresh')).toHaveLength(1);
  });

  it('knows no status when the change went through but the user is not read in time', async () => {
    const { press, timeOut, status, wrapper } = await disabling({
      [disable]: () => ({}),
      [identity]: noAnswer(),
    });

    await timeOut(10_000);
    expect(wrapper.text()).toContain('has been disabled');
    await press('Done');

    expect(status()).toBe(STATUS_UNKNOWN);
  });

  it('knows no status when the change went through but reading the user fails', async () => {
    const { press, status, wrapper } = await disabling({
      [disable]: () => ({}),
      [identity]: refuse(502),
    });

    expect(wrapper.text()).toContain('has been disabled');
    await press('Done');

    expect(status()).toBe(STATUS_UNKNOWN);
  });
});

describe('the status after setting MFA up in the settings', () => {
  useScenario(academy);

  async function enabling(routes: Routes) {
    const settings = await mounted(MfaSettings, { enabled: false, routes });
    await settings.press('Enable MFA');
    await settings.press('Enable MFA');
    return settings;
  }

  it('is not known when the code is confirmed but reading the user fails', async () => {
    const { press, enterCode, status, shownCodes } = await enabling({
      [identity]: inTurn(settingsUser(false), refuse(502)),
    });
    await press('Continue');
    await enterCode('123456');

    expect(shownCodes()).toEqual(RECOVERY_CODES);
    expect(status()).toBe(STATUS_UNKNOWN);
  });

  it.each([
    ['fails', refuse(502), 0],
    ['gets no answer', noAnswer(), 10_000],
  ])(
    'stays off when reading the user %s before a code is confirmed',
    async (_, answer, wait) => {
      const { timeOut, status } = await enabling({ [identity]: answer });
      await timeOut(wait);

      expect(status()).toBe(STATUS_OFF);
    },
  );
});

describe('MfaSettings with an `enabled` prop (Auditor API’s `2fa-status`)', () => {
  useScenario(auditor);

  const auditorUser = (on: boolean) => auditor.user({ '2fa-status': on });
  const Settings = defineComponent(() => {
    const { user } = useAuth();
    const enabled = () =>
      !!(user.value?.data as Record<string, unknown> | undefined)?.[
        '2fa-status'
      ];
    return () => h(MfaSettings, { enabled: enabled() });
  });

  async function settings(on: boolean, routes: Routes) {
    const read = `GET ${auditor.sanctum.endpoints.user}` as const;
    return mounted(Settings, {
      scenario: auditor,
      user: auditorUser(on),
      routes: { [read]: () => ({ data: auditorUser(!on) }), ...routes },
    });
  }

  it('says MFA is off when the prop, read again, says so', async () => {
    const { press, timeOut, status, wrapper } = await settings(true, {
      [disable]: noAnswer(),
    });
    await press('Disable MFA');
    await press('Disable MFA');
    await timeOut();

    expect(wrapper.text()).toContain('has been disabled');
    expect(status()).toBe(STATUS_OFF);
  });

  it('shows the recovery codes when the prop, read again, says MFA is on', async () => {
    const read = `GET ${auditor.sanctum.endpoints.user}` as const;
    const { press, timeOut, enterCode, status, shownCodes } = await settings(
      false,
      {
        [confirm]: noAnswer(),
        [read]: inTurn(
          () => ({ data: auditorUser(false) }),
          () => ({ data: auditorUser(true) }),
        ),
      },
    );
    await press('Enable MFA');
    await press('Enable MFA');
    await press('Continue');
    await enterCode('123456');
    await timeOut();

    expect(shownCodes()).toEqual(RECOVERY_CODES);
    expect(status()).toBe(STATUS_ON);
  });
});

describe('replacing the recovery codes without an answer', () => {
  useScenario(academy);

  async function regenerating(routes: Routes) {
    const settings = await mounted(MfaSettings, { enabled: true, routes });
    await settings.press('Regenerate recovery codes');
    await settings.press('Generate new codes');
    await settings.timeOut();
    return settings;
  }

  it('says the old codes may be void, shows none, and can be tried again', async () => {
    const { press, alert, shownCodes } = await regenerating({
      [generate]: inTurn(noAnswer(), () => ({})),
    });

    expect(alert()).toBe(
      'No answer came in time, so your old recovery codes may no longer work. Generate new codes again.',
    );
    expect(requests(codes)).toEqual([]);
    expect(shownCodes()).toEqual([]);

    await press('Generate new codes');
    expect(shownCodes()).toEqual(RECOVERY_CODES);
  });

  it('says the old codes are void when only the new ones do not come', async () => {
    const { alert, isBusy } = await regenerating({ [codes]: noAnswer() });

    expect(alert()).toBe(
      'Your new recovery codes could not be shown, and your old ones no longer work. Generate new codes again.',
    );
    expect(isBusy('Generate new codes')).toBe(false);
  });
});

describe('setting MFA up without an answer', () => {
  useScenario(academy);

  async function setup(routes: Routes) {
    const flow = await mounted(MfaSetup, { enabled: false, routes });
    await flow.press('Enable MFA');
    return flow;
  }

  const CONFIRM_TIMEOUT =
    'No answer came in time, so your code may already have been accepted. Enter a new code from your app to be sure.';

  it('stays on the intro when enabling gets none, and can be tried again', async () => {
    const { press, timeOut, alert, isBusy, wrapper } = await setup({
      [enable]: inTurn(noAnswer(), () => ({})),
    });

    await timeOut();
    expect(alert()).toBe(GENERAL_ERROR);
    expect(isBusy('Enable MFA')).toBe(false);

    await press('Enable MFA');
    expect(wrapper.find('[role="img"]').exists()).toBe(true);
  });

  it('offers to load the QR code again, with focus on it once it is there', async () => {
    const { press, timeOut, alert, isBusy, wrapper } = await setup({
      [qrCode]: inTurn(noAnswer(), refuse(500), () => QR_CODE),
    });

    await timeOut();
    expect(alert()).toBe(GENERAL_ERROR);
    expect(wrapper.text()).not.toContain('setup key');

    await press('Try again');
    expect(isBusy('Try again')).toBe(false);
    expect(alert()).toBe(GENERAL_ERROR);

    await press('Try again');
    expect(wrapper.find('[role="img"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('setup key');
    expect(wrapper.text()).not.toContain('Try again');
    expect(document.activeElement).toBe(wrapper.get('.mfa-qr').element);
  });

  it('does not confirm when the recovery codes get none, and says so', async () => {
    const { press, timeOut, alert, enterCode } = await setup({
      [codes]: noAnswer(),
    });
    await press('Continue');
    await enterCode('123456');
    await timeOut();

    expect(alert()).toBe(
      'Your recovery codes could not be loaded, so the code was not confirmed yet. Try again.',
    );
    expect(requests(confirm)).toEqual([]);
  });

  it('shows the recovery codes when the user, read again, says the code was accepted', async () => {
    const { press, timeOut, enterCode, shownCodes, wrapper } = await setup({
      [confirm]: noAnswer(),
      [identity]: inTurn(settingsUser(false), settingsUser(true)),
    });
    await press('Continue');
    await enterCode('123456');
    await timeOut();

    expect(shownCodes()).toEqual(RECOVERY_CODES);
    expect(wrapper.emitted('refresh')).toHaveLength(1);
  });

  it('asks for a new code otherwise, and keeps the recovery codes for it', async () => {
    // As the Academy's API: none left once the code is confirmed
    const { press, timeOut, alert, enterCode, shownCodes, wrapper } =
      await setup({
        [confirm]: inTurn(noAnswer(), () => ({})),
        [codes]: inTurn(
          () => RECOVERY_CODES,
          () => [],
        ),
        [identity]: inTurn(settingsUser(false), refuse(502)),
      });
    await press('Continue');
    await enterCode('123456');
    await timeOut();

    expect(alert()).toBe(CONFIRM_TIMEOUT);
    expect(
      wrapper.get<HTMLInputElement>('input[name="code"]').element.value,
    ).toBe('');
    expectFocused(wrapper.get('input[name="code"]'));
    expect(shownCodes()).toEqual([]);

    await enterCode('654321');
    expect(requests(confirm)).toHaveLength(2);
    expect(requests(codes)).toHaveLength(1);
    expect(shownCodes()).toEqual(RECOVERY_CODES);
  });
});

describe.each([allAccess, auditor])(
  'the time limit of the MFA settings ($name)',
  (scenario) => {
    useScenario(scenario);

    it('never takes a user without a changed `mfa_enabled` for an answer', async () => {
      // All-Access moving to another app: on before and after; the Auditor sends none
      const flags = scenario.mfaFlags ? { mfa_enabled: true } : {};
      const data = scenario.user(flags);
      signIn(data);
      fortify(twoFactorApi(scenario, data, { [confirm]: noAnswer() }));
      honourSignals();
      const wrapper = await mountSuspended(MfaSetup, {
        attachTo: document.body,
      });
      fakeTimeoutSignal();
      const press = async (name: string) => {
        await buttonNamed(wrapper, name).trigger('click');
        await flushPromises();
      };

      await press('Enable MFA');
      await press('Continue');
      await wrapper.get('input[name="code"]').setValue('123456');
      await press('Confirm');
      await vi.advanceTimersByTimeAsync(30_000);

      expect(wrapper.get('[role="alert"]').text()).toMatch(
        /^No answer came in time/,
      );
      expect(wrapper.findAll('.mfa-recovery-code-list li')).toEqual([]);
    });
  },
);
