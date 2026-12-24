import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { defineComponent, h, onMounted, ref, watch } from 'vue';
import { flushPromises } from '@vue/test-utils';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import {
  useCardanAuthConfig,
  useDialog,
  useNuxtApp,
  useOnboarding,
  useSanctumAuth,
  useToast,
} from '#imports';
import {
  AuthHosts,
  OrganizationOnboardingDialog,
  UserOnboardingDialog,
} from '#components';
import {
  accessibleName,
  description,
  expectFocused,
  expectNoViolations,
} from '../a11y';
import { requests as sent } from '../api';
import { fetchError } from '../fetch';
import {
  fortify,
  pending,
  refuse,
  requests,
  signIn,
  useScenario,
  type Routes,
} from './fortify';
import { academy, auditor } from './scenarios';

/**
 * The two onboarding dialogs on a page that opens them as the Academy's
 * dashboard does: the profile step, then the organisation step for a
 * manager, each confirmed once, focus on the page heading after the last.
 */

const ORGANIZATION: OnboardingOrganization = {
  uid: 'org 1',
  name: 'Toegankelijk BV',
  mfa_required: false,
  default_locale: null,
};
// `{organization}` filled in, encoded
const ORGANIZATION_ROUTE = '/api/v1/organizations/org%201';

type Onboarding = NonNullable<ProfileUser['onboarding']>;

function onboarding(needsUser: boolean, needsOrganization: boolean) {
  return {
    needs_user_onboarding: needsUser,
    organization_onboarding_applicable: true,
    needs_organization_onboarding: needsOrganization,
  } satisfies Onboarding;
}

function profile(state: Onboarding, fields: Record<string, unknown> = {}) {
  return {
    data: academy.user({
      first_name: 'Ada',
      last_name: 'Lovelace',
      preferred_locale: 'en',
      settings: { theme: 'system' },
      organization_uid: ORGANIZATION.uid,
      onboarding: state,
      ...fields,
    }),
  };
}

function signInManager(state: Onboarding) {
  signIn(profile(state).data);
}

const IDENTITY: Routes = {
  'GET /api/v1/profile': () => useSanctumAuth().user.value,
};

/** The Academy dashboard's handling of the two steps */
const Dashboard = defineComponent({
  setup() {
    const { needsUserOnboarding, asksOrganizationOnboarding } = useOnboarding();
    const { createToast } = useToast();
    const steps =
      needsUserOnboarding.value && asksOrganizationOnboarding.value ? 2 : 1;
    const heading = ref<HTMLElement>();

    onMounted(() => {
      if (needsUserOnboarding.value) useDialog('auth:user-onboarding').open();
      else if (asksOrganizationOnboarding.value) {
        useDialog('auth:organization-onboarding').open();
      }
    });

    function userClosed(saved: boolean) {
      if (saved && asksOrganizationOnboarding.value) {
        useDialog('auth:organization-onboarding').open();
      } else heading.value?.focus();
    }

    function organizationClosed(completed: boolean) {
      if (!completed && steps > 1) {
        createToast({ label: 'Your account is set up.', color: 'green' });
      }
      heading.value?.focus();
    }

    return () => [
      h('h1', { ref: heading, tabindex: -1 }, 'Dashboard'),
      h(UserOnboardingDialog, { step: 1, steps, onClosed: userClosed }),
      h(OrganizationOnboardingDialog, {
        step: steps,
        steps,
        onClosed: organizationClosed,
      }),
      h(AuthHosts),
    ];
  },
});

const mounted: { unmount: () => void }[] = [];

async function mountDashboard() {
  useCardanAuthConfig().endpoints.session = false;
  const wrapper = await mountSuspended(Dashboard, { attachTo: document.body });
  mounted.push(wrapper);
  await flushPromises();
  return wrapper;
}

function openDialogs() {
  return Array.from(document.querySelectorAll('dialog[open]')).map((dialog) =>
    accessibleName(dialog),
  );
}

function dialogNamed(name: string) {
  const found = Array.from(document.querySelectorAll('dialog[open]')).find(
    (dialog) => accessibleName(dialog) === name,
  );
  if (!found) throw new Error(`No open dialog named ${name}`);
  return found as HTMLDialogElement;
}

const USER_STEP = 'Set up your account';
const ORGANIZATION_STEP = 'Set up your organization';
const userDialog = () => dialogNamed(USER_STEP);
const organizationDialog = () => dialogNamed(ORGANIZATION_STEP);

function button(container: Element, name: string) {
  const found = Array.from(container.querySelectorAll('button')).find(
    (element) => accessibleName(element) === name,
  );
  if (!found) throw new Error(`No button named ${name}`);
  return found;
}

const pageHeading = () => document.querySelector('h1:not(dialog h1)')!;

let shown: { label: string; underDialog: boolean }[] = [];
let stopRecording = () => {};

describe('onboarding (Academy)', () => {
  useScenario(academy);

  beforeEach(() => {
    shown = [];
    stopRecording = watch(
      () => useToast().toasts.value.length,
      (length, before) => {
        for (const toast of useToast().toasts.value.slice(
          before ?? 0,
          length,
        )) {
          shown.push({
            label: toast.label ?? '',
            underDialog: !!document.querySelector('dialog[open]'),
          });
        }
      },
    );
  });

  afterEach(async () => {
    stopRecording();
    for (const wrapper of mounted.splice(0)) wrapper.unmount();
    await useNuxtApp().$i18n.setLocale('en');
  });

  it('asks for the profile as step 1 of 2, then the organisation as step 2 of 2', async () => {
    signInManager(onboarding(true, true));
    fortify({
      ...IDENTITY,
      [`GET ${ORGANIZATION_ROUTE}`]: () => ({ data: ORGANIZATION }),
      'PUT /api/v1/profile': () => profile(onboarding(true, true)),
      'POST /api/v1/onboarding/user/complete': () =>
        profile(onboarding(false, true)),
    });

    await mountDashboard();

    expect(openDialogs()).toEqual([USER_STEP]);
    expect(description(userDialog())).toMatch(/^Step 1 of 2 Tell us/);
    expect(button(userDialog(), 'Save and continue').type).toBe('submit');
    // The fields config allows, the address not among them
    expect(
      Array.from(userDialog().querySelectorAll('[name]'), (field) =>
        field.getAttribute('name'),
      ),
    ).toEqual([
      'avatar',
      'first_name',
      'last_name',
      'job_function',
      'description',
      'preferred_locale',
      'preferred_locale',
      'settings[theme]',
      'settings[theme]',
      'settings[theme]',
    ]);
    await expectNoViolations();

    userDialog().querySelector('form')!.requestSubmit();

    await vi.waitFor(() => expect(openDialogs()).toEqual([ORGANIZATION_STEP]));
    expect(shown).toEqual([]);
    expect(description(organizationDialog())).toMatch(
      /^Step 2 of 2 As a manager of Toegankelijk BV/,
    );
    expect(button(organizationDialog(), 'Skip for now').type).toBe('button');
    expect(button(organizationDialog(), 'Save and finish').type).toBe('submit');
    expect(requests('POST /api/v1/onboarding/user/complete')).toHaveLength(1);
    await expectNoViolations();
  });

  it('confirms once, after the last step, and brings the reader to the page heading', async () => {
    signInManager(onboarding(true, true));
    fortify({
      ...IDENTITY,
      [`GET ${ORGANIZATION_ROUTE}`]: () => ({ data: ORGANIZATION }),
      'PUT /api/v1/profile': () => profile(onboarding(true, true)),
      'POST /api/v1/onboarding/user/complete': () =>
        profile(onboarding(false, true)),
      'POST /api/v1/onboarding/organization/complete': () =>
        profile(onboarding(false, false)),
    });

    await mountDashboard();
    userDialog().querySelector('form')!.requestSubmit();
    await vi.waitFor(() => expect(openDialogs()).toEqual([ORGANIZATION_STEP]));
    organizationDialog().querySelector('form')!.requestSubmit();

    await vi.waitFor(() => expect(openDialogs()).toEqual([]));
    expect(shown).toEqual([
      { label: 'Your organization is set up.', underDialog: false },
    ]);
    expectFocused(pageHeading());
  });

  it('keeps a single step to itself: its own button and its confirmation after it closes', async () => {
    signIn(profile({ ...onboarding(true, false) }).data);
    fortify({
      ...IDENTITY,
      'PUT /api/v1/profile': () => profile(onboarding(true, false)),
      'POST /api/v1/onboarding/user/complete': () =>
        profile(onboarding(false, false)),
    });

    await mountDashboard();
    expect(description(userDialog())).not.toContain('Step');
    button(userDialog(), 'Save and get started');
    userDialog().querySelector('form')!.requestSubmit();

    await vi.waitFor(() => expect(openDialogs()).toEqual([]));
    expect(shown).toEqual([
      { label: 'Your account is set up.', underDialog: false },
    ]);
    expectFocused(pageHeading());
    expect(
      useSanctumAuth<{ data: ProfileUser }>().user.value?.data.onboarding
        ?.needs_user_onboarding,
    ).toBe(false);
  });

  it("offers the app's own job functions when it passes them, the Academy's without", async () => {
    signIn(profile(onboarding(true, false), { job_function: 'tester' }).data);
    fortify(IDENTITY);
    const jobFunctions = () =>
      document.querySelector<HTMLSelectElement>(
        'dialog[open] select[name="job_function"]',
      )!;

    const own = await mountSuspended(UserOnboardingDialog, {
      props: {
        jobFunctions: [
          { value: 'tester', label: 'Tester', description: 'Tests websites.' },
          { value: 'other', label: 'Other' },
        ],
      },
      attachTo: document.body,
    });
    mounted.push(own);
    useDialog('auth:user-onboarding').open();
    await flushPromises();

    const select = jobFunctions();
    expect(Array.from(select.options, (option) => option.text)).toEqual([
      expect.any(String),
      'Tester',
      'Other',
    ]);
    expect(description(select)).toBe('Tests websites.');

    own.unmount();
    mounted.pop();
    const academyList = await mountSuspended(UserOnboardingDialog, {
      attachTo: document.body,
    });
    mounted.push(academyList);
    useDialog('auth:user-onboarding').open();
    await flushPromises();
    expect(jobFunctions().options).toHaveLength(15);
  });

  it.each([
    ['a save', 'save'],
    ['the close button', 'close'],
  ] as const)(
    'says once that the profile step closed, after %s',
    async (_, how) => {
      signInManager(onboarding(true, true));
      fortify({
        ...IDENTITY,
        'PUT /api/v1/profile': () => profile(onboarding(true, true)),
        'POST /api/v1/onboarding/user/complete': () =>
          profile(onboarding(false, true)),
      });

      const wrapper = await mountSuspended(UserOnboardingDialog, {
        props: { step: 1, steps: 2 },
        attachTo: document.body,
      });
      mounted.push(wrapper);
      useDialog('auth:user-onboarding').open();
      await flushPromises();

      // happy-dom fires `close` at once; browsers in a task of their own
      const dialog = userDialog();
      const close = dialog.close.bind(dialog);
      dialog.close = () => {
        const hold = (event: Event) => event.stopImmediatePropagation();
        dialog.addEventListener('close', hold, { capture: true, once: true });
        close();
        dialog.removeEventListener('close', hold, { capture: true });
        setTimeout(() => dialog.dispatchEvent(new Event('close')));
      };

      if (how === 'save') userDialog().querySelector('form')!.requestSubmit();
      else button(userDialog(), 'Close').click();

      await vi.waitFor(() => expect(openDialogs()).toEqual([]));
      await vi.waitFor(() =>
        expect(wrapper.emitted('closed')).toEqual([[how === 'save']]),
      );
      await flushPromises();
      expect(wrapper.emitted('closed')).toEqual([[how === 'save']]);
    },
  );

  it('applies the saved language once the profile step has closed, so step 2 opens in it', async () => {
    signInManager(onboarding(true, true));
    const dutch = (state: Onboarding) =>
      profile(state, { preferred_locale: 'nl' });
    fortify({
      ...IDENTITY,
      [`GET ${ORGANIZATION_ROUTE}`]: () => ({ data: ORGANIZATION }),
      'PUT /api/v1/profile': () => dutch(onboarding(true, true)),
      'POST /api/v1/onboarding/user/complete': () =>
        dutch(onboarding(false, true)),
    });
    const changes: { locale: string; underDialog: boolean }[] = [];
    const stop = watch(useNuxtApp().$i18n.locale, (locale) =>
      changes.push({
        locale,
        underDialog: !!document.querySelector('dialog[open]'),
      }),
    );

    await mountDashboard();
    const nl = userDialog().querySelector<HTMLInputElement>(
      '[name="preferred_locale"][value="nl"]',
    )!;
    nl.click();
    await flushPromises();
    userDialog().querySelector('form')!.requestSubmit();

    await vi.waitFor(() =>
      expect(openDialogs()).toEqual(['Stel je organisatie in']),
    );
    stop();
    expect(requests('PUT /api/v1/profile')).toEqual([
      expect.objectContaining({ preferred_locale: 'nl' }),
    ]);
    expect(changes).toEqual([{ locale: 'nl', underDialog: false }]);
  });

  it('stays open and says so when the profile step cannot be marked done, and goes on once a resubmit can', async () => {
    signInManager(onboarding(true, true));
    const complete = pending();
    fortify({
      ...IDENTITY,
      [`GET ${ORGANIZATION_ROUTE}`]: () => ({ data: ORGANIZATION }),
      'PUT /api/v1/profile': () => profile(onboarding(true, true)),
      'POST /api/v1/onboarding/user/complete': complete.handler,
    });

    await mountDashboard();
    userDialog().querySelector('form')!.requestSubmit();

    await vi.waitFor(() =>
      expect(requests('POST /api/v1/onboarding/user/complete')).toHaveLength(1),
    );
    complete.fail(
      fetchError(422, { message: 'Onboarding could not be completed.' }),
    );
    await flushPromises();

    // The error is in the dialog, not in a toast under the next step's
    expect(openDialogs()).toEqual([USER_STEP]);
    expect(userDialog().textContent).toContain(
      'Your profile is saved, but the step could not be finished. Try again.',
    );
    expect(userDialog().textContent).toContain(
      'Onboarding could not be completed.',
    );
    expect(shown).toEqual([]);

    fortify({
      ...IDENTITY,
      [`GET ${ORGANIZATION_ROUTE}`]: () => ({ data: ORGANIZATION }),
      'PUT /api/v1/profile': () => profile(onboarding(true, true)),
      'POST /api/v1/onboarding/user/complete': () =>
        profile(onboarding(false, true)),
    });
    userDialog().querySelector('form')!.requestSubmit();

    await vi.waitFor(() => expect(openDialogs()).toEqual([ORGANIZATION_STEP]));
    // Saved again, then marked done
    expect(requests('PUT /api/v1/profile')).toHaveLength(2);
    expect(requests('POST /api/v1/onboarding/user/complete')).toHaveLength(2);
    expect(shown).toEqual([]);
  });

  it('applies the saved profile and its language when the dialog is left after a failure to mark the step done', async () => {
    signInManager(onboarding(true, true));
    fortify({
      ...IDENTITY,
      'PUT /api/v1/profile': () =>
        profile(onboarding(true, true), {
          first_name: 'Grace',
          preferred_locale: 'nl',
        }),
      'POST /api/v1/onboarding/user/complete': refuse(422, {
        message: 'Not completed.',
      }),
    });

    const wrapper = await mountSuspended(UserOnboardingDialog, {
      props: { step: 1, steps: 2 },
      attachTo: document.body,
    });
    mounted.push(wrapper);
    useDialog('auth:user-onboarding').open();
    await flushPromises();
    userDialog().querySelector('form')!.requestSubmit();
    await vi.waitFor(() =>
      expect(userDialog().textContent).toContain('Not completed.'),
    );
    // Not the user while the dialog is open: its language would change
    expect(useSanctumAuth().user.value).toMatchObject({
      data: { first_name: 'Ada' },
    });

    button(userDialog(), 'Close').click();
    await flushPromises();

    expect(wrapper.emitted('closed')).toEqual([[false]]);
    expect(useSanctumAuth().user.value).toMatchObject({
      data: { first_name: 'Grace', onboarding: onboarding(true, true) },
    });
    await vi.waitFor(() => expect(useNuxtApp().$i18n.locale.value).toBe('nl'));
    expect(shown).toEqual([]);
  });

  it.each([
    ['done', true],
    ['failed', false],
  ] as const)(
    'a dismissal while the profile step is being marked done is no cancel: closed once, with what came of it (%s)',
    async (_, done) => {
      signInManager(onboarding(true, true));
      const complete = pending(profile(onboarding(false, true)));
      fortify({
        ...IDENTITY,
        [`GET ${ORGANIZATION_ROUTE}`]: () => ({ data: ORGANIZATION }),
        'PUT /api/v1/profile': () => profile(onboarding(true, true)),
        'POST /api/v1/onboarding/user/complete': complete.handler,
      });

      const wrapper = await mountSuspended(UserOnboardingDialog, {
        props: { step: 1, steps: 2 },
        attachTo: document.body,
      });
      mounted.push(wrapper);
      useDialog('auth:user-onboarding').open();
      await flushPromises();
      userDialog().querySelector('form')!.requestSubmit();
      await vi.waitFor(() =>
        expect(requests('POST /api/v1/onboarding/user/complete')).toHaveLength(
          1,
        ),
      );

      button(userDialog(), 'Close').click();
      await flushPromises();
      expect(openDialogs()).toEqual([]);
      expect(wrapper.emitted('closed')).toBeUndefined();

      if (done) complete.answer();
      else complete.fail(fetchError(422, { message: 'Not completed.' }));
      await flushPromises();

      expect(wrapper.emitted('closed')).toEqual([[done]]);
      expect(shown).toEqual(
        done ? [] : [{ label: 'Not completed.', underDialog: false }],
      );
      if (done) {
        expect(useSanctumAuth().user.value).toMatchObject({
          data: { onboarding: onboarding(false, true) },
        });
      }
    },
  );

  it('asks a manager whose profile is done for the organisation alone, without a step count', async () => {
    signInManager(onboarding(false, true));
    fortify({
      ...IDENTITY,
      [`GET ${ORGANIZATION_ROUTE}`]: () => ({ data: ORGANIZATION }),
    });

    await mountDashboard();

    await vi.waitFor(() => expect(openDialogs()).toEqual([ORGANIZATION_STEP]));
    await vi.waitFor(() =>
      expect(description(organizationDialog())).toMatch(
        /^As a manager of Toegankelijk BV/,
      ),
    );
    expect(organizationDialog().textContent).not.toContain('Step');
  });

  it('saves only what changed, then completes the step for the organisation', async () => {
    signInManager(onboarding(false, true));
    fortify({
      ...IDENTITY,
      [`GET ${ORGANIZATION_ROUTE}`]: () => ({ data: ORGANIZATION }),
      [`PATCH ${ORGANIZATION_ROUTE}`]: () => ({
        data: { ...ORGANIZATION, default_locale: 'en' },
      }),
      'POST /api/v1/onboarding/organization/complete': () =>
        profile(onboarding(false, false)),
    });

    await mountDashboard();

    await vi.waitFor(() => organizationDialog().querySelector('select')!);
    const select = organizationDialog().querySelector('select')!;
    expect(
      Array.from(select.options, (option) => option.textContent?.trim()),
    ).toEqual([
      'No default (the language most members use)',
      'Nederlands',
      'English',
    ]);
    expect(
      Array.from(select.options, (option) => option.getAttribute('lang')),
    ).toEqual([null, 'nl', 'en']);
    select.value = 'en';
    select.dispatchEvent(new Event('change'));
    await flushPromises();

    organizationDialog().querySelector('form')!.requestSubmit();

    await vi.waitFor(() => expect(openDialogs()).toEqual([]));
    expect(sent(`PATCH ${ORGANIZATION_ROUTE}`)).toEqual([
      { method: 'PATCH', body: { default_locale: 'en' } },
    ]);
    expect(
      requests('POST /api/v1/onboarding/organization/complete'),
    ).toHaveLength(1);
    expect(
      useSanctumAuth<{ data: ProfileUser }>().user.value?.data.onboarding
        ?.needs_organization_onboarding,
    ).toBe(false);
  });

  it('reloads the identity after requiring MFA, which covers the manager too', async () => {
    signInManager(onboarding(false, true));
    fortify({
      ...IDENTITY,
      [`GET ${ORGANIZATION_ROUTE}`]: () => ({ data: ORGANIZATION }),
      [`PATCH ${ORGANIZATION_ROUTE}`]: () => ({
        data: { ...ORGANIZATION, mfa_required: true },
      }),
      'POST /api/v1/onboarding/organization/complete': () =>
        profile(onboarding(false, false)),
    });

    await mountDashboard();
    await vi.waitFor(() =>
      organizationDialog().querySelector('[role="switch"]')!,
    );
    const identityLoads = requests('GET /api/v1/profile').length;

    const mfaSwitch =
      organizationDialog().querySelector<HTMLButtonElement>('[role="switch"]')!;
    expect(accessibleName(mfaSwitch)).toBe(
      'Require multi-factor authentication',
    );
    mfaSwitch.click();
    await flushPromises();
    organizationDialog().querySelector('form')!.requestSubmit();

    await vi.waitFor(() => expect(openDialogs()).toEqual([]));
    expect(requests(`PATCH ${ORGANIZATION_ROUTE}`)).toEqual([
      { mfa_required: true },
    ]);
    expect(requests('GET /api/v1/profile').length).toBe(identityLoads + 1);
  });

  it('completes the step without a change when the settings are right as they are', async () => {
    signInManager(onboarding(false, true));
    fortify({
      ...IDENTITY,
      [`GET ${ORGANIZATION_ROUTE}`]: () => ({ data: ORGANIZATION }),
      'POST /api/v1/onboarding/organization/complete': () =>
        profile(onboarding(false, false)),
    });

    await mountDashboard();
    await vi.waitFor(() => organizationDialog().querySelector('form')!);
    organizationDialog().querySelector('form')!.requestSubmit();

    await vi.waitFor(() => expect(openDialogs()).toEqual([]));
    expect(requests(`PATCH ${ORGANIZATION_ROUTE}`)).toEqual([]);
  });

  it('keeps the dialog open with the reason when the API refuses', async () => {
    signInManager(onboarding(false, true));
    fortify({
      ...IDENTITY,
      [`GET ${ORGANIZATION_ROUTE}`]: () => ({ data: ORGANIZATION }),
      'POST /api/v1/onboarding/organization/complete': refuse(403, {
        message:
          'Only users with manager role can complete organization onboarding.',
      }),
    });

    await mountDashboard();
    await vi.waitFor(() => organizationDialog().querySelector('form')!);
    organizationDialog().querySelector('form')!.requestSubmit();
    await flushPromises();

    expect(openDialogs()).toEqual([ORGANIZATION_STEP]);
    expect(
      organizationDialog().querySelector('[role="alert"]')?.textContent,
    ).toContain(
      'Only users with manager role can complete organization onboarding.',
    );
  });

  it('says the organisation is loading in a region that opens empty', async () => {
    signInManager(onboarding(false, true));
    const answer = pending({ data: ORGANIZATION });
    fortify({ ...IDENTITY, [`GET ${ORGANIZATION_ROUTE}`]: answer.handler });

    await mountDashboard();
    const status = organizationDialog().querySelector('[role="status"]')!;
    expect(status.textContent).toBe('');
    await vi.waitFor(() =>
      expect(status.textContent).toBe("Loading your organization's settings…"),
    );

    answer.answer();
    await flushPromises();
    expect(status.isConnected).toBe(true);
    expect(status.textContent).toBe('');
  });

  it('says why the organisation could not be loaded, and still offers the skip', async () => {
    signInManager(onboarding(false, true));
    fortify({
      ...IDENTITY,
      [`GET ${ORGANIZATION_ROUTE}`]: refuse(404, { message: 'Not found.' }),
    });

    await mountDashboard();
    await vi.waitFor(() =>
      expect(
        organizationDialog().querySelector('[role="alert"]')?.textContent,
      ).toContain('Not found.'),
    );
    button(organizationDialog(), 'Skip for now');
  });

  it.each([
    ['"Skip for now"', 'Skip for now'],
    ['the close button', 'Close'],
  ])(
    'skips without completing with %s: not asked again in this session',
    async (_, name) => {
      signInManager(onboarding(false, true));
      fortify({
        ...IDENTITY,
        [`GET ${ORGANIZATION_ROUTE}`]: () => ({ data: ORGANIZATION }),
      });

      const dashboard = await mountDashboard();
      await vi.waitFor(() => button(organizationDialog(), name));
      button(organizationDialog(), name).click();

      await vi.waitFor(() => expect(openDialogs()).toEqual([]));
      expectFocused(pageHeading());
      expect(requests('POST /api/v1/onboarding/organization/complete')).toEqual(
        [],
      );
      expect(
        sessionStorage.getItem('cardan-auth:organization-onboarding-skipped'),
      ).toBe(ORGANIZATION.uid);
      dashboard.unmount();

      await mountDashboard();
      expect(openDialogs()).toEqual([]);
      expect(useOnboarding().needsOrganizationOnboarding.value).toBe(true);
    },
  );

  it('asks nothing of a manager whose organisation is set up, nor loads it', async () => {
    signInManager(onboarding(false, false));
    fortify(IDENTITY);

    await mountDashboard();

    expect(openDialogs()).toEqual([]);
    expect(requests(`GET ${ORGANIZATION_ROUTE}`)).toEqual([]);
  });

  it('forgets a skip when the user signs out', async () => {
    signInManager(onboarding(false, true));
    useOnboarding().skipOrganizationOnboarding();
    expect(useOnboarding().asksOrganizationOnboarding.value).toBe(false);

    await useNuxtApp().callHook('sanctum:logout');
    signInManager(onboarding(false, true));

    expect(useOnboarding().asksOrganizationOnboarding.value).toBe(true);
    expect(
      sessionStorage.getItem('cardan-auth:organization-onboarding-skipped'),
    ).toBeNull();
  });
});

describe('onboarding (Auditor)', () => {
  useScenario(auditor);

  it('asks for no step with the endpoints false, whatever the payload says', () => {
    signInManager(onboarding(true, true));
    const { needsUserOnboarding, needsOrganizationOnboarding } =
      useOnboarding();
    expect(needsUserOnboarding.value).toBe(false);
    expect(needsOrganizationOnboarding.value).toBe(false);
  });
});
