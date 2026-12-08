import type { H3Event } from 'h3';

/**
 * The mock API's members and invitations of the demo organisation, for
 * `/auth/organization`: a fixed list of members, and the invitations in a
 * cookie, forgotten at sign-out. `refused@example.com` and a member's address
 * are refused, as All-Access and the Academy refuse an address.
 */
export const INVITATIONS_COOKIE = 'demo-invitations';

/** The changes to the members, as `{ changed, deleted }`, forgotten at sign-out */
export const MEMBERS_COOKIE = 'demo-members';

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

type DemoMember = (typeof DEMO_MEMBERS)[number] & {
  first_name?: string | null;
  last_name?: string | null;
};

type MemberChanges = {
  changed: Record<string, Partial<DemoMember>>;
  deleted: string[];
};

function readMemberChanges(event: H3Event): MemberChanges {
  try {
    const saved = JSON.parse(getCookie(event, MEMBERS_COOKIE) ?? '');
    if (saved && typeof saved === 'object') {
      return { changed: saved.changed ?? {}, deleted: saved.deleted ?? [] };
    }
  } catch {
    // Not set yet: no changes
  }
  return { changed: {}, deleted: [] };
}

function writeMemberChanges(event: H3Event, changes: MemberChanges) {
  setCookie(event, MEMBERS_COOKIE, JSON.stringify(changes), {
    path: '/',
    sameSite: 'lax',
  });
}

/** The members with the changes the demo made, without the deleted ones */
export function readDemoMembers(event: H3Event): DemoMember[] {
  const { changed, deleted } = readMemberChanges(event);
  return DEMO_MEMBERS.filter(({ uid }) => !deleted.includes(uid)).map(
    (member) => {
      const [first_name, ...rest] = member.name.split(' ');
      return {
        ...member,
        first_name,
        last_name: rest.join(' '),
        ...changed[member.uid],
      };
    },
  );
}

/** Saves a member's fields, or deletes them with `null` */
export function writeDemoMember(
  event: H3Event,
  uid: string,
  fields: Partial<DemoMember> | null,
) {
  const changes = readMemberChanges(event);
  if (fields) {
    changes.changed[uid] = { ...changes.changed[uid], ...fields };
  } else {
    changes.deleted.push(uid);
    changes.changed = Object.fromEntries(
      Object.entries(changes.changed).filter(([key]) => key !== uid),
    );
  }
  writeMemberChanges(event, changes);
}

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

/**
 * The invitation links of the accept demo, by id: one for an address without
 * an account, one for an existing account. The token `valid` opens either,
 * any other is a link that cannot be used.
 */
export const DEMO_INVITATION_LINKS: Record<
  string,
  { email: string; role: string; requires_account_details: boolean }
> = {
  'demo-new': {
    email: 'new.person@example.com',
    role: 'student',
    requires_account_details: true,
  },
  'demo-existing': {
    email: 'demo@example.com',
    role: 'manager',
    requires_account_details: false,
  },
};

export const DEMO_INVITATION_TOKEN = 'valid';

/** The 404 both APIs answer for every link that cannot be used */
export function demoInvalidLink(event: H3Event) {
  setResponseStatus(event, 404);
  setResponseHeader(event, 'Content-Type', 'application/vnd.api+json');
  return {
    errors: [
      {
        status: '404',
        title: 'Not Found',
        code: 'invitation_invalid',
        detail: 'This invitation link cannot be used.',
      },
    ],
  };
}

/** The invitation a link opens, or `undefined` for a link that cannot be used */
export async function readDemoInvitationLink(event: H3Event) {
  const body = await readBody<{ token?: unknown }>(event).catch(() => ({}));
  const link = DEMO_INVITATION_LINKS[getRouterParam(event, 'invitation') ?? ''];
  const token = (body as { token?: unknown } | undefined)?.token;
  return link && token === DEMO_INVITATION_TOKEN
    ? { link, body: body as Record<string, unknown> }
    : undefined;
}
