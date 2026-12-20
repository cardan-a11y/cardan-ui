<script setup lang="ts">
import type { FunctionalComponent } from 'vue';
import { Card, SectionHeader } from '#components';

/**
 * The signed-in user's profile, saved to `cardanAuth.endpoints.profile` with
 * `profileMethod`. `fields` picks what it shows, in a fixed order; the
 * language and theme fields need `localeFields` and `themeField`. A body
 * with a file goes as multipart `POST` with `_method` (Laravel parses
 * multipart for `POST` only), any other as JSON with the real method. A 422
 * shows on its field, the rest in ErrorMessage. After a save the answer
 * becomes the user (unless `deferIdentity`), the interface takes the saved
 * language, a toast confirms (unless `hideSuccessToast`) and `saved` fires.
 * Nothing renders with the endpoint `false`. `--profile-form-max-width` on its
 * class sets its width (600px by default). With `layout="cards"` it takes the
 * page's width as two cards side by side where they fit: the details, a section
 * with its heading and the address first, then the picture with the language
 * and the theme, without a heading; the `description` slot is a line under the
 * heading.
 */
const {
  fields = ['avatar', 'name', 'email', 'language'],
  layout = 'stack',
  nameFields = 'split',
  emailEditable = false,
  jobFunctions = undefined,
  avatarEndpoint = undefined,
  avatarField = 'avatar',
  avatarMaxKb = 5120,
  avatarAccept = 'image/*',
  avatarUrl = undefined,
  submitLabel = undefined,
  successMessage = undefined,
  hideSuccessToast = false,
  deferIdentity = false,
} = defineProps<{
  /** The fields shown, in the form's own order; `avatar`, `name`, `email`, `language` by default */
  fields?: ProfileField[];
  /** `stack`: one column; `cards`: two cards on the page's width, for an account page */
  layout?: 'stack' | 'cards';
  /** `split`: `first_name` and `last_name`; `single`: one `name` */
  nameFields?: 'split' | 'single';
  /** Sends the address; read-only and not sent by default */
  emailEditable?: boolean;
  /** The job functions offered; the Academy API's 14 by default */
  jobFunctions?: JobFunctionOption[];
  /** A separate upload route: the file goes there (`POST`, multipart) after the profile save */
  avatarEndpoint?: string;
  /** The file's field, in the profile request or the upload */
  avatarField?: string;
  avatarMaxKb?: number;
  avatarAccept?: string;
  /** The current picture; the user's `avatar_url` by default */
  avatarUrl?: string | null;
  submitLabel?: string;
  successMessage?: string;
  /** For a parent that confirms the save itself */
  hideSuccessToast?: boolean;
  /** The parent puts the saved profile into the session (`saved`) */
  deferIdentity?: boolean;
}>();

const emit = defineEmits<{
  /** The profile as the API answered */
  saved: [profile: { data: ProfileUser }];
}>();

defineSlots<{
  /** More fields after the details; `errorFor(key)` gives a field's error from the last save */
  default?: (props: {
    errorFor: (key: string) => string | undefined;
  }) => unknown;
  /** After the language and the theme */
  after?: () => unknown;
  /** `cards` only: a line under the first card's heading */
  description?: () => unknown;
}>();

const cards = computed(() => layout === 'cards');
const detailsId = useId();

/** In the `cards` layout a card around a group of fields, a labelled section with a `title`; else the fields alone */
const FormPart: FunctionalComponent<{ id?: string; title?: string }> = (
  props,
  { slots },
) =>
  cards.value
    ? h(
        Card,
        {
          is: 'section',
          class: 'profile-form-card',
          'aria-labelledby': props.title ? props.id : undefined,
        },
        () => [
          props.title &&
            h(
              SectionHeader,
              { id: props.id, level: 2, title: props.title },
              slots.description ? { default: slots.description } : undefined,
            ),
          h('div', { class: 'form-content' }, slots.default?.()),
        ],
      )
    : slots.default?.();
FormPart.props = ['id', 'title'];

const { client, user } = useAuth();
const config = useCardanAuthConfig();
const colorMode = useColorMode();
const { t, locale } = useI18n();
const { createToast, hideToast } = useToast();

const profileAction = useApiAction();
const avatarAction = useApiAction();
const loading = computed(
  () => profileAction.loading.value || avatarAction.loading.value,
);

const JOB_FUNCTIONS: JobFunction[] = [
  'accessibility_specialist',
  'communications_specialist',
  'content_creator',
  'copywriter',
  'developer',
  'digital_strategist',
  'document_creator',
  'graphic_designer',
  'marketing_manager',
  'product_owner',
  'seo_specialist',
  'ux_or_ui_designer',
  'video_producer',
  'other',
];

const WEEKDAYS: Weekday[] = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

const localeField = computed(() => config.localeFields[0] || undefined);
const themeField = computed(() => config.themeField || undefined);

// In setup: once per form
function warnConfig(message: string) {
  if (!(import.meta.dev || import.meta.test)) return;
  console.warn(`[cardan-auth] ProfileForm: ${message}`);
}

if (!config.endpoints.profile) {
  warnConfig(
    '`cardanAuth.endpoints.profile` is `false`, so it renders nothing',
  );
}
if (fields.includes('language') && !localeField.value) {
  warnConfig('the `language` field needs `cardanAuth.localeFields`');
}
if (fields.includes('theme') && !themeField.value) {
  warnConfig('the `theme` field needs `cardanAuth.themeField`');
}

const shows = (field: ProfileField) =>
  fields.includes(field) &&
  (field !== 'language' || !!localeField.value) &&
  (field !== 'theme' || !!themeField.value);

const profile = computed(() => user.value?.data as ProfileUser | undefined);

/** `settings[theme]` from `settings.theme`: the name a form post nests by */
const postName = (path: string) =>
  path
    .split('.')
    .map((key, index) => (index ? `[${key}]` : key))
    .join('');

const text = (value: unknown) => (typeof value === 'string' ? value : '');

const values = reactive({
  name: '',
  firstName: '',
  lastName: '',
  email: '',
  jobFunction: '',
  description: '',
  phone: '',
  linkedin: '',
  workingDays: [] as (string | number)[],
  hoursStart: '',
  hoursEnd: '',
  language: '',
  theme: '',
});

type Values = {
  name: string;
  firstName: string;
  lastName: string;
  email: string;
  jobFunction: string;
  description: string;
  phone: string;
  linkedin: string;
  workingDays: (string | number)[];
  hoursStart: string;
  hoursEnd: string;
  language: string;
  theme: string;
};

/** The form's values as the profile holds them */
function fromProfile(): Values {
  const data = (profile.value ?? {}) as ProfileUser & Record<string, unknown>;
  return {
    name: text(data.name),
    firstName: text(data.first_name),
    lastName: text(data.last_name),
    email: text(data.email),
    jobFunction: text(data.job_function),
    description: text(data.description),
    phone: text(data.phone_number),
    linkedin: text(data.linkedin_url),
    workingDays: [...(data.working_days ?? [])],
    hoursStart: text(data.working_hours_start).slice(0, 5),
    hoursEnd: text(data.working_hours_end).slice(0, 5),
    // The first field that holds a language, as the layer reads the profile's
    language:
      config.localeFields
        .map((field) => text(profileField(data, field)))
        .find(Boolean) || locale.value,
    theme:
      (themeField.value && text(profileField(data, themeField.value))) ||
      colorMode.preference,
  };
}

Object.assign(values, fromProfile());

// A value the profile changes elsewhere (the menu's language or theme, a late
// identity) follows into the form; the other fields keep what was typed
watch(
  () => JSON.stringify(fromProfile()),
  (now, before) => {
    const next = JSON.parse(now) as Values;
    const last = JSON.parse(before) as Values;
    for (const key of Object.keys(next) as (keyof Values)[]) {
      if (JSON.stringify(next[key]) !== JSON.stringify(last[key])) {
        (values as Record<keyof Values, unknown>)[key] = next[key];
      }
    }
  },
);

const avatarFile = ref<File>();
const shownAvatar = computed(
  () => avatarUrl ?? profile.value?.avatar_url ?? undefined,
);

const jobFunctionOptions = computed<JobFunctionOption[]>(
  () =>
    jobFunctions ??
    JOB_FUNCTIONS.map((value) => ({
      value,
      label: t(`profile.job-functions.${value}`),
    })),
);

const jobFunctionInstruction = computed(
  () =>
    jobFunctionOptions.value.find(
      (option) => option.value === values.jobFunction,
    )?.description,
);

const weekdayOptions = computed(() =>
  WEEKDAYS.map((value) => ({ value, label: t(`profile.weekdays.${value}`) })),
);

/** The API key each field's errors come under, and the name its control posts */
const fieldKeys = computed(() => {
  const keys: Record<string, string> = {
    first_name: 'first_name',
    last_name: 'last_name',
    name: 'name',
    email: 'email',
    job_function: 'job_function',
    description: 'description',
    phone_number: 'phone_number',
    linkedin_url: 'linkedin_url',
    working_days: 'working_days[]',
    working_hours_start: 'working_hours_start',
    working_hours_end: 'working_hours_end',
  };
  if (localeField.value) keys[localeField.value] = postName(localeField.value);
  if (themeField.value) keys[themeField.value] = postName(themeField.value);
  return keys;
});

/** `working_days.1` belongs to `working_days` */
function fieldOf(key: string): string | undefined {
  if (key in fieldKeys.value) return key;
  const base = key.replace(/\.\d+$/, '');
  return base in fieldKeys.value ? base : undefined;
}

const fieldErrors = computed(() => {
  const errors: Record<string, string> = {};
  for (const [key, messages] of Object.entries(
    profileAction.errorData.value?.errors ?? {},
  )) {
    const field = fieldOf(key);
    if (field && messages[0] && !errors[field]) errors[field] = messages[0];
  }
  return errors;
});

/** A field's error from the last save, for `custom-error` */
const errorFor = (key: string) => fieldErrors.value[key];

/** What no field shows: ErrorMessage's */
const formError = computed<ApiErrorData | null>(() => {
  if (avatarAction.errorData.value) return avatarAction.errorData.value;
  const data = profileAction.errorData.value;
  if (!data) return null;
  if (!data.errors) return data;

  const rest = Object.fromEntries(
    Object.entries(data.errors).filter(([key]) => !fieldOf(key)),
  );
  return Object.keys(rest).length ? { ...data, errors: rest } : null;
});

const formRef = useTemplateRef<{ $el: HTMLFormElement }>('form');

const daysId = useId();

/** The first field with an error from the server, as the browser does for its own */
async function focusFieldError() {
  const fields = Object.keys(fieldErrors.value).map((key) =>
    key === 'working_days'
      ? `#${CSS.escape(daysId)}`
      : `[name="${CSS.escape(fieldKeys.value[key]!)}"]`,
  );
  if (!fields.length) return;
  await nextTick();
  formRef.value?.$el.querySelector<HTMLElement>(fields.join(', '))?.focus();
}

type ProfileAnswer = { data: ProfileUser };

const isProfileAnswer = (value: unknown): value is ProfileAnswer =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as { data?: unknown }).data === 'object' &&
  (value as { data?: unknown }).data !== null;

/** The JSON body of a form post: `settings[theme]` nests, `working_days[]` lists */
function jsonBody(data: FormData): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  for (const [name, value] of data) {
    if (typeof value !== 'string') continue;
    const path = name.replace(/\]/g, '').split('[');
    const list = path.at(-1) === '';
    if (list) path.pop();
    let target = body;
    for (const key of path.slice(0, -1)) {
      target = (target[key] ??= {}) as Record<string, unknown>;
    }
    const last = path.at(-1)!;
    if (list) ((target[last] ??= []) as unknown[]).push(value);
    else target[last] = value;
  }
  return body;
}

let savedToastId: string | undefined;

async function handleSubmit(data: FormData) {
  const endpoint = config.endpoints.profile;
  if (!endpoint || loading.value) return;
  if (savedToastId) hideToast(savedToastId);
  avatarAction.errorData.value = undefined;

  // FileInput's value: the final image, also while the input holds the original
  const file = shows('avatar') ? avatarFile.value : undefined;
  data.delete(avatarField);

  // A one-word name from before the split has no last name: left empty, it
  // stays out, as the API refuses an empty one
  if (nameFields === 'split' && !profile.value?.last_name && !values.lastName) {
    data.delete('last_name');
  }

  const multipart = !!file && !avatarEndpoint;
  let request: () => Promise<ProfileAnswer>;
  if (multipart) {
    data.append(avatarField, file);
    // No box ticked is no `working_days[]` in a post: an empty value clears
    // them, which Laravel reads as null (the JSON branch sends `[]`)
    if (shows('availability') && !data.has('working_days[]')) {
      data.append('working_days', '');
    }
    data.append('_method', config.profileMethod);
    request = () =>
      client<ProfileAnswer>(endpoint, { method: 'POST', body: data });
  } else {
    const body = jsonBody(data);
    // No box ticked is no `working_days[]` in a post: the empty list clears them
    if (shows('availability')) body.working_days ??= [];
    request = () =>
      client<ProfileAnswer>(endpoint, {
        method: config.profileMethod,
        body,
      });
  }

  const result = await profileAction.run(request);
  if (!result.ok) {
    await focusFieldError();
    return;
  }

  let saved = result.data;
  if (!deferIdentity && isProfileAnswer(saved)) user.value = saved as never;

  if (file && avatarEndpoint) {
    const upload = new FormData();
    upload.append(avatarField, file);
    const uploaded = await avatarAction.run(() =>
      client<ProfileAnswer>(avatarEndpoint, { method: 'POST', body: upload }),
    );
    // The profile itself was saved: the form says what failed, and keeps
    // the picture for a retry
    if (!uploaded.ok) return;
    if (isProfileAnswer(uploaded.data)) {
      saved = uploaded.data;
      if (!deferIdentity) user.value = saved as never;
    }
  }
  avatarFile.value = undefined;

  // The confirmation in the saved language
  if (!deferIdentity) await useProfileLocale().apply();

  if (!hideSuccessToast) {
    savedToastId = createToast({
      label: successMessage || t('toasts.profile-updated'),
      color: 'green',
    });
  }

  emit('saved', saved);
}
</script>

<template>
  <Form
    v-if="config.endpoints.profile"
    ref="form"
    :class="['profile-form', { 'profile-form--cards': cards }]"
    @submit="handleSubmit"
  >
    <FormPart :id="detailsId" :title="$t('profile.details-heading')">
      <template v-if="$slots.description" #description>
        <slot name="description" />
      </template>

      <FileInput
        v-if="shows('avatar') && !cards"
        v-model="avatarFile"
        shape="circle"
        :label="$t('general.avatar')"
        :name="avatarField"
        :accept="avatarAccept"
        :max-file-size="avatarMaxKb"
        :placeholder-url="shownAvatar"
      />

      <Input
        v-if="shows('email') && cards"
        v-model="values.email"
        :label="$t('general.email')"
        :name="emailEditable ? 'email' : undefined"
        type="email"
        autocomplete="email"
        size="lg"
        :readonly="!emailEditable"
        :custom-error="errorFor('email')"
        required
      />

      <template v-if="shows('name')">
        <template v-if="nameFields === 'split'">
          <Input
            v-model="values.firstName"
            :label="$t('general.first-name')"
            name="first_name"
            autocomplete="given-name"
            size="lg"
            :maxlength="100"
            :custom-error="errorFor('first_name')"
            required
            class="profile-form-name"
          />

          <Input
            v-model="values.lastName"
            :label="$t('general.last-name')"
            name="last_name"
            autocomplete="family-name"
            size="lg"
            :maxlength="100"
            :required="!!profile?.last_name"
            :custom-error="errorFor('last_name')"
            class="profile-form-name"
          />
        </template>

        <Input
          v-else
          v-model="values.name"
          :label="$t('general.name')"
          name="name"
          autocomplete="name"
          size="lg"
          :custom-error="errorFor('name')"
          required
        />
      </template>

      <Input
        v-if="shows('email') && !cards"
        v-model="values.email"
        :label="$t('general.email')"
        :name="emailEditable ? 'email' : undefined"
        type="email"
        autocomplete="email"
        size="lg"
        :readonly="!emailEditable"
        :custom-error="errorFor('email')"
        required
      />

      <Select
        v-if="shows('jobFunction')"
        v-model="values.jobFunction"
        name="job_function"
        size="lg"
        :label="$t('profile.job-function')"
        :placeholder="$t('profile.job-function-placeholder')"
        :options="jobFunctionOptions"
        :instruction="jobFunctionInstruction"
        :custom-error="errorFor('job_function')"
      />

      <Textarea
        v-if="shows('description')"
        v-model="values.description"
        name="description"
        :label="$t('profile.bio')"
        :custom-error="errorFor('description')"
        autoresize
      />

      <Input
        v-if="shows('phone')"
        v-model="values.phone"
        :label="$t('general.phone-number')"
        name="phone_number"
        type="tel"
        autocomplete="tel"
        size="lg"
        :maxlength="32"
        :custom-error="errorFor('phone_number')"
        class="profile-form-phone"
      />

      <Input
        v-if="shows('linkedin')"
        v-model="values.linkedin"
        :label="$t('profile.linkedin')"
        name="linkedin_url"
        type="url"
        autocomplete="url"
        size="lg"
        :maxlength="255"
        :custom-error="errorFor('linkedin_url')"
        class="profile-form-linkedin"
      />

      <template v-if="shows('availability')">
        <ComboBox
          :id="daysId"
          v-model="values.workingDays"
          :options="weekdayOptions"
          :label="$t('profile.working-days')"
          name="working_days[]"
          size="lg"
          :custom-error="errorFor('working_days')"
          multiple
          class="profile-form-days"
        />

        <Input
          v-model="values.hoursStart"
          :label="$t('profile.working-hours-start')"
          name="working_hours_start"
          type="time"
          size="lg"
          :required="!!values.hoursEnd"
          :custom-error="errorFor('working_hours_start')"
          class="profile-form-hours"
        />

        <Input
          v-model="values.hoursEnd"
          :label="$t('profile.working-hours-end')"
          name="working_hours_end"
          type="time"
          size="lg"
          :min="values.hoursStart || undefined"
          :required="!!values.hoursStart"
          :custom-error="errorFor('working_hours_end')"
          class="profile-form-hours"
        />
      </template>

      <slot :error-for="errorFor" />
    </FormPart>

    <FormPart
      v-if="
        cards
          ? shows('avatar') ||
            shows('language') ||
            shows('theme') ||
            $slots.after
          : true
      "
    >
      <FileInput
        v-if="shows('avatar') && cards"
        v-model="avatarFile"
        shape="circle"
        :label="$t('general.avatar')"
        :name="avatarField"
        :accept="avatarAccept"
        :max-file-size="avatarMaxKb"
        :placeholder-url="shownAvatar"
      />

      <template v-if="shows('language') || shows('theme')">
        <Divider v-if="!cards" />

        <LanguageSelect
          v-if="shows('language') && localeField"
          v-model="values.language"
          variant="field"
          :name="postName(localeField)"
          :custom-error="errorFor(localeField)"
        />

        <ThemeSelect
          v-if="shows('theme') && themeField"
          v-model="values.theme"
          variant="field"
          :name="postName(themeField)"
          :custom-error="errorFor(themeField)"
        />
      </template>

      <slot name="after" />
    </FormPart>

    <ErrorMessage :data="formError" />

    <Button
      variant="black"
      type="submit"
      :label="submitLabel || $t('general.save-changes')"
      icon="material-symbols:check"
      :loading="loading"
    />
  </Form>
</template>

<style>
.profile-form {
  max-width: var(--profile-form-max-width, 600px);

  .profile-form-name,
  .profile-form-hours {
    --form-col-width: var(--form-col-width-50);
  }

  /* Until FileInput takes a label style (the field contract for 3.0, Notion 424d8472e35d81e788fddca3c653a108) */
  .file-input-label {
    font-weight: var(--font-weight-semibold);
  }

  button[type='submit'] {
    margin-inline-start: auto;
    max-width: max-content;
    min-width: 180px;
  }
}

.profile-form--cards {
  --row-gap: var(--space-xl);
  --column-gap: var(--space-xl);

  max-width: none;

  .profile-form-card {
    flex: 2 1 28rem;
    min-inline-size: 0;

    &:last-of-type {
      flex: 1 1 22rem;
    }

    .form-content {
      --form-col-width: initial;
    }
  }

  /* The legends' size beside it; until FileInput takes a label style, as the weight above */
  .file-input-label {
    font-size: var(--font-size-md);
  }

  @container (min-width: 32rem) {
    .profile-form-phone {
      --form-col-width: var(--form-col-width-33);
    }

    .profile-form-linkedin {
      --form-col-width: var(--form-col-width-67);
    }

    .profile-form-days {
      --form-col-width: var(--form-col-width-50);
    }

    .profile-form-hours {
      --form-col-width: var(--form-col-width-25);
    }
  }
}
</style>
