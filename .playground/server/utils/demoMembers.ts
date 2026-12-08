import type { H3Event } from 'h3';

/**
 * The mock API's members and invitations of the demo organisation, for
 * `/auth/organization`: a fixed list of members, and the invitations in a
 * cookie, forgotten at sign-out. `refused@example.com` and a member's address
 * are refused, as All-Access and the Academy refuse an address.
 */
export const INVITATIONS_COOKIE = 'demo-invitations';

/** An address the mock API refuses, to show `meta.refused` */
export const REFUSED_EMAIL = 'refused@example.com';

const FIRST_NAMES = [
  'Ada',
  'Grace',
  'Alan',
  'Edsger',
  'Barbara',
  'Donald',
  'Frances',
  'Tim',
  'Margaret',
  'Linus',
  'Radia',
  'Ken',
];
const LAST_NAMES = ['de Vries', 'Jansen', 'Bakker', 'Visser', 'Smit'];

export const DEMO_MEMBERS = Array.from({ length: 23 }, (_, index) => {
  const first = FIRST_NAMES[index % FIRST_NAMES.length]!;
  const last = LAST_NAMES[index % LAST_NAMES.length]!;
  return {
    uid: `member-${index + 1}`,
    name: `${first} ${last}`,
    email:
      `${first}.${last.replace(/\s/g, '')}${index + 1}@example.com`.toLowerCase(),
    roles: [index % 6 === 0 ? 'manager' : 'student'],
    preferred_locale: index % 3 === 0 ? 'en' : 'nl',
    mfa_enabled: index % 4 !== 1,
    mfa_required: index % 5 === 0,
    is_active: index % 7 !== 3,
  };
});

type DemoInvitation = {
  id: string;
  email: string;
  role: string;
  locale: string | null;
  status: 'open' | 'accepted' | 'revoked' | 'expired';
  invited_by_name: string;
  expires_at: string;
  last_sent_at: string;
};

// The cookie holds a few kilobytes: the newest invitations only
const MAX_KEPT = 12;
const DAY = 24 * 60 * 60 * 1000;

function invitation(
  id: string,
  email: string,
  fields: Partial<DemoInvitation> = {},
): DemoInvitation {
  return {
    id,
    email,
    role: 'student',
    locale: 'nl',
    status: 'open',
    invited_by_name: 'Demo User',
    expires_at: new Date(Date.now() + 30 * DAY).toISOString(),
    last_sent_at: new Date().toISOString(),
    ...fields,
  };
}

const START = [
  invitation('inv-1', 'new.colleague@example.com'),
  invitation('inv-2', 'manager.to.be@example.com', { role: 'manager' }),
  invitation('inv-3', 'too.late@example.com', {
    status: 'expired',
    expires_at: new Date(Date.now() - 2 * DAY).toISOString(),
  }),
];

export function readDemoInvitations(event: H3Event): DemoInvitation[] {
  try {
    const saved = JSON.parse(getCookie(event, INVITATIONS_COOKIE) ?? '');
    if (Array.isArray(saved)) return saved;
  } catch {
    // Not set yet: the starting list
  }
  return structuredClone(START);
}

export function writeDemoInvitations(
  event: H3Event,
  invitations: DemoInvitation[],
) {
  setCookie(
    event,
    INVITATIONS_COOKIE,
    JSON.stringify(invitations.slice(0, MAX_KEPT)),
    { path: '/', sameSite: 'lax' },
  );
}

export function newDemoInvitation(
  email: string,
  role: string,
  locale: string | null,
) {
  return invitation(
    `inv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    email,
    { role, locale },
  );
}

/** One page of a list with Laravel's `meta`, from `page` and `per_page` */
export function demoPage<T>(event: H3Event, items: T[]) {
  const query = getQuery(event);
  const perPage = Math.min(Math.max(Number(query.per_page) || 50, 1), 100);
  const lastPage = Math.max(Math.ceil(items.length / perPage), 1);
  const page = Math.max(Number(query.page) || 1, 1);
  const start = (page - 1) * perPage;
  const data = items.slice(start, start + perPage);
  const path = getRequestURL(event).pathname;

  return {
    data,
    meta: {
      current_page: page,
      from: data.length ? start + 1 : null,
      last_page: lastPage,
      links: [],
      path,
      per_page: perPage,
      to: data.length ? start + data.length : null,
      total: items.length,
    },
  };
}

/** A query's `filter[<key>]` */
export function demoFilter(event: H3Event, key: string): string {
  const value = getQuery(event)[`filter[${key}]`];
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

/** A 422 in the JSON:API envelope of the Academy's and All-Access's `/api/v1` */
export function demoValidationError(
  event: H3Event,
  errors: { field: string; detail: string }[],
) {
  setResponseStatus(event, 422);
  setResponseHeader(event, 'Content-Type', 'application/vnd.api+json');
  return {
    errors: errors.map(({ field, detail }) => ({
      status: '422',
      title: 'Unprocessable Entity',
      detail,
      source: { parameter: field },
    })),
  };
}
