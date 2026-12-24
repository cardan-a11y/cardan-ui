import { afterEach, describe, it, expect, vi } from 'vitest';
import { h } from 'vue';
import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { useCardanAuthConfig, useSanctumAuth, useToast } from '#imports';
import {
  ConfirmDialogHost,
  OrganizationSettingsForm,
  OrganizationUserDetails,
} from '#components';
import { accessibleName, description, expectNoViolations } from '../a11y';
import { api, requests, type Routes } from '../api';
import { fetchError } from '../fetch';
import { pending, signIn, useScenario } from './fortify';
import { academy, allAccess } from './scenarios';

/**
 * One member of an organisation and the organisation's settings, on the
 * Academy's API and on All-Access's, where the two differ on purpose.
 */

const MEMBER = '/api/v1/users/u-1';
const ALL_ACCESS_USERS = '/api/v1/organizations/{organization}/users';
const ALL_ACCESS_MEMBER = '/api/v1/organizations/org-1/users/u-1';
const ORGANIZATION = '/api/v1/organizations/org-1';

function member(fields: Partial<OrganizationMember> = {}): OrganizationMember {
  return {
    uid: 'u-1',
    name: 'Grace Hopper',
    first_name: 'Grace',
    last_name: 'Hopper',
    email: 'grace@example.com',
    roles: ['student'],
    preferred_locale: 'nl',
    is_active: true,
    ...fields,
  };
}

/** A 422 in the JSON:API envelope of the Academy's and All-Access's `/api/v1` */
function refused(field: string, detail: string) {
  return () => {
    throw fetchError(
      422,
      {
        errors: [
          {
            status: '422',
            title: 'Unprocessable Entity',
            detail,
            source: { parameter: field },
          },
        ],
      },
      { 'Content-Type': 'application/vnd.api+json' },
    );
  };
}

const denied = (status: number) => () => {
  throw fetchError(status, {
    errors: [{ status: String(status), title: 'Denied', detail: 'Denied.' }],
  });
};

const mounted: VueWrapper[] = [];

async function mount(
  component: object,
  props: Record<string, unknown> = {},
  slots: Record<string, () => unknown> = {},
) {
  const wrapper = await mountSuspended(component, {
    props,
    slots,
    attachTo: document.body,
  });
  mounted.push(wrapper);
  await flushPromises();
  return wrapper;
}

/** OrganizationUserDetails with the layout's ConfirmDialogHost beside it */
async function mountMember(props: Record<string, unknown> = {}) {
  const host = await mountSuspended(ConfirmDialogHost, {
    attachTo: document.body,
  });
  mounted.push(host);
  return mount(OrganizationUserDetails, { user: 'u-1', ...props });
}

/** Before the scenario puts the endpoints back, which a mounted component would follow */
function unmountFirst() {
  afterEach(() => {
    for (const wrapper of mounted.splice(0)) wrapper.unmount();
  });
}

function buttonNamed(name: string, within: ParentNode = document) {
  const found = [...within.querySelectorAll('button, a')].find(
    (element) => accessibleName(element) === name,
  );
  if (!found) throw new Error(`No button named ${name}`);
  return found as HTMLElement;
}

async function save(wrapper: VueWrapper) {
  wrapper.get<HTMLFormElement>('form').element.requestSubmit();
  await flushPromises();
}

const toasts = () =>
  useToast().toasts.value.map(({ color, label }) => `${color}: ${label}`);

const field = (wrapper: VueWrapper, name: string) =>
  wrapper.get<HTMLInputElement>(`[name="${name}"]`).element;

describe('OrganizationUserDetails on the Academy’s API', () => {
  useScenario(academy);
  unmountFirst();

  it('edits the address, the name, one role and the language, and sends them with PUT', async () => {
    api({
      [`GET ${MEMBER}`]: () => ({ data: member() }),
      [`PUT ${MEMBER}`]: ({ body }) => ({
        data: member({ ...(body as object), name: 'Grace B. Hopper' }),
      }),
    });
    const wrapper = await mountMember();

    expect(
      [...wrapper.element.querySelectorAll('input, select')]
        .filter((control) => (control as HTMLInputElement).type !== 'hidden')
        .map((control) => accessibleName(control)),
    ).toEqual([
      'Email required',
      'First name required',
      'Last name required',
      'Student',
      'Manager',
      'Language required',
    ]);
    expect(wrapper.find('[role="switch"]').exists()).toBe(false);
    await expectNoViolations();

    await wrapper.get('[name="first_name"]').setValue('Grace B.');
    await wrapper.get('input[name="roles"][value="manager"]').setValue(true);
    await wrapper.get('select[name="preferred_locale"]').setValue('en');
    await save(wrapper);

    expect(requests(`PUT ${MEMBER}`)).toEqual([
      {
        method: 'PUT',
        body: {
          email: 'grace@example.com',
          first_name: 'Grace B.',
          last_name: 'Hopper',
          roles: ['manager'],
          preferred_locale: 'en',
        },
      },
    ]);
    expect(toasts()).toEqual(['green: The user was updated.']);
  });

  it('keeps out a part of the name the account never had, and sends a list of roles with multiple-roles', async () => {
    api({
      [`GET ${MEMBER}`]: () => ({ data: member({ last_name: null }) }),
      [`PUT ${MEMBER}`]: () => ({ data: member() }),
    });
    const wrapper = await mountMember({ multipleRoles: true });

    expect(
      wrapper
        .findAll<HTMLInputElement>('input[type="checkbox"]')
        .map((box) => box.element.checked),
    ).toEqual([true, false]);
    await wrapper.get('input[type="checkbox"][value="manager"]').setValue(true);
    await save(wrapper);

    const [sent] = requests(`PUT ${MEMBER}`);
    expect(sent?.body).not.toHaveProperty('last_name');
    expect(sent?.body).toMatchObject({ roles: ['student', 'manager'] });
  });

  it('shows a role it does not offer read-only, and leaves the roles out', async () => {
    api({
      [`GET ${MEMBER}`]: () => ({ data: member({ roles: ['super_admin'] }) }),
      [`PUT ${MEMBER}`]: () => ({ data: member({ roles: ['super_admin'] }) }),
    });
    const wrapper = await mountMember();

    expect(wrapper.find('input[name="roles"]').exists()).toBe(false);
    const list = wrapper.get('.organization-user-form-chips').element;
    expect(accessibleName(list)).toBe('Role');
    expect(description(list)).toBe('This role cannot be changed here.');
    expect(list.textContent).toContain('super_admin');
    await save(wrapper);

    expect(requests(`PUT ${MEMBER}`)[0]?.body).not.toHaveProperty('roles');
  });

  it('shows a 422 on its field and focuses it, the rest in the error box', async () => {
    api({
      [`GET ${MEMBER}`]: () => ({ data: member() }),
      [`PUT ${MEMBER}`]: () => {
        throw fetchError(422, {
          errors: [
            {
              detail: 'This address is taken.',
              source: { parameter: 'email' },
            },
            {
              detail: 'A role is required.',
              source: { parameter: 'roles.0' },
            },
            { detail: 'Try again later.' },
          ],
        });
      },
    });
    const wrapper = await mountMember();

    await save(wrapper);

    const email = field(wrapper, 'email');
    expect(description(email)).toContain('This address is taken.');
    expect(document.activeElement).toBe(email);
    expect(description(wrapper.get('fieldset').element)).toBe(
      'A role is required.',
    );
    expect(wrapper.get('.error-message').text()).toBe('Try again later.');
    expect(toasts()).toEqual([]);
  });

  it('turns the account off with the switch, and back when the API refuses', async () => {
    api({
      [`GET ${MEMBER}`]: () => ({ data: member() }),
      [`PUT ${MEMBER}`]: ({ body }) => {
        if ((body as { is_active: boolean }).is_active === false) {
          return { data: member({ is_active: false }) };
        }
        throw fetchError(500, { message: 'Server error.' });
      },
    });
    const wrapper = await mountMember({ activeSwitch: true });
    const toggle = wrapper.get('[role="switch"]');

    expect(accessibleName(toggle.element)).toBe('Active account');
    expect(toggle.attributes('aria-checked')).toBe('true');
    await toggle.trigger('click');
    await flushPromises();

    expect(requests(`PUT ${MEMBER}`)).toEqual([
      { method: 'PUT', body: { is_active: false } },
    ]);
    expect(toggle.attributes('aria-checked')).toBe('false');

    await toggle.trigger('click');
    await flushPromises();
    expect(toggle.attributes('aria-checked')).toBe('false');
    expect(wrapper.text()).toContain('Server error.');
  });

  it('keeps what was typed in the form and not yet saved when the switch saves', async () => {
    api({
      [`GET ${MEMBER}`]: () => ({ data: member() }),
      [`PUT ${MEMBER}`]: () => ({ data: member({ is_active: false }) }),
    });
    const wrapper = await mountMember({ activeSwitch: true });
    const firstName = wrapper.get('input[name="first_name"]');
    await firstName.setValue('Typed');

    await wrapper.get('[role="switch"]').trigger('click');
    await flushPromises();

    expect(wrapper.get('[role="switch"]').attributes('aria-checked')).toBe(
      'false',
    );
    expect((firstName.element as HTMLInputElement).value).toBe('Typed');
  });

  it('asks before it deletes the account, then sends DELETE, confirms and emits deleted', async () => {
    api({
      [`GET ${MEMBER}`]: () => ({ data: member() }),
      [`DELETE ${MEMBER}`]: () => undefined,
    });
    const wrapper = await mountMember({ deletable: true });

    buttonNamed('Delete user', wrapper.element).click();
    await flushPromises();
    const dialog = document.querySelector('[role="alertdialog"]')!;
    expect(accessibleName(dialog)).toBe('Delete Grace Hopper?');
    expect(description(dialog)).toContain(
      'The account of Grace Hopper is deleted.',
    );
    expect(requests(`DELETE ${MEMBER}`)).toEqual([]);

    buttonNamed('Delete user', dialog).click();
    await flushPromises();

    expect(requests(`DELETE ${MEMBER}`)).toHaveLength(1);
    expect(wrapper.emitted('deleted')?.[0]?.[0]).toMatchObject({ uid: 'u-1' });
    expect(toasts()).toEqual(['green: Grace Hopper was deleted.']);
  });

  it('keeps the delete without a roles prop, also for a member with a role the form does not offer', async () => {
    api({
      [`GET ${MEMBER}`]: () => ({ data: member({ roles: ['teacher'] }) }),
      [`DELETE ${MEMBER}`]: () => undefined,
    });
    const wrapper = await mountMember({ deletable: true });

    expect(wrapper.find('input[name="roles"]').exists()).toBe(false);
    buttonNamed('Delete user', wrapper.element).click();
    await flushPromises();
    buttonNamed(
      'Delete user',
      document.querySelector('[role="alertdialog"]')!,
    ).click();
    await flushPromises();

    expect(requests(`DELETE ${MEMBER}`)).toHaveLength(1);
  });

  it("keeps the dialog open with the API's reason when it refuses the delete", async () => {
    api({
      [`GET ${MEMBER}`]: () => ({ data: member() }),
      [`DELETE ${MEMBER}`]: () => {
        throw fetchError(403, { message: 'You may not delete this user.' });
      },
    });
    const wrapper = await mountMember({ deletable: true });

    buttonNamed('Delete user', wrapper.element).click();
    await flushPromises();
    const dialog = document.querySelector<HTMLDialogElement>(
      '[role="alertdialog"]',
    )!;
    buttonNamed('Delete user', dialog).click();
    await flushPromises();

    expect(dialog.open).toBe(true);
    expect(dialog.textContent).toContain('You may not delete this user.');
    expect(wrapper.emitted('deleted')).toBeUndefined();
  });

  it('says a member it may not see is not allowed (403), and one that is not there is not found (404)', async () => {
    api({ [`GET ${MEMBER}`]: denied(403) });
    const forbidden = await mountMember();
    expect(forbidden.text()).toContain(
      'You do not have permission to manage this user.',
    );

    api({ [`GET ${MEMBER}`]: denied(404) });
    const missing = await mount(OrganizationUserDetails, { user: 'u-1' });
    expect(missing.text()).toContain(
      'This user does not exist, or is not a member of this organization.',
    );
  });

  it('says it is loading, then that the member is not found, in a region that was there empty', async () => {
    const answer = pending();
    api({ [`GET ${MEMBER}`]: answer.handler });
    const wrapper = await mount(OrganizationUserDetails, { user: 'u-1' });
    const status = wrapper.get('[role="status"]');
    expect(status.text()).toBe('');
    await vi.waitFor(() => expect(status.text()).toBe('Loading the user…'));

    answer.fail(fetchError(404, { message: 'Not found.' }));
    await flushPromises();
    expect(status.element.isConnected).toBe(true);
    expect(status.text()).toContain('This user does not exist');
  });

  it('gives the app’s actions and content the member', async () => {
    api({ [`GET ${MEMBER}`]: () => ({ data: member() }) });

    const wrapper = await mount(OrganizationUserDetails, { user: 'u-1' }, {
      actions: ({ member }: { member: OrganizationMember }) =>
        h('button', { type: 'button' }, `Reset MFA of ${member.name}`),
      default: ({ member }: { member: OrganizationMember }) =>
        h('p', `Courses of ${member.email}`),
    } as never);

    expect(wrapper.text()).toContain('Reset MFA of Grace Hopper');
    expect(wrapper.text()).toContain('Courses of grace@example.com');
  });

  it('shows and sends nothing with the endpoint false', async () => {
    useCardanAuthConfig().endpoints.users = false;
    api({});

    const wrapper = await mount(OrganizationUserDetails, { user: 'u-1' });

    expect(wrapper.find('form').exists()).toBe(false);
    expect(requests()).toEqual([]);
  });
});

describe('OrganizationUserDetails on All-Access’s API', () => {
  useScenario(allAccess);
  unmountFirst();

  const ALL_ACCESS_ROLES = ['member', 'manager', 'sales', 'consultant'];

  it('reads the member in {organization}, edits only the name and exactly one role, and removes the membership', async () => {
    useCardanAuthConfig().endpoints.users = ALL_ACCESS_USERS;
    api({
      [`GET ${ALL_ACCESS_MEMBER}`]: () => ({
        data: member({ name: 'Grace Hopper', roles: ['member'] }),
      }),
      [`PATCH ${ALL_ACCESS_MEMBER}`]: ({ body }) => ({
        data: member(body as Partial<OrganizationMember>),
      }),
      [`DELETE ${ALL_ACCESS_MEMBER}`]: () => undefined,
    });
    const wrapper = await mountMember({
      organization: 'org-1',
      fields: ['name', 'roles'],
      roles: ALL_ACCESS_ROLES,
      method: 'PATCH',
      deletable: true,
      removal: 'membership',
      roleInstruction: (role: string) =>
        role === 'manager' ? 'Manages the members' : undefined,
    });

    expect(wrapper.find('[name="email"]').exists()).toBe(false);
    expect(wrapper.find('[name="preferred_locale"]').exists()).toBe(false);
    expect(
      wrapper
        .findAll('input[name="roles"]')
        .map((radio) => accessibleName(radio.element)),
    ).toEqual(['Member', 'Manager', 'Sales', 'Consultant']);
    expect(
      wrapper
        .findAll('input[name="roles"]')
        .map((radio) => description(radio.element)),
    ).toEqual(['', 'Manages the members', '', '']);
    await expectNoViolations();

    await wrapper.get('[name="name"]').setValue('Grace M. Hopper');
    await wrapper.get('input[name="roles"][value="consultant"]').setValue(true);
    await save(wrapper);

    expect(requests(`PATCH ${ALL_ACCESS_MEMBER}`)).toEqual([
      {
        method: 'PATCH',
        body: { name: 'Grace M. Hopper', roles: ['consultant'] },
      },
    ]);

    buttonNamed('Remove from organization', wrapper.element).click();
    await flushPromises();
    const dialog = document.querySelector('[role="alertdialog"]')!;
    expect(accessibleName(dialog)).toBe(
      'Remove Grace M. Hopper from the organization?',
    );
    expect(description(dialog)).toContain('Their account stays.');
    buttonNamed('Remove from organization', dialog).click();
    await flushPromises();

    expect(requests(`DELETE ${ALL_ACCESS_MEMBER}`)).toHaveLength(1);
    expect(toasts()).toContain(
      'green: Grace M. Hopper was removed from the organization.',
    );
  });

  it('offers no removal of an owner to a manager, whose roles the form shows read-only, and keeps the app’s actions', async () => {
    useCardanAuthConfig().endpoints.users = ALL_ACCESS_USERS;
    api({
      [`GET ${ALL_ACCESS_MEMBER}`]: () => ({
        data: member({ name: 'Grace Hopper', roles: ['owner'] }),
      }),
      [`DELETE ${ALL_ACCESS_MEMBER}`]: () => undefined,
    });
    const wrapper = await mount(
      OrganizationUserDetails,
      {
        user: 'u-1',
        organization: 'org-1',
        fields: ['name', 'roles'],
        roles: ALL_ACCESS_ROLES,
        method: 'PATCH',
        deletable: true,
        removal: 'membership',
      },
      { actions: () => h('button', { type: 'button' }, 'Reset MFA') },
    );

    expect(wrapper.find('input[name="roles"]').exists()).toBe(false);
    expect(
      description(wrapper.get('.organization-user-form-chips').element),
    ).toBe('This role cannot be changed here.');
    expect(() =>
      buttonNamed('Remove from organization', wrapper.element),
    ).toThrow();
    buttonNamed('Reset MFA', wrapper.element);

    const details = wrapper.vm as unknown as {
      confirmDelete: () => Promise<boolean>;
    };
    expect(await details.confirmDelete()).toBe(false);
    expect(requests(`DELETE ${ALL_ACCESS_MEMBER}`)).toEqual([]);
  });

  it('shows its refusal of an own role on the roles', async () => {
    useCardanAuthConfig().endpoints.users = ALL_ACCESS_USERS;
    api({
      [`GET ${ALL_ACCESS_MEMBER}`]: () => ({
        data: member({ roles: ['manager'] }),
      }),
      [`PUT ${ALL_ACCESS_MEMBER}`]: refused(
        'roles',
        'Nobody changes their own role.',
      ),
    });
    const wrapper = await mountMember({
      organization: 'org-1',
      fields: ['name', 'roles'],
      roles: ALL_ACCESS_ROLES,
    });

    await wrapper.get('input[name="roles"][value="member"]').setValue(true);
    await save(wrapper);

    expect(description(wrapper.get('fieldset').element)).toBe(
      'Nobody changes their own role.',
    );
    expect(document.activeElement?.getAttribute('name')).toBe('roles');
  });

  it('says a member of another organisation is not found, its 404', async () => {
    useCardanAuthConfig().endpoints.users = ALL_ACCESS_USERS;
    api({ [`GET ${ALL_ACCESS_MEMBER}`]: denied(404) });

    const wrapper = await mountMember({ organization: 'org-1' });

    expect(wrapper.text()).toContain(
      'This user does not exist, or is not a member of this organization.',
    );
  });

  it('sends nothing without the organisation for {organization}', async () => {
    useCardanAuthConfig().endpoints.users = ALL_ACCESS_USERS;
    api({});

    const wrapper = await mount(OrganizationUserDetails, { user: 'u-1' });

    expect(wrapper.find('div').exists()).toBe(false);
    expect(requests()).toEqual([]);
  });
});

const IDENTITY: Routes = {
  'GET /api/v1/profile': () => useSanctumAuth().user.value,
};

function settings(
  fields: Partial<OrganizationSettings> = {},
): OrganizationSettings {
  return {
    uid: 'org-1',
    name: 'Toegankelijk BV',
    default_locale: null,
    mfa_required: false,
    anonymize_student_profiles_when_idle: false,
    ...fields,
  };
}

describe('OrganizationSettingsForm', () => {
  useScenario(academy);
  unmountFirst();

  it('saves the changed language and required multi-factor authentication with PATCH, then loads the user again', async () => {
    signIn(academy.user({ organization_uid: 'org-1' }));
    api({
      ...IDENTITY,
      [`GET ${ORGANIZATION}`]: () => ({ data: settings() }),
      [`PATCH ${ORGANIZATION}`]: ({ body }) => ({
        data: settings(body as Partial<OrganizationSettings>),
      }),
    });
    const wrapper = await mount(OrganizationSettingsForm, {
      organization: 'org-1',
    });

    expect(accessibleName(field(wrapper, 'default_locale'))).toBe(
      'Default language',
    );
    const toggle = wrapper.get('[role="switch"]');
    expect(accessibleName(toggle.element)).toBe(
      'Require multi-factor authentication',
    );
    expect(wrapper.text()).not.toContain('Anonymize');
    await expectNoViolations();

    await wrapper.get('select[name="default_locale"]').setValue('en');
    await toggle.trigger('click');
    const identityLoads = requests('GET /api/v1/profile').length;
    await save(wrapper);

    expect(requests(`PATCH ${ORGANIZATION}`)).toEqual([
      { method: 'PATCH', body: { default_locale: 'en', mfa_required: true } },
    ]);
    expect(requests('GET /api/v1/profile').length).toBe(identityLoads + 1);
    expect(toasts()).toEqual(['green: The organization settings were saved.']);
    expect(wrapper.emitted('loaded')?.at(-1)?.[0]).toMatchObject({
      default_locale: 'en',
      mfa_required: true,
    });
  });

  it('shows what was saved elsewhere once refreshed, without the error of an earlier save', async () => {
    let saved = settings();
    api({
      [`GET ${ORGANIZATION}`]: () => ({ data: saved }),
      [`PATCH ${ORGANIZATION}`]: refused(
        'default_locale',
        'This language is not offered.',
      ),
    });
    const wrapper = await mount(OrganizationSettingsForm, {
      organization: 'org-1',
    });
    const select = () =>
      wrapper.get<HTMLSelectElement>('select[name="default_locale"]').element;
    expect(select().value).toBe('');
    await wrapper.get('select[name="default_locale"]').setValue('nl');
    await save(wrapper);
    expect(wrapper.text()).toContain('This language is not offered.');

    saved = settings({ default_locale: 'en' });
    await (wrapper.vm as unknown as { refresh: () => Promise<void> }).refresh();
    await flushPromises();

    expect(select().value).toBe('en');
    expect(wrapper.text()).not.toContain('This language is not offered.');
  });

  it('offers the Academy’s anonymization, and sends only what changed', async () => {
    api({
      [`GET ${ORGANIZATION}`]: () => ({
        data: settings({ mfa_required: true }),
      }),
      [`PATCH ${ORGANIZATION}`]: ({ body }) => ({
        data: settings(body as Partial<OrganizationSettings>),
      }),
    });
    const wrapper = await mount(OrganizationSettingsForm, {
      organization: 'org-1',
      fields: ['anonymize_student_profiles_when_idle'],
    });

    expect(wrapper.find('select').exists()).toBe(false);
    const toggle = wrapper.get('[role="switch"]');
    expect(accessibleName(toggle.element)).toBe(
      'Anonymize idle student profiles',
    );
    await toggle.trigger('click');
    await save(wrapper);

    expect(requests(`PATCH ${ORGANIZATION}`)).toEqual([
      {
        method: 'PATCH',
        body: { anonymize_student_profiles_when_idle: true },
      },
    ]);
  });

  it('sends nothing when nothing changed', async () => {
    api({ [`GET ${ORGANIZATION}`]: () => ({ data: settings() }) });
    const wrapper = await mount(OrganizationSettingsForm, {
      organization: 'org-1',
    });

    await save(wrapper);

    expect(requests()).toEqual([`GET ${ORGANIZATION}`]);
  });

  it('says it is loading, then that the organisation is not found, in a region that was there empty', async () => {
    const answer = pending();
    api({ [`GET ${ORGANIZATION}`]: answer.handler });
    const wrapper = await mount(OrganizationSettingsForm, {
      organization: 'org-1',
    });
    const status = wrapper.get('[role="status"]');
    expect(status.text()).toBe('');
    await vi.waitFor(() =>
      expect(status.text()).toBe("Loading your organization's settings…"),
    );

    answer.fail(fetchError(404, { message: 'Not found.' }));
    await flushPromises();
    expect(status.element.isConnected).toBe(true);
    expect(status.text()).toContain('This organization does not exist');
  });

  it('says an organisation it may not change is not allowed (the Academy’s 403)', async () => {
    api({ [`GET ${ORGANIZATION}`]: denied(403) });

    const wrapper = await mount(OrganizationSettingsForm, {
      organization: 'org-1',
    });

    expect(wrapper.text()).toContain(
      'You do not have permission to change the settings of this organization.',
    );
  });

  it('shows and sends nothing with the endpoint false, or without the organisation', async () => {
    api({});
    const without = await mount(OrganizationSettingsForm);
    expect(without.find('form').exists()).toBe(false);

    useCardanAuthConfig().endpoints.organization = false;
    const off = await mount(OrganizationSettingsForm, {
      organization: 'org-1',
    });
    expect(off.find('form').exists()).toBe(false);
    expect(requests()).toEqual([]);
  });
});

describe('OrganizationSettingsForm on All-Access’s API', () => {
  useScenario(allAccess);
  unmountFirst();

  it('shows the refusal of required multi-factor authentication at a partner at the switch', async () => {
    signIn(allAccess.user({ organization_uid: 'org-1' }));
    api({
      [`GET ${ORGANIZATION}`]: () => ({ data: settings() }),
      [`PATCH ${ORGANIZATION}`]: refused(
        'mfa_required',
        'A partner organisation always requires multi-factor authentication.',
      ),
    });
    const wrapper = await mount(OrganizationSettingsForm, {
      organization: 'org-1',
    });
    const toggle = wrapper.get('[role="switch"]');

    await toggle.trigger('click');
    await save(wrapper);

    expect(description(toggle.element)).toContain(
      'A partner organisation always requires multi-factor authentication.',
    );
    expect(document.activeElement).toBe(toggle.element);
    expect(wrapper.find('.error-message').exists()).toBe(false);
    await expectNoViolations();
  });

  it('disables a locked switch, and has no save button with every field locked', async () => {
    api({
      [`GET ${ORGANIZATION}`]: () => ({
        data: settings({ mfa_required: true }),
      }),
    });
    const wrapper = await mount(OrganizationSettingsForm, {
      organization: 'org-1',
      fields: ['mfa_required'],
      locked: ['mfa_required'],
    });

    const toggle = wrapper.get('[role="switch"]');
    expect(toggle.attributes('aria-checked')).toBe('true');
    expect(toggle.attributes('disabled')).toBeDefined();
    expect(wrapper.find('button[type="submit"]').exists()).toBe(false);
    await expectNoViolations();
  });

  it('says an organisation out of reach is not found, its 404', async () => {
    api({ [`GET ${ORGANIZATION}`]: denied(404) });

    const wrapper = await mount(OrganizationSettingsForm, {
      organization: 'org-1',
    });

    expect(wrapper.text()).toContain(
      'This organization does not exist, or you cannot open it.',
    );
  });
});
