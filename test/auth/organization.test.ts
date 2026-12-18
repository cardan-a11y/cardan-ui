import { afterEach, describe, it, expect, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { useCardanAuthConfig, useDialog, useToast } from '#imports';
import {
  OrganizationInvitationsTable,
  OrganizationInviteDialog,
  OrganizationUsersTable,
} from '#components';
import { accessibleName, description, expectNoViolations } from '../a11y';
import { addRoutes, fakePopover } from '../dom';
import { api, requests, type Routes } from '../api';
import { fetchError } from '../fetch';
import { pending, signIn, useScenario } from './fortify';
import { academy } from './scenarios';

/**
 * The organisation's members, its invitations and the invite dialog, on the
 * Academy's endpoints and on All-Access's with `{organization}` in the path.
 */

const USERS = 'GET /api/v1/users';
const INVITATIONS = 'GET /api/v1/me/organization/invitations';
const INVITE = 'POST /api/v1/me/organization/invitations';

function member(fields: Partial<OrganizationMember> = {}): OrganizationMember {
  return {
    uid: 'ada',
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    roles: ['manager'],
    ...fields,
  };
}

function invitation(fields: Partial<MemberInvitation> = {}): MemberInvitation {
  return {
    id: 'inv-1',
    email: 'grace@example.com',
    role: 'student',
    status: 'open',
    invited_by_name: 'Ada Lovelace',
    expires_at: '2026-12-31T12:00:00Z',
    ...fields,
  };
}

/** A page of a Laravel API's paged list */
function paged<T>(data: T[], { page = 1, lastPage = 1, total = 0 } = {}) {
  return {
    data,
    meta: {
      current_page: page,
      from: data.length ? 1 : null,
      last_page: lastPage,
      links: [],
      path: '/',
      per_page: 10,
      to: data.length || null,
      total: total || data.length,
    } satisfies PaginationMeta,
  };
}

const mounted: VueWrapper[] = [];

async function mount(component: object, props: Record<string, unknown> = {}) {
  const wrapper = await mountSuspended(component, {
    props,
    attachTo: document.body,
  });
  mounted.push(wrapper);
  await flushPromises();
  return wrapper;
}

/** Before the scenario puts the endpoints back, which a mounted table would follow */
function unmountFirst() {
  afterEach(() => {
    for (const wrapper of mounted.splice(0)) wrapper.unmount();
  });
}

const rowTexts = (wrapper: VueWrapper) =>
  wrapper.findAll('tbody tr').map((row) =>
    row
      .findAll('th, td')
      .map((cell) => accessibleName(cell.element))
      .join(' | '),
  );

const headers = (wrapper: VueWrapper) =>
  wrapper.findAll('thead th').map((cell) => cell.text());

function buttonNamed(wrapper: VueWrapper, name: string) {
  const found = wrapper
    .findAll('button, a')
    .find((element) => accessibleName(element.element) === name);
  if (!found) throw new Error(`No button named ${name}`);
  return found;
}

/** Opens the first row's Actions menu as the browser does (happy-dom has no Popover API) */
async function openMenu(wrapper: VueWrapper) {
  const trigger = buttonNamed(wrapper, 'Actions');
  const content = document.getElementById(
    trigger.attributes('popovertarget')!,
  )!;
  await fakePopover(content).show();
  return content;
}

/** An open invitation's action, through its row's Actions menu */
async function fromMenu(wrapper: VueWrapper, action: string) {
  await openMenu(wrapper);
  await buttonNamed(wrapper, action).trigger('click');
}

const busy = (wrapper: VueWrapper) =>
  wrapper.get('table').attributes('aria-busy') === 'true';

const toasts = () =>
  useToast().toasts.value.map(({ color, label }) => `${color}: ${label}`);

describe('OrganizationUsersTable', () => {
  useScenario(academy);
  unmountFirst();
  addRoutes('/users/:uid');

  it('names the members with their role, language, multi-factor authentication, status and link', async () => {
    api({
      [USERS]: () =>
        paged([
          member({
            preferred_locale: 'nl',
            mfa_enabled: true,
            mfa_required: true,
            is_active: true,
          }),
          member({
            uid: 'grace',
            name: 'Grace Hopper',
            email: 'grace@example.com',
            roles: undefined,
            role: 'student',
            preferred_locale: 'en',
            mfa_enabled: false,
            mfa_required: true,
            is_active: false,
          }),
          member({
            uid: 'alan',
            name: 'Alan Turing',
            email: 'alan@example.com',
            roles: ['consultant'],
            mfa_enabled: true,
            mfa_required: false,
          }),
          member({
            uid: 'edsger',
            name: null,
            email: 'edsger@example.com',
            roles: ['partner_admin'],
            mfa_enabled: false,
          }),
        ]),
    });

    const wrapper = await mount(OrganizationUsersTable, {
      showMfa: true,
      showStatus: true,
      showLanguage: true,
      userTo: (user: OrganizationMember) => `/users/${user.uid}`,
    });

    expect(requests(USERS)).toEqual([{ query: { page: 1, per_page: 10 } }]);
    expect(accessibleName(wrapper.get('table').element)).toBe('Users');
    expect(headers(wrapper)).toEqual([
      'Name',
      'Email address',
      'Role',
      'Language',
      'Multi-factor authentication',
      'Status',
      'Actions',
    ]);
    expect(rowTexts(wrapper)).toEqual([
      'Ada Lovelace | ada@example.com | Manager | Nederlands | On, required | Active | Show Ada Lovelace',
      'Grace Hopper | grace@example.com | Student | English | Required, not set up | Inactive | Show Grace Hopper',
      'Alan Turing | alan@example.com | Consultant |  | On | Active | Show Alan Turing',
      // A role the layer does not name shows as it is
      'edsger@example.com | edsger@example.com | partner_admin |  | Off | Active | Show edsger@example.com',
    ]);
    expect(wrapper.find('tbody [lang="nl"]').text()).toBe('Nederlands');
    expect(buttonNamed(wrapper, 'Show Grace Hopper').attributes('href')).toBe(
      '/users/grace',
    );
    await expectNoViolations();
  });

  it("shows a member's photo before the name, or else the initials, both hidden from a screen reader", async () => {
    api({
      [USERS]: () =>
        paged([
          member({ avatar_url: 'https://example.com/ada.jpg' }),
          member({ uid: 'grace', name: 'Grace Brewster Hopper' }),
          member({ uid: 'edsger', name: null, email: 'edsger@example.com' }),
        ]),
    });

    const wrapper = await mount(OrganizationUsersTable);
    const avatars = wrapper.findAll('tbody th [aria-hidden="true"]');

    expect(avatars).toHaveLength(3);
    expect(avatars[0]!.get('img').attributes('src')).toBe(
      'https://example.com/ada.jpg',
    );
    expect(avatars.slice(1).map((avatar) => avatar.text())).toEqual([
      'GH',
      'e',
    ]);
    expect(rowTexts(wrapper)[1]).toBe(
      'Grace Brewster Hopper | ada@example.com | Manager',
    );
  });

  it('shows name, address and role only by default, an app’s role labels and its chips in the status cell', async () => {
    api({ [USERS]: () => paged([member({ roles: ['sales'] })]) });

    const wrapper = await mountSuspended(OrganizationUsersTable, {
      props: {
        roleLabel: (role: string) =>
          role === 'sales' ? 'Partner sales' : undefined,
      },
      slots: { status: () => h('span', 'Access ending') },
      attachTo: document.body,
    });
    await flushPromises();

    expect(headers(wrapper)).toEqual([
      'Name',
      'Email address',
      'Role',
      'Status',
    ]);
    expect(rowTexts(wrapper)).toEqual([
      'Ada Lovelace | ada@example.com | Partner sales | Access ending',
    ]);
  });

  it('searches by name once typing pauses, from page 1, and says how many it found', async () => {
    api({
      [USERS]: ({ query }) =>
        query?.['filter[name]']
          ? paged([member()])
          : paged([member()], { page: Number(query?.page), lastPage: 3 }),
    });
    const wrapper = await mount(OrganizationUsersTable);

    await buttonNamed(wrapper, 'Next page').trigger('click');
    await flushPromises();
    expect(requests(USERS).at(-1)?.query).toEqual({ page: 2, per_page: 10 });

    await wrapper.get('input[type="search"]').setValue('ada');
    expect(accessibleName(wrapper.get('input[type="search"]').element)).toBe(
      'Search by name',
    );
    await vi.waitFor(() => expect(requests(USERS)).toHaveLength(3), {
      timeout: 2000,
    });
    await flushPromises();

    expect(requests(USERS).at(-1)?.query).toEqual({
      page: 1,
      per_page: 10,
      'filter[name]': 'ada',
    });
    expect(wrapper.get('[role="status"]').text()).toBe('One user found');
  });

  it('searches at once on Enter, and says so when nobody matches', async () => {
    api({
      [USERS]: ({ query }) =>
        query?.['filter[name]'] ? paged([]) : paged([member()]),
    });
    const wrapper = await mount(OrganizationUsersTable);

    await wrapper.get('input[type="search"]').setValue('zed');
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(requests(USERS)).toHaveLength(2);
    expect(wrapper.get('[role="status"]').text()).toBe('No users found');
    expect(wrapper.text()).toContain('No users match “zed”.');
    expect(wrapper.find('table').exists()).toBe(false);
  });

  it('pages as the answer’s meta says', async () => {
    api({
      [USERS]: ({ query }) =>
        paged([member({ name: `Page ${query?.page}` })], {
          page: Number(query?.page),
          lastPage: 2,
          total: 11,
        }),
    });
    const wrapper = await mount(OrganizationUsersTable);

    expect(wrapper.text()).toContain('page 1 of 2');
    expect(buttonNamed(wrapper, 'Last page').attributes('disabled')).toBe(
      undefined,
    );

    await buttonNamed(wrapper, 'Next page').trigger('click');
    await flushPromises();

    expect(requests(USERS).at(-1)?.query).toEqual({ page: 2, per_page: 10 });
    expect(rowTexts(wrapper)[0]).toMatch(/^Page 2 /);
    expect(wrapper.text()).toContain('page 2 of 2');
    expect(
      buttonNamed(wrapper, 'Next page').attributes('disabled'),
    ).toBeDefined();

    await wrapper.get('select').setValue('20');
    await flushPromises();
    expect(requests(USERS).at(-1)?.query).toEqual({ page: 1, per_page: 20 });
  });

  it('shows placeholder rows only until the first answer, and keeps the rows while a later page loads', async () => {
    const first = pending(paged([member()], { lastPage: 2 }));
    const second = pending(
      paged([member({ name: 'Grace Hopper' })], { page: 2, lastPage: 2 }),
    );
    const answers = [first, second];
    api({ [USERS]: () => answers.shift()!.handler(undefined) });

    const wrapper = await mount(OrganizationUsersTable);
    expect(busy(wrapper)).toBe(true);
    expect(rowTexts(wrapper).every((row) => !row.replace(/[\s|]/g, ''))).toBe(
      true,
    );

    first.answer();
    await flushPromises();
    expect(busy(wrapper)).toBe(false);
    expect(rowTexts(wrapper)).toEqual([
      'Ada Lovelace | ada@example.com | Manager',
    ]);

    await buttonNamed(wrapper, 'Next page').trigger('click');
    await flushPromises();
    expect(busy(wrapper)).toBe(true);
    expect(rowTexts(wrapper)).toEqual([
      'Ada Lovelace | ada@example.com | Manager',
    ]);

    second.answer();
    await flushPromises();
    expect(busy(wrapper)).toBe(false);
    expect(rowTexts(wrapper)).toEqual([
      'Grace Hopper | ada@example.com | Manager',
    ]);
  });

  it('fills {organization} in the endpoint from its prop, and sends nothing without it', async () => {
    useCardanAuthConfig().endpoints.users =
      '/api/v1/organizations/{organization}/users';
    api({
      'GET /api/v1/organizations/org%201/users': () => paged([member()]),
    });

    const without = await mount(OrganizationUsersTable);
    expect(without.find('table').exists()).toBe(false);

    await mount(OrganizationUsersTable, { organization: 'org 1' });
    expect(requests()).toEqual(['GET /api/v1/organizations/org%201/users']);
  });

  it('shows and sends nothing with the endpoint false', async () => {
    useCardanAuthConfig().endpoints.users = false;
    api({});

    const wrapper = await mount(OrganizationUsersTable, { organization: 'x' });

    expect(wrapper.find('table').exists()).toBe(false);
    expect(requests()).toEqual([]);
  });
});

describe('OrganizationInvitationsTable', () => {
  useScenario(academy);
  unmountFirst();

  it('names each invitation, filters on its status and offers the open one’s actions', async () => {
    api({
      [INVITATIONS]: () =>
        paged([
          invitation(),
          invitation({
            id: 'inv-2',
            email: 'alan@example.com',
            role: 'manager',
            status: 'expired',
          }),
        ]),
    });

    const wrapper = await mount(OrganizationInvitationsTable, {
      status: 'open,expired',
    });

    expect(requests(INVITATIONS)).toEqual([
      { query: { page: 1, per_page: 10, 'filter[status]': 'open,expired' } },
    ]);
    expect(accessibleName(wrapper.get('table').element)).toBe('Invitations');
    expect(headers(wrapper)).toEqual([
      'Email address',
      'Role',
      'Invited by',
      'Expires',
      'Status',
      'Actions',
    ]);
    expect(rowTexts(wrapper)).toEqual([
      'grace@example.com | Student | Ada Lovelace | 31 December 2026 | Invited | Actions Send again Withdraw',
      'alan@example.com | Manager | Ada Lovelace | 31 December 2026 | Expired | ',
    ]);
    expect(wrapper.find('time').attributes('datetime')).toBeTruthy();
    const menu = buttonNamed(wrapper, 'Actions');
    expect(description(menu.element)).toBe('grace@example.com');
    const content = await openMenu(wrapper);
    expect(
      [...content.querySelectorAll('button')].map((item) =>
        accessibleName(item),
      ),
    ).toEqual(['Send again', 'Withdraw']);
    await expectNoViolations();
  });

  it('says when there are no open invitations', async () => {
    api({ [INVITATIONS]: () => paged([]) });

    const wrapper = await mount(OrganizationInvitationsTable, {
      status: 'open',
    });

    expect(wrapper.text()).toContain('There are no open invitations.');
    expect(wrapper.find('table').exists()).toBe(false);
  });

  it.each([
    {
      action: 'Send again',
      route: 'POST /api/v1/me/organization/invitations/inv-1/resend',
      toast: 'green: The invitation to grace@example.com was sent again.',
    },
    {
      action: 'Withdraw',
      route: 'DELETE /api/v1/me/organization/invitations/inv-1',
      toast: 'green: The invitation to grace@example.com was withdrawn.',
    },
  ])(
    '$action: sends $route, confirms in a toast, says it changed and loads again',
    async ({ action, route, toast }) => {
      api({
        [INVITATIONS]: () => paged([invitation()]),
        [route]: () => ({ data: invitation() }),
      });
      const wrapper = await mount(OrganizationInvitationsTable);

      await fromMenu(wrapper, action);
      await flushPromises();

      expect(requests(route)).toHaveLength(1);
      expect(toasts()).toEqual([toast]);
      expect(wrapper.emitted('changed')).toEqual([
        [action === 'Withdraw' ? 'revoke' : 'resend', invitation()],
      ]);
      expect(requests(INVITATIONS)).toHaveLength(2);
    },
  );

  it('says in a toast why the API refused', async () => {
    api({
      [INVITATIONS]: () => paged([invitation()]),
      'POST /api/v1/me/organization/invitations/inv-1/resend': () => {
        throw fetchError(409, {
          message: 'Only an open invitation can be sent again.',
        });
      },
    });
    const wrapper = await mount(OrganizationInvitationsTable);

    await fromMenu(wrapper, 'Send again');
    await flushPromises();

    expect(toasts()).toEqual([
      'red: Only an open invitation can be sent again.',
    ]);
    expect(wrapper.emitted('changed')).toBeUndefined();
    expect(requests(INVITATIONS)).toHaveLength(1);
  });

  it('names its pagination after the table, so two tables on a page are two landmarks', async () => {
    api({ [INVITATIONS]: () => paged([invitation()]) });

    const named = await mount(OrganizationInvitationsTable, {
      label: 'Open invitations',
    });
    expect(accessibleName(named.get('nav.pagination-nav').element)).toBe(
      'Pagination of Open invitations',
    );
    named.unmount();

    const wrapper = await mount(OrganizationInvitationsTable);
    expect(accessibleName(wrapper.get('nav.pagination-nav').element)).toBe(
      'Pagination of Invitations',
    );
  });

  it('fills {organization} in the action’s path from its prop', async () => {
    useCardanAuthConfig().endpoints.invitations =
      '/api/v1/organizations/{organization}/invitations';
    const route = 'DELETE /api/v1/organizations/org-1/invitations/inv-1';
    api({
      'GET /api/v1/organizations/org-1/invitations': () =>
        paged([invitation()]),
      [route]: () => ({ data: invitation({ status: 'revoked' }) }),
    });
    const wrapper = await mount(OrganizationInvitationsTable, {
      organization: 'org-1',
    });

    await fromMenu(wrapper, 'Withdraw');
    await flushPromises();

    expect(requests(route)).toHaveLength(1);
  });
});

/** The dialog with the table beside it, as a page has them */
const InvitePage = defineComponent({
  props: {
    organization: { type: String, default: undefined },
    roleInstruction: { type: Function, default: undefined },
  },
  emits: ['invited'],
  setup(props, { emit }) {
    return () => [
      h(OrganizationInvitationsTable, { organization: props.organization }),
      h(OrganizationInviteDialog, {
        organization: props.organization,
        roleInstruction: props.roleInstruction as
          ((role: string) => string | undefined) | undefined,
        onInvited: (invited: MemberInvitation[]) => emit('invited', invited),
      }),
    ];
  },
});

async function openInvite(routes: Routes, props: Record<string, unknown> = {}) {
  signIn(academy.user());
  api({ [INVITATIONS]: () => paged([]), ...routes });
  const wrapper = await mount(InvitePage, props);
  useDialog('auth:organization-invite').open();
  await flushPromises();
  return wrapper;
}

const inviteDialog = () =>
  document.querySelector<HTMLDialogElement>(
    'dialog.organization-invite-dialog',
  );

async function fill(wrapper: VueWrapper, emails: string) {
  await wrapper.get('textarea[name="emails"]').setValue(emails);
}

async function send(wrapper: VueWrapper) {
  wrapper.get<HTMLFormElement>('dialog form').element.requestSubmit();
  await flushPromises();
}

describe('OrganizationInviteDialog', () => {
  useScenario(academy);
  unmountFirst();

  it('asks for the addresses, the role and the language', async () => {
    const wrapper = await openInvite({});

    expect(inviteDialog()?.open).toBe(true);
    expect(accessibleName(inviteDialog()!)).toBe('Invite users');
    const emails = wrapper.get('textarea[name="emails"]').element;
    expect(accessibleName(emails)).toBe('Email addresses required');
    expect(description(emails)).toBe(
      'Separate the addresses with a comma, a space or a new line. Up to 50 at a time.',
    );
    expect(
      wrapper
        .findAll('input[name="role"]')
        .map((radio) => accessibleName(radio.element)),
    ).toEqual(['Student', 'Manager']);
    expect(
      wrapper
        .findAll('select[name="locale"] option')
        .map((option) => option.text()),
    ).toEqual(['Nederlands', 'English']);
    await expectNoViolations();
  });

  it('has Cancel and Send invitations in the dialog’s button row, the one submitting the form and Cancel closing', async () => {
    const wrapper = await openInvite({
      [INVITE]: () => ({ data: [invitation()], meta: { refused: [] } }),
    });

    const row = inviteDialog()!.querySelector('.dialog-buttons')!;
    expect(
      [...row.querySelectorAll('button')].map((button) =>
        accessibleName(button),
      ),
    ).toEqual(['Cancel', 'Send invitations']);
    const sendButton = buttonNamed(wrapper, 'Send invitations').element;
    const form = wrapper.get<HTMLFormElement>('dialog form').element;
    expect(form.contains(sendButton)).toBe(false);
    expect((sendButton as HTMLButtonElement).form).toBe(form);
    expect(sendButton.getAttribute('type')).toBe('submit');

    await buttonNamed(wrapper, 'Cancel').trigger('click');
    await vi.waitFor(() => expect(inviteDialog()?.open).toBe(false));
    expect(requests(INVITE)).toEqual([]);
  });

  it('describes each role by its role-instruction, and none without one', async () => {
    const wrapper = await openInvite(
      {},
      {
        roleInstruction: (role: string) =>
          role === 'manager' ? 'Manages the members' : undefined,
      },
    );

    const radios = wrapper.findAll('input[name="role"]');
    expect(radios.map((radio) => description(radio.element))).toEqual([
      '',
      'Manages the members',
    ]);
    expect(wrapper.text()).toContain('Manages the members');
    await expectNoViolations();
  });

  it('sends { emails, role, locale }, closes, confirms and the table loads again', async () => {
    const wrapper = await openInvite({
      [INVITE]: ({ body }) => ({
        data: (body as { emails: string[] }).emails.map((email, index) =>
          invitation({ id: `new-${index}`, email }),
        ),
        meta: { refused: [] },
      }),
    });

    await fill(
      wrapper,
      'grace@example.com, alan@example.com\nGRACE@example.com  edsger@example.com',
    );
    await wrapper.get('input[name="role"][value="manager"]').setValue(true);
    await wrapper.get('select[name="locale"]').setValue('nl');
    await send(wrapper);

    expect(requests(INVITE)).toEqual([
      {
        method: 'POST',
        body: {
          emails: [
            'grace@example.com',
            'alan@example.com',
            'edsger@example.com',
          ],
          role: 'manager',
          locale: 'nl',
        },
      },
    ]);
    await vi.waitFor(() => expect(inviteDialog()?.open).toBe(false));
    expect(toasts()).toEqual(['green: 3 invitations were sent.']);
    expect(wrapper.emitted('invited')?.[0]?.[0]).toHaveLength(3);
    expect(requests(INVITATIONS)).toHaveLength(2);
  });

  it('keeps the refused addresses in the field, each with its reason, and stays open', async () => {
    const wrapper = await openInvite({
      [INVITE]: () => ({
        data: [invitation()],
        meta: {
          refused: [
            {
              index: 1,
              email: 'ada@example.com',
              detail: 'This person is already a member.',
            },
          ],
        },
      }),
    });

    await fill(wrapper, 'grace@example.com ada@example.com');
    await send(wrapper);

    expect(inviteDialog()?.open).toBe(true);
    expect(
      (wrapper.get('textarea[name="emails"]').element as HTMLTextAreaElement)
        .value,
    ).toBe('ada@example.com');
    const refused = wrapper.get('.organization-invite-refused');
    expect(refused.text()).toContain('One invitation was sent.');
    expect(refused.findAll('li').map((item) => item.text())).toEqual([
      'ada@example.com: This person is already a member.',
    ]);
    expect(toasts()).toEqual([]);
    expect(wrapper.emitted('invited')).toHaveLength(1);
    await expectNoViolations();
  });

  it('shows a 422 on emails.<n> on the field, with its address', async () => {
    const wrapper = await openInvite({
      [INVITE]: () => {
        throw fetchError(
          422,
          {
            errors: [
              {
                status: '422',
                title: 'Unprocessable Entity',
                detail: 'This address cannot be invited.',
                source: { parameter: 'emails.0' },
              },
            ],
          },
          { 'Content-Type': 'application/vnd.api+json' },
        );
      },
    });

    await fill(wrapper, 'refused@example.com');
    await send(wrapper);

    const emails = wrapper.get('textarea[name="emails"]').element;
    expect(description(emails)).toContain(
      'refused@example.com: This address cannot be invited.',
    );
    expect(inviteDialog()?.open).toBe(true);
    expect(toasts()).toEqual([]);
  });

  it('sends nothing for an address that is not one, or more than 50', async () => {
    const wrapper = await openInvite({});

    await fill(wrapper, 'grace@example.com, grace');
    await send(wrapper);
    expect(
      description(wrapper.get('textarea[name="emails"]').element),
    ).toContain('Not a valid email address: grace');

    await fill(
      wrapper,
      Array.from({ length: 51 }, (_, i) => `user${i}@example.com`).join(' '),
    );
    await send(wrapper);
    expect(
      description(wrapper.get('textarea[name="emails"]').element),
    ).toContain('Enter at most 50 addresses at a time; there are 51.');
    expect(requests(INVITE)).toEqual([]);
  });

  it('fills {organization} from its prop', async () => {
    useCardanAuthConfig().endpoints.invitations =
      '/api/v1/organizations/{organization}/invitations';
    const route = 'POST /api/v1/organizations/org-1/invitations';
    const wrapper = await openInvite(
      {
        'GET /api/v1/organizations/org-1/invitations': () => paged([]),
        [route]: () => ({ data: [invitation()], meta: { refused: [] } }),
      },
      { organization: 'org-1' },
    );

    await fill(wrapper, 'grace@example.com');
    await send(wrapper);

    expect(requests(route)).toHaveLength(1);
  });

  it('is not there with the endpoint false', async () => {
    useCardanAuthConfig().endpoints.invitations = false;
    api({});

    await mount(OrganizationInviteDialog);

    expect(inviteDialog()).toBeNull();
    expect(requests()).toEqual([]);
  });
});
