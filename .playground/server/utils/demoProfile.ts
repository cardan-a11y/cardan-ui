import type { H3Event } from 'h3';

/**
 * The mock API's profile and organisation, kept in cookies as the sign-in
 * state is: the identity, the profile routes and the onboarding answer the
 * same user. A visitor gets a 401, as from a real API.
 */
const PROFILE_COOKIE = 'demo-profile';
const ORGANIZATION_COOKIE = 'demo-organization';

const DEMO_PROFILE = {
  uid: 'demo-user',
  name: 'Demo User',
  first_name: 'Demo',
  last_name: 'User',
  email: 'demo@example.com',
  // Empty: a sign-in leaves the playground's language and color mode as they are
  preferred_locale: null as string | null,
  settings: { theme: null as string | null },
  job_function: null as string | null,
  description: null as string | null,
  phone_number: null as string | null,
  linkedin_url: null as string | null,
  working_days: [] as string[],
  working_hours_start: null as string | null,
  working_hours_end: null as string | null,
  avatar_url: null as string | null,
  // The Auditor's picture
  image: null as string | null,
  organization_uid: 'demo-org',
  // Keeps the MFA setup page reachable after signing in
  mfa_enabled: false,
  onboarding: {
    needs_user_onboarding: true,
    organization_onboarding_applicable: true,
    needs_organization_onboarding: true,
  },
};

export type DemoProfile = typeof DEMO_PROFILE;

/** A second account, for another user who signs in in the same browser */
const OTHER_PROFILE: DemoProfile = {
  ...DEMO_PROFILE,
  uid: 'other-user',
  name: 'Other User',
  first_name: 'Other',
  email: 'other@example.com',
};

const DEMO_ORGANIZATION = {
  uid: 'demo-org',
  name: 'Demo Organization',
  default_locale: null as string | null,
  mfa_required: false,
  anonymize_student_profiles_when_idle: false,
};

function read<T>(event: H3Event, cookie: string, fallback: T): T {
  try {
    return { ...fallback, ...JSON.parse(getCookie(event, cookie) ?? '') };
  } catch {
    return structuredClone(fallback);
  }
}

function write(event: H3Event, cookie: string, value: unknown) {
  setCookie(event, cookie, JSON.stringify(value), {
    path: '/',
    sameSite: 'lax',
  });
}

/** The profile, or `undefined` with a 401 for a visitor */
export function readDemoProfile(event: H3Event): DemoProfile | undefined {
  if (!demoSessionStatus(event).data.signed_in) {
    setResponseStatus(event, 401);
    return undefined;
  }
  return read(event, PROFILE_COOKIE, DEMO_PROFILE);
}

export function writeDemoProfile(event: H3Event, profile: DemoProfile) {
  write(event, PROFILE_COOKIE, profile);
  return { data: profile };
}

/** Whose session the sign-in starts: `other@example.com` is a second user, any other address the demo user */
export function chooseDemoUser(event: H3Event, email?: string) {
  const { uid } = read(event, PROFILE_COOKIE, DEMO_PROFILE);
  const next = email === OTHER_PROFILE.email ? OTHER_PROFILE : DEMO_PROFILE;
  if (uid === next.uid) return;

  forgetDemoProfile(event);
  if (next === OTHER_PROFILE) writeDemoProfile(event, OTHER_PROFILE);
}

export function readDemoOrganization(event: H3Event) {
  return read(event, ORGANIZATION_COOKIE, DEMO_ORGANIZATION);
}

export function writeDemoOrganization(
  event: H3Event,
  organization: typeof DEMO_ORGANIZATION,
) {
  write(event, ORGANIZATION_COOKIE, organization);
  return { data: organization };
}

/** MFA switched on or off for a signed-in user; the dialogs on /auth also work for a visitor */
export function setDemoMfa(event: H3Event, enabled: boolean) {
  if (!demoSessionStatus(event).data.signed_in) return;
  writeDemoProfile(event, {
    ...read(event, PROFILE_COOKIE, DEMO_PROFILE),
    mfa_enabled: enabled,
  });
}

/** Forgets the profile's changes, at sign-out */
export function forgetDemoProfile(event: H3Event) {
  deleteCookie(event, PROFILE_COOKIE, { path: '/' });
  deleteCookie(event, ORGANIZATION_COOKIE, { path: '/' });
  deleteCookie(event, INVITATIONS_COOKIE, { path: '/' });
  deleteCookie(event, MEMBERS_COOKIE, { path: '/' });
}

/** `settings[theme]` and `working_days[]` of a form post, nested as Laravel reads them */
function nestPost(parts: { name?: string; data: Buffer; filename?: string }[]) {
  const body: Record<string, unknown> = {};
  for (const part of parts) {
    if (!part.name || part.filename !== undefined) continue;
    const path = part.name.replace(/\]/g, '').split('[');
    const list = path.at(-1) === '';
    if (list) path.pop();
    let target = body;
    for (const key of path.slice(0, -1)) {
      target = (target[key] ??= {}) as Record<string, unknown>;
    }
    const value = part.data.toString('utf8');
    const last = path.at(-1)!;
    if (list) ((target[last] ??= []) as unknown[]).push(value);
    else target[last] = value;
  }
  return body;
}

/** The body of a profile save: JSON, or a multipart post with a file */
export async function readProfileBody(event: H3Event) {
  const type = getRequestHeader(event, 'content-type') ?? '';
  if (!type.startsWith('multipart/form-data')) {
    return { body: (await readBody<Record<string, unknown>>(event)) ?? {} };
  }
  const parts = (await readMultipartFormData(event)) ?? [];
  return {
    body: nestPost(parts),
    file: parts.find((part) => part.filename !== undefined && part.data.length),
  };
}

const TEXT_FIELDS = [
  'name',
  'first_name',
  'last_name',
  'email',
  'preferred_locale',
  'language',
  'job_function',
  'description',
  'phone_number',
  'linkedin_url',
  'working_hours_start',
  'working_hours_end',
] as const;

/**
 * Saves a profile change. A text field of `wrong` is refused with a 422 on
 * that field, in the JSON:API envelope of the Academy's and All-Access's
 * `/api/v1`.
 */
export async function saveDemoProfile(event: H3Event) {
  const profile = readDemoProfile(event);
  if (!profile) return { message: 'Unauthenticated.' };

  const { body, file } = await readProfileBody(event);
  await new Promise((resolve) => setTimeout(resolve, 400));

  // Laravel routes a `POST` to the profile's `PUT` or `PATCH` by `_method` only
  if (
    event.method === 'POST' &&
    !['PUT', 'PATCH'].includes(String(body._method))
  ) {
    setResponseStatus(event, 405);
    return {
      message: 'The POST method is not supported for route api/v1/profile.',
    };
  }

  const refused = TEXT_FIELDS.filter((field) => body[field] === 'wrong');
  if (refused.length) {
    setResponseStatus(event, 422);
    setResponseHeader(event, 'Content-Type', 'application/vnd.api+json');
    return {
      errors: refused.map((field) => ({
        status: '422',
        title: 'Unprocessable Entity',
        detail: `The ${field.replace(/_/g, ' ')} is not accepted.`,
        source: { parameter: field },
      })),
    };
  }

  for (const field of TEXT_FIELDS) {
    if (field in body) {
      (profile as Record<string, unknown>)[field] = body[field] || null;
    }
  }
  if (Array.isArray(body.working_days)) {
    profile.working_days = body.working_days as string[];
  }
  const settings = body.settings as { theme?: string } | undefined;
  if (settings?.theme)
    profile.settings = { ...profile.settings, theme: settings.theme };
  if (body.first_name !== undefined || body.last_name !== undefined) {
    profile.name = [profile.first_name, profile.last_name]
      .filter(Boolean)
      .join(' ');
  }
  // The cookie cannot hold a picture: the playground's icon stands in for it
  if (file) profile.avatar_url = '/favicon.svg';

  return writeDemoProfile(event, profile);
}
