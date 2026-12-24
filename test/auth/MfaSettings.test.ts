import { describe, it, expect } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { MfaRecoveryCodesDialog, MfaSettings } from '#components';
import { useMfa, useMfaDialog } from '#imports';
import { accessibleName, expectFocused, expectNoViolations } from '../a11y';
import {
  RECOVERY_CODES,
  buttonNamed,
  fortify,
  navigate,
  pending,
  refuse,
  requests,
  signIn,
  twoFactorApi,
  useScenario,
  type Routes,
} from './fortify';
import { academy, allAccess } from './scenarios';

mockNuxtImport(
  'navigateTo',
  () =>
    (...args: unknown[]) =>
      navigate(...args),
);

const identity = `GET ${academy.sanctum.endpoints.user}` as const;
const disable = 'DELETE /api/user/two-factor-authentication';
const enable = 'POST /api/user/two-factor-authentication';
const confirm = 'POST /api/user/confirmed-two-factor-authentication';
const passwordStatus = 'GET /api/user/confirmed-password-status';

/**
 * MfaSettings on the Academy's account page, for an account with MFA on and
 * these flags. After disabling, the identity endpoint answers with MFA off.
 */
async function mountSettings(
  flags: Record<string, unknown>,
  overrides: Routes = {},
) {
  signIn(academy.user({ mfa_enabled: true, ...flags }));
  fortify(
    twoFactorApi(
      academy,
      academy.user({ ...flags, mfa_enabled: false }),
      overrides,
    ),
  );

  const wrapper = await mountSuspended(MfaSettings, {
    route: '/auth?tab=security',
    attachTo: document.body,
  });
  const [dialog] = wrapper.findAll('dialog');

  return {
    wrapper,
    dialog: dialog!,
    button: (name: string) => buttonNamed(wrapper, name),
  };
}

/** The "MFA is off" step of the dialog */
const disabledText = 'Multi-factor authentication has been disabled.';

describe('MfaSettings: disabling (Academy)', () => {
  useScenario(academy);

  it('says MFA is on and names its actions', async () => {
    const { wrapper } = await mountSettings({});

    expect(wrapper.text()).toContain('Multi-factor authentication is enabled.');
    expect(
      wrapper
        .findAll('button')
        .filter((button) => !button.element.closest('dialog'))
        .map((button) => accessibleName(button)),
    ).toEqual(['Regenerate recovery codes', 'Disable MFA']);
    await expectNoViolations();
  });

  it.each([
    ['optional', { mfa_required: false }],
    [
      'required of an exempted account',
      { mfa_required: true, mfa_exempt: true },
    ],
  ])('switches MFA off and says so when it is %s', async (_, flags) => {
    const { wrapper, dialog, button } = await mountSettings(flags);

    await button('Disable MFA').trigger('click');
    await flushPromises();
    expect(dialog.attributes('open')).toBeDefined();

    await buttonNamed(dialog, 'Disable MFA').trigger('click');
    await flushPromises();

    expect(requests(disable)).toHaveLength(1);
    expect(requests(identity)).toHaveLength(1);
    expect(dialog.text()).toContain(disabledText);
    expect(navigate).not.toHaveBeenCalled();
    expect(wrapper.emitted('refresh')).toHaveLength(1);
    expect(wrapper.text()).toContain(
      'Multi-factor authentication is not enabled.',
    );
    expect(button('Enable MFA').exists()).toBe(true);
  });

  it('sends a required account to set MFA up again, without the "MFA is off" step', async () => {
    const { wrapper, dialog, button } = await mountSettings({
      mfa_required: true,
    });

    expect(wrapper.text()).toContain('To move to a new authenticator app');
    await button('Set up MFA again').trigger('click');
    await flushPromises();
    await buttonNamed(dialog, 'Disable MFA').trigger('click');
    await flushPromises();

    expect(requests(disable)).toHaveLength(1);
    expect(dialog.text()).not.toContain(disabledText);
    expect(dialog.attributes('open')).toBeUndefined();
    expect(navigate).toHaveBeenCalledExactlyOnceWith({
      path: '/mfa-setup',
      query: { redirect: '/auth?tab=security' },
    });
    expect(wrapper.emitted('refresh')).toHaveLength(1);
  });

  it('still sends a required account on when the identity cannot be read', async () => {
    let reads = 0;
    const { wrapper, dialog, button } = await mountSettings(
      { mfa_required: true },
      {
        [identity]: (body) =>
          reads++
            ? { data: academy.user({ mfa_enabled: true, mfa_required: true }) }
            : refuse(500)(body),
      },
    );

    await button('Set up MFA again').trigger('click');
    await flushPromises();
    await buttonNamed(dialog, 'Disable MFA').trigger('click');
    await flushPromises();

    expect(wrapper.emitted('refresh')).toHaveLength(1);
    expect(dialog.attributes('open')).toBeUndefined();
    expect(navigate).toHaveBeenCalledOnce();

    await button('Try again').trigger('click');
    await flushPromises();
    expect(button('Set up MFA again').attributes('aria-busy')).toBeUndefined();

    await button('Set up MFA again').trigger('click');
    await flushPromises();
    expect(
      buttonNamed(dialog, 'Disable MFA').attributes('aria-busy'),
    ).toBeUndefined();
  });

  it('says MFA is off, and no longer that it is on, when the identity cannot be read', async () => {
    const { wrapper, dialog, button } = await mountSettings(
      { mfa_required: false },
      { [identity]: refuse(500) },
    );

    await button('Disable MFA').trigger('click');
    await flushPromises();
    await buttonNamed(dialog, 'Disable MFA').trigger('click');
    await flushPromises();

    expect(dialog.text()).toContain(disabledText);
    expect(dialog.find('[role="alert"]').exists()).toBe(false);
    expect(wrapper.emitted('refresh')).toHaveLength(1);
    expect(wrapper.get('.mfa-settings-status').text()).toBe(
      'We could not check whether multi-factor authentication is enabled.',
    );
    expect(button('Try again').attributes('aria-busy')).toBeUndefined();
  });

  it('ignores a second click while it checks the password confirmation', async () => {
    const status = pending({ confirmed: true });
    const { dialog, button } = await mountSettings(
      {},
      { [passwordStatus]: status.handler },
    );
    const disableButton = button('Disable MFA');

    await disableButton.trigger('click');
    expect(disableButton.attributes('aria-busy')).toBe('true');
    await disableButton.trigger('click');

    status.answer();
    await flushPromises();

    expect(requests(passwordStatus)).toHaveLength(1);
    expect(dialog.attributes('open')).toBeDefined();
    expect(disableButton.attributes('aria-busy')).toBeUndefined();
  });

  it('opens once when an app’s own button asks twice while it checks', async () => {
    const status = pending({ confirmed: true });
    const { dialog } = await mountSettings(
      {},
      { [passwordStatus]: status.handler },
    );

    const first = useMfaDialog().openMfaDisableDialog();
    await useMfaDialog().openMfaDisableDialog();
    status.answer();
    await first;
    await flushPromises();

    expect(requests(passwordStatus)).toHaveLength(1);
    expect(dialog.attributes('open')).toBeDefined();
  });

  it('asks for the password first when it is not confirmed, and opens nothing on cancel', async () => {
    const { wrapper, dialog, button } = await mountSettings(
      {},
      { [passwordStatus]: () => ({ confirmed: false }) },
    );
    const passwordDialog = wrapper.findAll('dialog').at(-1)!;

    await button('Disable MFA').trigger('click');
    await flushPromises();

    expect(passwordDialog.attributes('open')).toBeDefined();
    expect(dialog.attributes('open')).toBeUndefined();

    await buttonNamed(passwordDialog, 'Cancel').trigger('click');
    await flushPromises();

    expect(dialog.attributes('open')).toBeUndefined();
    expect(requests(disable)).toEqual([]);
  });
});

describe('MfaSettings: replacing the recovery codes (Academy)', () => {
  useScenario(academy);

  const generate = 'POST /api/user/two-factor-recovery-codes';

  it('asks to replace them, then shows the new ones once, with focus on their heading', async () => {
    const { wrapper, button } = await mountSettings({});
    const dialog = wrapper.findAll('dialog')[1]!;

    await button('Regenerate recovery codes').trigger('click');
    await flushPromises();

    expect(dialog.attributes('open')).toBeDefined();
    expect(accessibleName(dialog)).toBe('Regenerate recovery codes');
    expect(dialog.findAll('li')).toHaveLength(0);

    await buttonNamed(dialog, 'Generate new codes').trigger('click');
    await flushPromises();

    expect(requests(generate)).toHaveLength(1);
    expect(dialog.findAll('li').map((item) => item.text())).toEqual(
      RECOVERY_CODES,
    );
    const heading = dialog.get('h2');
    expect(heading.text()).toBe('Recovery codes');
    expectFocused(heading);
    await expectNoViolations();

    await buttonNamed(dialog, "I've stored my recovery codes").trigger('click');
    await flushPromises();
    expect(dialog.attributes('open')).toBeUndefined();
    expect(dialog.findAll('li')).toHaveLength(0);
  });

  it('forgets the new codes when the page goes while they show', async () => {
    const wrapper = await mountSuspended(MfaRecoveryCodesDialog);
    useMfa().recoveryCodes.value = RECOVERY_CODES;

    wrapper.unmount();

    expect(useMfa().recoveryCodes.value).toEqual([]);
  });

  it('does not show the codes left over from setting MFA up', async () => {
    const { wrapper, button } = await mountSettings({});
    const dialog = wrapper.findAll('dialog')[1]!;
    useMfa().recoveryCodes.value = RECOVERY_CODES;

    await button('Regenerate recovery codes').trigger('click');
    await flushPromises();

    expect(dialog.attributes('open')).toBeDefined();
    expect(dialog.findAll('li')).toHaveLength(0);
  });

  it('says so in the alert when the new codes do not come', async () => {
    const { wrapper, button } = await mountSettings(
      {},
      { 'GET /api/user/two-factor-recovery-codes': () => [] },
    );
    const dialog = wrapper.findAll('dialog')[1]!;

    await button('Regenerate recovery codes').trigger('click');
    await flushPromises();
    await buttonNamed(dialog, 'Generate new codes').trigger('click');
    await flushPromises();

    expect(dialog.get('[role="alert"]').text()).toBe(
      'Your new recovery codes could not be shown, and your old ones no longer work. Generate new codes again.',
    );
  });
});

describe('MfaSettings: moving to another app (All-Access, mfaReplace)', () => {
  useScenario(allAccess);

  /** A required account, whose identity keeps MFA on through the replacement */
  const mountRequired = (overrides: Routes = {}) =>
    mountSettings(
      { mfa_required: true },
      {
        [identity]: () => ({
          data: allAccess.user({ mfa_enabled: true, mfa_required: true }),
        }),
        ...overrides,
      },
    );

  it('offers a required account another app, not switching MFA off', async () => {
    const { wrapper } = await mountRequired();

    expect(wrapper.text()).toContain(
      'Your current app keeps working until you confirm the new one.',
    );
    expect(
      wrapper
        .findAll('button')
        .filter((button) => !button.element.closest('dialog'))
        .map((button) => accessibleName(button)),
    ).toEqual(['Regenerate recovery codes', 'Use another app']);
    await expectNoViolations();
  });

  it('replaces the app in the dialog with `force`, and never switches MFA off', async () => {
    const { wrapper, dialog, button } = await mountRequired();

    await button('Use another app').trigger('click');
    await flushPromises();

    expect(dialog.attributes('open')).toBeDefined();
    expect(dialog.text()).toContain(
      'Your current app and recovery codes keep working until you confirm a code from the new app.',
    );
    await expectNoViolations();

    await buttonNamed(dialog, 'Use another app').trigger('click');
    await flushPromises();

    expect(requests(enable)).toEqual([{ force: true }]);
    expect(accessibleName(dialog)).toBe('Set up authentication app');

    await buttonNamed(dialog, 'Continue').trigger('click');
    await flushPromises();
    await dialog.get('input[name="code"]').setValue('123456');
    await buttonNamed(dialog, 'Confirm').trigger('click');
    await flushPromises();

    expect(requests(confirm)).toHaveLength(1);
    expect(accessibleName(dialog)).toBe('Authenticator app replaced');
    expect(dialog.findAll('li').map((item) => item.text())).toEqual(
      RECOVERY_CODES,
    );
    await expectNoViolations();

    await buttonNamed(dialog, 'Done').trigger('click');
    await flushPromises();

    expect(dialog.attributes('open')).toBeUndefined();
    expect(requests(disable)).toEqual([]);
    expect(navigate).not.toHaveBeenCalled();
    expect(wrapper.emitted('refresh')).toHaveLength(1);
    expect(wrapper.text()).toContain('Multi-factor authentication is enabled.');
    expect(button('Use another app').exists()).toBe(true);
  });

  it('shows the API’s refusal in the alert and stays on the intro', async () => {
    // The body Laravel renders for All-Access's SecondFactorRequiredException
    const message =
      'A second factor can only be replaced in a session that passed its challenge.';
    const { dialog, button } = await mountRequired({
      [enable]: refuse(403, { message }),
    });

    await button('Use another app').trigger('click');
    await flushPromises();
    await buttonNamed(dialog, 'Use another app').trigger('click');
    await flushPromises();

    expect(dialog.get('[role="alert"]').text()).toContain(message);
    expect(accessibleName(dialog)).toBe('Multi-factor authentication');
    expect(
      buttonNamed(dialog, 'Use another app').attributes('aria-busy'),
    ).toBeUndefined();
  });

  it('opens the next enrolment without `force` after a replacement was closed', async () => {
    const { dialog, button } = await mountRequired();

    await button('Use another app').trigger('click');
    await flushPromises();
    useMfaDialog().closeMfaDialog();
    await flushPromises();
    useMfaDialog().openMfaEnableDialog();
    await flushPromises();
    await buttonNamed(dialog, 'Enable MFA').trigger('click');
    await flushPromises();

    expect(requests(enable)).toEqual([undefined]);
  });

  it.each([
    ['optional', { mfa_required: false }],
    [
      'required of an exempted account',
      { mfa_required: true, mfa_exempt: true },
    ],
  ])('keeps Disable MFA when it is %s', async (_, flags) => {
    const { wrapper, button } = await mountSettings(flags);

    expect(button('Disable MFA').exists()).toBe(true);
    expect(wrapper.text()).not.toContain('Moving to a new authenticator app');
  });
});

describe('MfaSettings: a notice for a required account (`mfaRequiredNotice`)', () => {
  useScenario(academy);

  const notice =
    'Multi-factor authentication is required for your account, so you cannot turn it off.';

  /** The buttons outside the dialogs, with `mfaRequiredNotice` set to `on` */
  async function mountNotice(on: boolean, flags: Record<string, unknown>) {
    useAppConfig().cardanAuth.mfaRequiredNotice = on;
    const { wrapper } = await mountSettings(flags);

    return {
      wrapper,
      buttons: wrapper
        .findAll('button')
        .filter((button) => !button.element.closest('dialog'))
        .map((button) => accessibleName(button)),
    };
  }

  it('shows the notice and no disable or reset button, keeping the recovery codes', async () => {
    const { wrapper, buttons } = await mountNotice(true, {
      mfa_required: true,
    });

    expect(buttons).toEqual(['Regenerate recovery codes']);
    expect(wrapper.text()).toContain(notice);
    expect(wrapper.text()).not.toContain('To move to a new authenticator app');
    await expectNoViolations();
  });

  it('keeps focus on the status line when a dialog closes', async () => {
    const { wrapper } = await mountNotice(true, { mfa_required: true });
    const dialog = wrapper.findAll('dialog')[1]!;

    (document.activeElement as HTMLElement | null)?.blur();
    dialog.element.dispatchEvent(new Event('close'));

    expectFocused(wrapper.get('.mfa-settings-status'));
  });

  it('resets as before with the option off', async () => {
    const { wrapper, buttons } = await mountNotice(false, {
      mfa_required: true,
    });

    expect(buttons).toEqual(['Regenerate recovery codes', 'Set up MFA again']);
    expect(wrapper.text()).not.toContain(notice);
  });

  it.each([
    ['optional', { mfa_required: false }],
    [
      'required of an exempted account',
      { mfa_required: true, mfa_exempt: true },
    ],
  ])('keeps Disable MFA when it is %s', async (_, flags) => {
    const { wrapper, buttons } = await mountNotice(true, flags);

    expect(buttons).toEqual(['Regenerate recovery codes', 'Disable MFA']);
    expect(wrapper.text()).not.toContain(notice);
  });

  it('offers the replacement when `mfaReplace` is on too', async () => {
    useAppConfig().cardanAuth.mfaReplace = true;
    const { wrapper, buttons } = await mountNotice(true, {
      mfa_required: true,
    });

    expect(buttons).toEqual(['Regenerate recovery codes', 'Use another app']);
    expect(wrapper.text()).not.toContain(notice);
  });
});

describe('MfaSettings: the `enabled` prop (Auditor API’s `2fa-status`)', () => {
  useScenario(academy);

  /** Its text and the names of its buttons outside the dialogs */
  async function mountWith(mfaEnabled: boolean, enabled?: boolean) {
    signIn(academy.user({ mfa_enabled: mfaEnabled }));
    fortify(twoFactorApi(academy, academy.user({ mfa_enabled: mfaEnabled })));

    const wrapper = await mountSuspended(MfaSettings, {
      props: enabled === undefined ? {} : { enabled },
      route: '/auth?tab=security',
      attachTo: document.body,
    });

    return {
      text: wrapper.text(),
      buttons: wrapper
        .findAll('button')
        .filter((button) => !button.element.closest('dialog'))
        .map((button) => accessibleName(button)),
    };
  }

  it('shows MFA on when the prop says so and the identity does not', async () => {
    const { text, buttons } = await mountWith(false, true);

    expect(text).toContain('Multi-factor authentication is enabled.');
    expect(buttons).toEqual(['Regenerate recovery codes', 'Disable MFA']);
  });

  it('shows MFA off when the prop says so and the identity does not', async () => {
    const { text, buttons } = await mountWith(true, false);

    expect(text).toContain('Multi-factor authentication is not enabled.');
    expect(buttons).toEqual(['Enable MFA']);
  });

  it.each([true, false])(
    'follows `mfa_enabled` (%s) when the prop is unset',
    async (mfaEnabled) => {
      const { buttons } = await mountWith(mfaEnabled);

      expect(buttons).toEqual(
        mfaEnabled
          ? ['Regenerate recovery codes', 'Disable MFA']
          : ['Enable MFA'],
      );
    },
  );
});
