import { afterEach, describe, it, expect, vi } from 'vitest';
import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { useCardanAuthConfig, useNuxtApp, useRouter } from '#imports';
import { OrganizationInvitationAccept } from '#components';
import { accessibleName, description, expectNoViolations } from '../a11y';
import { addRoutes } from '../dom';
import { api, client, requests, type Routes } from '../api';
import { fetchError } from '../fetch';
import { signIn, useScenario } from './fortify';
import { academy, allAccess } from './scenarios';

/**
 * Accepting an invitation without signing in, on the Academy's API and on
 * All-Access's: the token in the body only, and each API's outcomes.
 */

const VERIFY = 'POST /api/v1/public/invitations/inv-1/verify';
const ACCEPT = 'POST /api/v1/public/invitations/inv-1/accept';

function invitation(fields: Partial<PublicInvitation> = {}): PublicInvitation {
  return {
    organization_name: 'Toegankelijk BV',
    email: 'ada@example.com',
    role: 'student',
    locale: 'en',
    expires_at: '2026-12-31T00:00:00Z',
    requires_account_details: false,
    ...fields,
  };
}

function accepted(outcome: string) {
  return () => ({
    data: {
      outcome,
      email: 'ada@example.com',
      organization_name: 'Toegankelijk BV',
      message: 'The API’s own sentence.',
      login_url: 'https://example.com/login',
    },
  });
}

/** A JSON:API refusal with its `code`, as both APIs answer a 404 and a 409 */
function refusedWith(status: number, code: string) {
  return () => {
    throw fetchError(
      status,
      {
        errors: [
          {
            status: String(status),
            title: 'Conflict',
            code,
            detail: `The API’s ${code}.`,
          },
        ],
      },
      { 'Content-Type': 'application/vnd.api+json' },
    );
  };
}

const POLICY: Routes = {
  'GET /api/v1/password-policy': () => ({
    data: { min_length: 12, max_length: 128 },
  }),
};

const mounted: VueWrapper[] = [];

async function mount(routes: Routes, props: Record<string, unknown> = {}) {
  api({ ...POLICY, ...routes });
  const wrapper = await mountSuspended(OrganizationInvitationAccept, {
    props: { invitation: 'inv-1', token: 'secret-token', ...props },
    attachTo: document.body,
  });
  mounted.push(wrapper);
  await flushPromises();
  return wrapper;
}

function unmountFirst() {
  afterEach(async () => {
    for (const wrapper of mounted.splice(0)) wrapper.unmount();
    await useNuxtApp().$i18n.setLocale('en');
  });
}

async function submit(wrapper: VueWrapper) {
  wrapper.get<HTMLFormElement>('form').element.requestSubmit();
  await flushPromises();
}

async function fillAccount(wrapper: VueWrapper, names: Record<string, string>) {
  for (const [name, value] of Object.entries(names)) {
    await wrapper.get(`input[name="${name}"]`).setValue(value);
  }
  await wrapper.get('input[name="password"]').setValue('correct horse battery');
  await wrapper
    .get('input[name="password_confirmation"]')
    .setValue('correct horse battery');
}

const heading = (wrapper: VueWrapper) => wrapper.get('h1').text();

describe('OrganizationInvitationAccept on the Academy’s API', () => {
  useScenario(academy);
  unmountFirst();
  addRoutes('/invitations/:invitation');

  it('takes the token out of the address, keeping the rest, and sends it in the body only', async () => {
    api({ ...POLICY, [VERIFY]: () => ({ data: invitation() }) });
    const wrapper = await mountSuspended(OrganizationInvitationAccept, {
      props: { invitation: 'inv-1' },
      route: '/invitations/inv-1?ref=mail#token=from-the-mail',
      attachTo: document.body,
    });
    mounted.push(wrapper);
    await flushPromises();

    await vi.waitFor(() =>
      expect(useRouter().currentRoute.value.hash).toBe(''),
    );
    expect(useRouter().currentRoute.value.fullPath).toBe(
      '/invitations/inv-1?ref=mail',
    );
    expect(requests(VERIFY)).toEqual([
      { method: 'POST', body: { token: 'from-the-mail' } },
    ]);
    expect(
      JSON.stringify(client.mock.calls.map((call) => call[0])),
    ).not.toContain('from-the-mail');
  });

  it('shows no title until the link is checked, so that none moves', async () => {
    let answer!: () => void;
    const checked = new Promise<void>((resolve) => (answer = resolve));
    const wrapper = await mount({
      [VERIFY]: async () => {
        await checked;
        return { data: invitation() };
      },
    });

    expect(wrapper.find('h1').exists()).toBe(false);
    const status = wrapper.get('[role="status"]');
    expect(status.text()).toBe('');
    await vi.waitFor(() => expect(status.text()).toBe('Loading'));
    await expectNoViolations();

    answer();
    await flushPromises();
    expect(heading(wrapper)).toBe('Accept invitation');
    expect(status.element.isConnected).toBe(true);
    expect(status.text()).toBe('');
  });

  it('asks a new account for a first and last name and a password, and says it was created', async () => {
    const wrapper = await mount({
      [VERIFY]: () => ({
        data: invitation({ requires_account_details: true }),
      }),
      [ACCEPT]: accepted('account_created'),
    });

    expect(heading(wrapper)).toBe('Accept invitation');
    expect(wrapper.text()).toContain(
      'You have been invited to join Toegankelijk BV with the role Student.',
    );
    expect(
      (wrapper.get('input[name="email"]').element as HTMLInputElement).value,
    ).toBe('ada@example.com');
    expect(wrapper.find('input[name="name"]').exists()).toBe(false);
    await expectNoViolations();

    await fillAccount(wrapper, { first_name: ' Ada ', last_name: 'Lovelace' });
    await submit(wrapper);

    expect(requests(ACCEPT)).toEqual([
      {
        method: 'POST',
        body: {
          token: 'secret-token',
          first_name: 'Ada',
          last_name: 'Lovelace',
          password: 'correct horse battery',
          password_confirmation: 'correct horse battery',
        },
      },
    ]);
    expect(heading(wrapper)).toBe('Invitation accepted');
    const result = wrapper.get('.invitation-accept-result');
    expect(result.text()).toContain(
      'Your account is ready and you have joined Toegankelijk BV.',
    );
    expect(document.activeElement).toBe(result.element);
    expect(wrapper.emitted('accepted')?.[0]?.[0]).toMatchObject({
      outcome: 'account_created',
    });
    await expectNoViolations();
  });

  it.each([
    ['account_brought_back', 'You have joined Toegankelijk BV again'],
    ['already_member', 'You already are a member of Toegankelijk BV.'],
    ['something_new', 'The invitation to Toegankelijk BV was accepted.'],
  ])(
    'sends only the token for an existing account, and says %s',
    async (outcome, text) => {
      const wrapper = await mount({
        [VERIFY]: () => ({ data: invitation() }),
        [ACCEPT]: accepted(outcome),
      });

      expect(wrapper.text()).toContain(
        'There already is an account for ada@example.com.',
      );
      expect(wrapper.find('input[name="password"]').exists()).toBe(false);
      await submit(wrapper);

      expect(requests(ACCEPT)).toEqual([
        { method: 'POST', body: { token: 'secret-token' } },
      ]);
      expect(wrapper.text()).toContain(text);
      expect(wrapper.text()).not.toContain('The API’s own sentence.');
    },
  );

  it('says why the Academy refuses an account of another organisation (409)', async () => {
    const wrapper = await mount({
      [VERIFY]: () => ({ data: invitation() }),
      [ACCEPT]: refusedWith(409, 'other_organization'),
    });

    await submit(wrapper);

    expect(wrapper.text()).toContain(
      'Your email address belongs to an account in another organization',
    );
    expect(accessibleName(wrapper.get('a[href="/login"]').element)).toBe(
      'Sign in',
    );
  });

  it('shows a 409 it does not know with the API’s reason, in the form', async () => {
    const wrapper = await mount({
      [VERIFY]: () => ({ data: invitation() }),
      [ACCEPT]: refusedWith(409, 'a_new_reason'),
    });

    await submit(wrapper);

    expect(wrapper.find('form').exists()).toBe(true);
    expect(wrapper.get('.error-message').text()).toBe(
      'The API’s a_new_reason.',
    );
  });

  it('shows a 422 on its field', async () => {
    const wrapper = await mount({
      [VERIFY]: () => ({
        data: invitation({ requires_account_details: true }),
      }),
      [ACCEPT]: () => {
        throw fetchError(422, {
          errors: [
            {
              detail: 'This password appears in a data leak.',
              source: { parameter: 'password' },
            },
          ],
        });
      },
    });

    await fillAccount(wrapper, { first_name: 'Ada', last_name: 'Lovelace' });
    await submit(wrapper);

    const password = wrapper.get('input[name="password"]').element;
    expect(description(password)).toContain(
      'This password appears in a data leak.',
    );
    expect(document.activeElement).toBe(password);
  });

  it('says a link that cannot be used, at the check and at the accept', async () => {
    const expired = await mount({ [VERIFY]: refusedWith(404, 'x') });
    expect(expired.text()).toContain('This invitation link cannot be used');
    expect(expired.find('form').exists()).toBe(false);
    expect(document.activeElement?.textContent).toContain(
      'This invitation link cannot be used',
    );

    const used = await mount({
      [VERIFY]: () => ({ data: invitation() }),
      [ACCEPT]: refusedWith(404, 'invitation_invalid'),
    });
    await submit(used);
    expect(used.text()).toContain('This invitation link cannot be used');
  });

  it('sends nothing without a token', async () => {
    const wrapper = await mount({}, { token: '' });

    expect(wrapper.text()).toContain('This invitation link cannot be used');
    expect(requests()).toEqual(['GET /api/v1/password-policy']);
  });

  it('speaks the invitation’s language to a visitor, not to a signed-in user', async () => {
    const visitor = await mount({
      [VERIFY]: () => ({ data: invitation({ locale: 'nl' }) }),
    });
    await vi.waitFor(() =>
      expect(visitor.text()).toContain('Uitnodiging accepteren'),
    );
    expect(useNuxtApp().$i18n.locale.value).toBe('nl');

    await useNuxtApp().$i18n.setLocale('en');
    signIn(academy.user());
    await mount({ [VERIFY]: () => ({ data: invitation({ locale: 'nl' }) }) });
    expect(useNuxtApp().$i18n.locale.value).toBe('en');
  });

  it('shows and sends nothing with an endpoint false', async () => {
    useCardanAuthConfig().endpoints.publicInvitationVerify = false;

    const wrapper = await mount({});

    expect(wrapper.find('form').exists()).toBe(false);
    expect(requests()).toEqual([]);
  });
});

describe('OrganizationInvitationAccept on All-Access’s API', () => {
  useScenario(allAccess);
  unmountFirst();

  it('asks a new account for one name, and says it was created', async () => {
    const wrapper = await mount(
      {
        [VERIFY]: () => ({
          data: invitation({ role: 'member', requires_account_details: true }),
        }),
        [ACCEPT]: accepted('account_created'),
      },
      { nameFields: 'single' },
    );

    expect(wrapper.text()).toContain('with the role Member.');
    expect(wrapper.find('input[name="first_name"]').exists()).toBe(false);
    await fillAccount(wrapper, { name: 'Ada Lovelace' });
    await submit(wrapper);

    expect(requests(ACCEPT)).toEqual([
      {
        method: 'POST',
        body: {
          token: 'secret-token',
          name: 'Ada Lovelace',
          password: 'correct horse battery',
          password_confirmation: 'correct horse battery',
        },
      },
    ]);
    expect(wrapper.text()).toContain('Your account is ready');
  });

  it('says an existing account of another organisation joined', async () => {
    const wrapper = await mount({
      [VERIFY]: () => ({ data: invitation({ role: 'member' }) }),
      [ACCEPT]: accepted('account_joined'),
    });

    await submit(wrapper);

    expect(wrapper.text()).toContain(
      'You have joined Toegankelijk BV. Sign in with your own account.',
    );
  });

  it('says why it refuses an account it may not take (409 account_not_eligible)', async () => {
    const wrapper = await mount({
      [VERIFY]: () => ({ data: invitation({ role: 'member' }) }),
      [ACCEPT]: refusedWith(409, 'account_not_eligible'),
    });

    await submit(wrapper);

    expect(wrapper.text()).toContain(
      'This invitation cannot be accepted with your account.',
    );
    expect(wrapper.text()).not.toContain('The API’s account_not_eligible.');
  });
});
