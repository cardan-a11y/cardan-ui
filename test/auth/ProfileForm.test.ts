import { afterEach, describe, it, expect, vi } from 'vitest';
import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import {
  useCardanAuthConfig,
  useColorMode,
  useNuxtApp,
  useSanctumAuth,
  useToast,
} from '#imports';
import { ProfileForm } from '#components';
import {
  accessibleName,
  description,
  expectFocused,
  expectNoViolations,
} from '../a11y';
import { expectConsole } from '../console';
import { press } from '../dom';
import { requests as sent } from '../api';
import {
  buttonNamed,
  fortify,
  refuse,
  requests,
  signIn,
  useScenario,
} from './fortify';
import { academy, allAccess, auditor } from './scenarios';

/**
 * ProfileForm in the three apps' configurations: what it shows, what it
 * sends (JSON with the real method, or multipart as `POST` with `_method`
 * when a file goes along), where an API's refusal shows, and what follows a
 * save.
 */

const toasts = () => useToast().toasts.value.map((toast) => toast.label);
const user = () =>
  useSanctumAuth<{ data: Record<string, unknown> }>().user.value?.data;

afterEach(async () => {
  vi.restoreAllMocks();
  useColorMode().preference = 'system';
  await useNuxtApp().$i18n.setLocale('en');
});

async function mountForm(props: Record<string, unknown> = {}) {
  const wrapper = await mountSuspended(ProfileForm, {
    props,
    attachTo: document.body,
  });
  await flushPromises();
  return wrapper;
}

async function save(wrapper: VueWrapper, label = 'Save changes') {
  await buttonNamed(wrapper, label).trigger('click');
  await flushPromises();
  // setLocale() imports the messages
  await vi.dynamicImportSettled();
  await flushPromises();
}

const field = (wrapper: VueWrapper, name: string) =>
  wrapper.get<HTMLInputElement>(`[name="${name}"]`).element;

/** The working days' combobox; its checkboxes are there while it is open */
const days = (wrapper: VueWrapper) =>
  wrapper
    .findAll<HTMLInputElement>('[role="combobox"]')
    .find((box) => accessibleName(box) === 'Working days')!.element;

async function openDays(wrapper: VueWrapper) {
  days(wrapper).focus();
  await press('ArrowDown');
  return wrapper.findAll<HTMLInputElement>('[type="checkbox"]');
}

/** Chooses a file the way the picker does: the input's files, then change */
async function choose(input: HTMLInputElement, file: File) {
  let files: ArrayLike<File> = [file];
  Object.defineProperty(input, 'files', {
    get: () => files,
    set: (value: ArrayLike<File>) => {
      files = value;
    },
    configurable: true,
  });
  input.dispatchEvent(new Event('change'));
  await flushPromises();
}

// A GIF is not compressed: the file goes as chosen
const picture = () => new File(['gif'], 'ada.gif', { type: 'image/gif' });

describe('ProfileForm (Academy)', () => {
  useScenario(academy);

  const ada = (fields: Record<string, unknown> = {}) =>
    academy.user({
      first_name: 'Ada',
      last_name: 'Lovelace',
      preferred_locale: 'en',
      settings: { theme: 'light' },
      avatar_url: null,
      ...fields,
    });

  it('shows the avatar, the name, the address read-only and the language, and sends them as JSON with PUT', async () => {
    signIn(ada());
    fortify({
      'PUT /api/v1/profile': (body) => ({
        data: { ...ada(), ...(body as object), first_name: 'Augusta' },
      }),
    });
    const wrapper = await mountForm();

    const inputs = wrapper.findAll('input, select, textarea');
    expect(
      inputs.map((input) => [accessibleName(input), input.attributes('name')]),
    ).toEqual([
      [expect.stringMatching(/^Profile picture/), 'avatar'],
      ['First name required', 'first_name'],
      ['Last name required', 'last_name'],
      ['Email required', undefined],
      ['Nederlands', 'preferred_locale'],
      ['English', 'preferred_locale'],
    ]);
    expect(field(wrapper, 'first_name').autocomplete).toBe('given-name');
    expect(field(wrapper, 'last_name').autocomplete).toBe('family-name');
    expect(field(wrapper, 'first_name').maxLength).toBe(100);
    const email = wrapper.get<HTMLInputElement>('input[type="email"]').element;
    expect(email.readOnly).toBe(true);
    expect(email.value).toBe('ada@example.com');
    expect(wrapper.find('[name="job_function"]').exists()).toBe(false);
    expect(wrapper.find('[name="settings[theme]"]').exists()).toBe(false);
    await expectNoViolations();

    await wrapper.get('[name="first_name"]').setValue('Augusta');
    await save(wrapper);

    expect(sent('PUT /api/v1/profile')).toEqual([
      {
        method: 'PUT',
        body: {
          first_name: 'Augusta',
          last_name: 'Lovelace',
          preferred_locale: 'en',
        },
      },
    ]);
    expect(user()?.first_name).toBe('Augusta');
    expect(toasts()).toEqual(['Your profile was updated.']);
    expect(wrapper.emitted('saved')?.[0]?.[0]).toMatchObject({
      data: { first_name: 'Augusta' },
    });
  });

  it('leaves out an empty last name the user never had, and requires one they have', async () => {
    signIn(ada({ first_name: 'Cher', last_name: null }));
    fortify({ 'PUT /api/v1/profile': () => ({ data: ada() }) });
    const wrapper = await mountForm();

    expect(field(wrapper, 'last_name').required).toBe(false);
    await save(wrapper);
    expect(requests('PUT /api/v1/profile')).toEqual([
      { first_name: 'Cher', preferred_locale: 'en' },
    ]);
    wrapper.unmount();

    signIn(ada());
    const again = await mountForm();
    expect(field(again, 'last_name').required).toBe(true);
  });

  it('sends the address with emailEditable', async () => {
    signIn(ada());
    fortify({ 'PUT /api/v1/profile': () => ({ data: ada() }) });
    const wrapper = await mountForm({ emailEditable: true });

    const email = field(wrapper, 'email');
    expect(email.readOnly).toBe(false);
    expect(email.autocomplete).toBe('email');
    await wrapper.get('[name="email"]').setValue('ada@lovelace.org');
    await save(wrapper);

    expect(requests('PUT /api/v1/profile')).toEqual([
      expect.objectContaining({ email: 'ada@lovelace.org' }),
    ]);
  });

  it('sends a chosen picture in the profile request: multipart, as POST with _method PUT', async () => {
    signIn(ada());
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
    fortify({
      'POST /api/v1/profile': () => ({
        data: ada({ avatar_url: 'https://cdn.example.com/ada.gif' }),
      }),
    });
    const wrapper = await mountForm();

    const file = picture();
    await choose(field(wrapper, 'avatar'), file);
    await save(wrapper);

    const [body] = requests('POST /api/v1/profile') as FormData[];
    expect(body).toBeInstanceOf(FormData);
    expect(Object.fromEntries(body!)).toEqual({
      first_name: 'Ada',
      last_name: 'Lovelace',
      preferred_locale: 'en',
      avatar: file,
      _method: 'PUT',
    });
    expect(user()?.avatar_url).toBe('https://cdn.example.com/ada.gif');
  });

  it('shows the language and theme fields once config names them, and the theme nests under settings', async () => {
    signIn(ada());
    fortify({ 'PUT /api/v1/profile': () => ({ data: ada() }) });
    const wrapper = await mountForm({
      fields: ['name', 'jobFunction', 'description', 'language', 'theme'],
    });

    const jobFunction = wrapper.get('select[name="job_function"]');
    expect(accessibleName(jobFunction)).toBe('Job function');
    expect(
      jobFunction.findAll('option').map((option) => option.text()),
    ).toHaveLength(15);
    expect(
      wrapper.findAll('[name="settings[theme]"]').map(accessibleName),
    ).toEqual(['Light', 'Dark', 'System']);

    await jobFunction.setValue('developer');
    await wrapper.get('[name="description"]').setValue('Analyst.');
    await wrapper.get('[name="settings[theme]"][value="dark"]').setValue();
    expect(useColorMode().preference).toBe('dark');
    await save(wrapper);

    expect(requests('PUT /api/v1/profile')).toEqual([
      {
        first_name: 'Ada',
        last_name: 'Lovelace',
        job_function: 'developer',
        description: 'Analyst.',
        preferred_locale: 'en',
        settings: { theme: 'dark' },
      },
    ]);
  });

  it('shows the description of a chosen job function as its instruction', async () => {
    signIn(ada({ job_function: 'developer' }));
    const wrapper = await mountForm({
      fields: ['jobFunction'],
      jobFunctions: [
        { value: 'developer', label: 'Developer', description: 'Writes code.' },
        { value: 'other', label: 'Other' },
      ],
    });

    const select = wrapper.get('select[name="job_function"]');
    expect(description(select)).toBe('Writes code.');
    await select.setValue('other');
    expect(description(select)).toBe('');
  });

  it("shows each refused field's message on that field, and the rest in the alert, with focus on the first", async () => {
    signIn(ada());
    fortify({
      'PUT /api/v1/profile': refuse(
        422,
        {
          errors: [
            {
              detail: 'The first name is too long.',
              source: { parameter: 'first_name' },
            },
            {
              detail: 'Choose Dutch or English.',
              source: { parameter: 'preferred_locale' },
            },
            {
              detail: 'The picture could not be read.',
              source: { parameter: 'avatar' },
            },
          ],
        },
        { 'Content-Language': 'en' },
      ),
    });
    const wrapper = await mountForm();
    await save(wrapper);

    const firstName = field(wrapper, 'first_name');
    expect(description(firstName)).toContain('The first name is too long.');
    expect(firstName.getAttribute('aria-invalid')).toBe('true');
    const language = wrapper.get('fieldset:has([name="preferred_locale"])');
    expect(description(language)).toContain('Choose Dutch or English.');
    expect(wrapper.get('[role="alert"]').text()).toBe(
      'The picture could not be read.',
    );
    expectFocused(firstName);

    // Until its value changes
    await wrapper.get('[name="first_name"]').setValue('Ada L.');
    expect(description(field(wrapper, 'first_name'))).not.toContain('too long');
  });

  it('applies a new language after the save, so the confirmation is in it', async () => {
    signIn(ada());
    fortify({
      'PUT /api/v1/profile': () => ({ data: ada({ preferred_locale: 'nl' }) }),
    });
    const wrapper = await mountForm();

    await wrapper.get('[name="preferred_locale"][value="nl"]').setValue();
    expect(useNuxtApp().$i18n.locale.value).toBe('en');
    await save(wrapper);

    expect(requests('PUT /api/v1/profile')).toEqual([
      expect.objectContaining({ preferred_locale: 'nl' }),
    ]);
    expect(useNuxtApp().$i18n.locale.value).toBe('nl');
    expect(toasts()).toEqual(['Je profielgegevens zijn bijgewerkt.']);
  });

  it('with deferIdentity and hideSuccessToast, leaves the session and the confirmation to its parent', async () => {
    signIn(ada());
    fortify({
      'PUT /api/v1/profile': () => ({ data: ada({ first_name: 'Augusta' }) }),
    });
    const wrapper = await mountForm({
      deferIdentity: true,
      hideSuccessToast: true,
      submitLabel: 'Save and continue',
    });

    await save(wrapper, 'Save and continue');

    expect(user()?.first_name).toBe('Ada');
    expect(toasts()).toEqual([]);
    expect(wrapper.emitted('saved')).toEqual([
      [{ data: ada({ first_name: 'Augusta' }) }],
    ]);
  });

  it('follows a language or theme the profile takes elsewhere, such as from the menu, and keeps what was typed', async () => {
    signIn(ada());
    fortify({ 'PUT /api/v1/profile': () => ({ data: ada() }) });
    const wrapper = await mountForm({ fields: ['name', 'language', 'theme'] });

    await wrapper.get('[name="first_name"]').setValue('Augusta');
    signIn(ada({ settings: { theme: 'dark' } }));
    await flushPromises();

    expect(field(wrapper, 'first_name').value).toBe('Augusta');
    expect(
      wrapper.get<HTMLInputElement>('[name="settings[theme]"][value="dark"]')
        .element.checked,
    ).toBe(true);
    await save(wrapper);
    expect(requests('PUT /api/v1/profile')).toEqual([
      expect.objectContaining({
        first_name: 'Augusta',
        settings: { theme: 'dark' },
      }),
    ]);
  });

  it('says its own success message', async () => {
    signIn(ada());
    fortify({ 'PUT /api/v1/profile': () => ({ data: ada() }) });
    const wrapper = await mountForm({ successMessage: 'Saved, thank you.' });
    await save(wrapper);
    expect(toasts()).toEqual(['Saved, thank you.']);
  });

  it('renders nothing with the endpoint false, and says so', async () => {
    expectConsole('warn', /endpoints\.profile/);
    useCardanAuthConfig().endpoints.profile = false;
    signIn(ada());
    const wrapper = await mountForm();
    expect(wrapper.find('form').exists()).toBe(false);
  });

  it('leaves out the language field without localeFields, and says so', async () => {
    expectConsole('warn', /`language` field needs/);
    useCardanAuthConfig().localeFields = [];
    signIn(ada());
    const wrapper = await mountForm();
    expect(wrapper.find('[name="preferred_locale"]').exists()).toBe(false);
    expect(wrapper.find('hr').exists()).toBe(false);
  });
});

describe('ProfileForm (All-Access)', () => {
  useScenario(allAccess);

  const ALL: ProfileField[] = [
    'avatar',
    'name',
    'email',
    'language',
    'jobFunction',
    'description',
    'theme',
    'phone',
    'linkedin',
    'availability',
  ];

  const grace = (fields: Record<string, unknown> = {}) =>
    allAccess.user({
      first_name: 'Grace',
      last_name: 'Hopper',
      preferred_locale: 'en',
      settings: { theme: 'system' },
      job_function: 'director_or_executive',
      description: 'Rear admiral.',
      phone_number: '+31 20 123 4567',
      linkedin_url: 'https://www.linkedin.com/in/grace',
      working_days: ['monday', 'tuesday'],
      working_hours_start: '09:00',
      working_hours_end: '17:00',
      ...fields,
    });

  it('is two cards with layout cards, the details under a heading with the address first, and still one form that saves', async () => {
    signIn(grace());
    fortify({ 'PATCH /api/v1/profile': () => ({ data: grace() }) });
    const wrapper = await mountForm({ fields: ALL, layout: 'cards' });

    const sections = wrapper.findAll('section.profile-form-card');
    const [details, preferences] = sections;
    expect(accessibleName(details!)).toBe('Your details');
    expect(preferences!.find('h2').exists()).toBe(false);
    expect(preferences!.attributes('aria-labelledby')).toBeUndefined();
    expect(
      details!
        .findAll('input[name], input[type="email"]')[0]!
        .attributes('type'),
    ).toBe('email');
    expect(details!.find('[name="avatar"]').exists()).toBe(false);
    expect(preferences!.find('[type="file"]').exists()).toBe(true);
    expect(preferences!.find('[name="preferred_locale"]').exists()).toBe(true);
    expect(preferences!.find('[name="settings[theme]"]').exists()).toBe(true);
    expect(wrapper.find('hr').exists()).toBe(false);
    await expectNoViolations();

    await save(wrapper);
    expect(requests('PATCH /api/v1/profile')[0]).toMatchObject({
      first_name: 'Grace',
      preferred_locale: 'en',
      settings: { theme: 'system' },
    });
  });

  it('sends every field, as JSON with PATCH', async () => {
    signIn(grace());
    fortify({ 'PATCH /api/v1/profile': () => ({ data: grace() }) });
    const wrapper = await mountForm({
      fields: ALL,
      jobFunctions: [
        { value: 'director_or_executive', label: 'Director or executive' },
      ],
    });

    expect(field(wrapper, 'phone_number').type).toBe('tel');
    expect(field(wrapper, 'linkedin_url').type).toBe('url');
    expect(field(wrapper, 'working_hours_start').type).toBe('time');
    expect(field(wrapper, 'working_hours_end').type).toBe('time');
    await expectNoViolations();
    const checkboxes = await openDays(wrapper);
    expect(checkboxes.map(accessibleName)).toEqual([
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ]);
    expect(checkboxes.map((box) => box.element.checked)).toEqual([
      true,
      true,
      false,
      false,
      false,
      false,
      false,
    ]);
    await expectNoViolations();

    await checkboxes[4]!.setValue(true);
    await press('Escape');
    expect(
      wrapper
        .findAll<HTMLInputElement>('[name="working_days[]"]')
        .map((input) => input.element.value),
    ).toEqual(['monday', 'tuesday', 'friday']);
    await save(wrapper);

    expect(sent('PATCH /api/v1/profile')).toEqual([
      {
        method: 'PATCH',
        body: {
          first_name: 'Grace',
          last_name: 'Hopper',
          job_function: 'director_or_executive',
          description: 'Rear admiral.',
          phone_number: '+31 20 123 4567',
          linkedin_url: 'https://www.linkedin.com/in/grace',
          working_days: ['monday', 'tuesday', 'friday'],
          working_hours_start: '09:00',
          working_hours_end: '17:00',
          preferred_locale: 'en',
          settings: { theme: 'system' },
        },
      },
    ]);
  });

  it('clears the working days in a multipart save too, as an empty value', async () => {
    signIn(grace({ working_days: [] }));
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
    fortify({
      'POST /api/v1/profile': () => ({ data: grace({ working_days: [] }) }),
    });
    const wrapper = await mountForm({ fields: ['avatar', 'availability'] });
    await choose(field(wrapper, 'avatar'), picture());
    await save(wrapper);

    const [body] = requests('POST /api/v1/profile') as FormData[];
    expect(body!.getAll('working_days[]')).toEqual([]);
    expect(body!.get('working_days')).toBe('');
  });

  it('clears the working days with an empty list', async () => {
    signIn(grace({ working_days: [] }));
    fortify({ 'PATCH /api/v1/profile': () => ({ data: grace() }) });
    const wrapper = await mountForm({ fields: ['availability'] });
    await save(wrapper);

    expect(requests('PATCH /api/v1/profile')).toEqual([
      {
        working_days: [],
        working_hours_start: '09:00',
        working_hours_end: '17:00',
      },
    ]);
  });

  it('shows a refused working day on the days, and focuses them', async () => {
    signIn(grace());
    fortify({
      'PATCH /api/v1/profile': refuse(422, {
        errors: [
          {
            detail: 'The end must be after the start.',
            source: { parameter: 'working_hours_end' },
          },
          {
            detail: 'That is not a weekday.',
            source: { parameter: 'working_days.0' },
          },
        ],
      }),
    });
    const wrapper = await mountForm({ fields: ['availability'] });
    await save(wrapper);

    expect(description(days(wrapper))).toContain('That is not a weekday.');
    expectFocused(days(wrapper));
    expect(description(field(wrapper, 'working_hours_end'))).toContain(
      'The end must be after the start.',
    );
    expect(wrapper.get('[role="alert"]').text()).toBe('');
  });
});

describe('ProfileForm (Auditor)', () => {
  useScenario(auditor);

  const props = {
    nameFields: 'single',
    emailEditable: true,
    avatarEndpoint: '/api/profile/profile-picture',
    avatarField: 'profile_picture',
    avatarMaxKb: 2000,
  };

  const ada = (fields: Record<string, unknown> = {}) =>
    auditor.user({ language: 'en', image: null, ...fields });

  it('sends one name and the address as JSON with PATCH', async () => {
    signIn(ada());
    fortify({ 'PATCH /api/profile': () => ({ data: ada() }) });
    const wrapper = await mountForm(props);

    expect(accessibleName(field(wrapper, 'name'))).toBe('Name required');
    expect(field(wrapper, 'name').autocomplete).toBe('name');
    expect(wrapper.find('[name="first_name"]').exists()).toBe(false);
    await save(wrapper);

    expect(sent('PATCH /api/profile')).toEqual([
      {
        method: 'PATCH',
        body: {
          name: 'Ada Lovelace',
          email: 'ada@example.com',
          language: 'en',
        },
      },
    ]);
  });

  it('uploads a chosen picture to its own endpoint after the profile, and shows the new one', async () => {
    signIn(ada());
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
    fortify({
      'PATCH /api/profile': () => ({ data: ada() }),
      'POST /api/profile/profile-picture': () => ({
        data: ada({ image: 'https://cdn.example.com/ada.gif' }),
      }),
    });
    const wrapper = await mountForm({
      ...props,
      avatarUrl: (user()?.image as string | null) ?? undefined,
    });

    const file = picture();
    await choose(field(wrapper, 'profile_picture'), file);
    await save(wrapper);

    expect(requests('PATCH /api/profile')).toEqual([
      { name: 'Ada Lovelace', email: 'ada@example.com', language: 'en' },
    ]);
    const [upload] = requests(
      'POST /api/profile/profile-picture',
    ) as FormData[];
    expect(Object.fromEntries(upload!)).toEqual({ profile_picture: file });
    expect(user()?.image).toBe('https://cdn.example.com/ada.gif');
    expect(toasts()).toEqual(['Your profile was updated.']);
    expect(wrapper.emitted('saved')).toEqual([
      [{ data: ada({ image: 'https://cdn.example.com/ada.gif' }) }],
    ]);
  });

  it('says so when the upload fails: the profile itself was saved', async () => {
    signIn(ada());
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
    fortify({
      'PATCH /api/profile': () => ({ data: ada({ name: 'Ada King' }) }),
      'POST /api/profile/profile-picture': refuse(422, {
        message: 'The profile picture must be an image.',
        errors: { profile_picture: ['The profile picture must be an image.'] },
      }),
    });
    const wrapper = await mountForm(props);

    await choose(field(wrapper, 'profile_picture'), picture());
    await save(wrapper);

    expect(user()?.name).toBe('Ada King');
    expect(wrapper.get('[role="alert"]').text()).toBe(
      'The profile picture must be an image.',
    );
    expect(toasts()).toEqual([]);
    expect(wrapper.emitted('saved')).toBeUndefined();
  });

  it("shows Laravel's refusal on the field", async () => {
    signIn(ada());
    fortify({
      'PATCH /api/profile': refuse(422, {
        message: 'The email has already been taken.',
        errors: { email: ['The email has already been taken.'] },
      }),
    });
    const wrapper = await mountForm(props);
    await save(wrapper);

    expect(description(field(wrapper, 'email'))).toContain(
      'The email has already been taken.',
    );
    expect(wrapper.get('[role="alert"]').text()).toBe('');
    expectFocused(field(wrapper, 'email'));
  });

  it('leaves out the theme field without themeField, and says so', async () => {
    expectConsole('warn', /`theme` field needs/);
    signIn(ada());
    const wrapper = await mountForm({ ...props, fields: ['name', 'theme'] });
    expect(wrapper.find('[name="settings[theme]"]').exists()).toBe(false);
  });
});
