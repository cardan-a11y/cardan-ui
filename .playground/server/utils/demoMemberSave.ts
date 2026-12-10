import type { H3Event } from 'h3';

const TEXT_FIELDS = [
  'email',
  'first_name',
  'last_name',
  'name',
  'preferred_locale',
] as const;

/**
 * A manager's change to a member, for `PUT` and `PATCH`. A text field of
 * `wrong` is refused with a 422 on that field, as an empty list of roles is.
 */
export async function saveDemoMember(event: H3Event) {
  if (!readDemoProfile(event)) return { message: 'Unauthenticated.' };

  const uid = getRouterParam(event, 'uid') ?? '';
  const member = readDemoMembers(event).find((found) => found.uid === uid);
  if (!member) {
    setResponseStatus(event, 404);
    return { message: 'Not found.' };
  }

  const body = (await readBody<Record<string, unknown>>(event)) ?? {};
  await new Promise((resolve) => setTimeout(resolve, 400));

  const refused = TEXT_FIELDS.filter((field) => body[field] === 'wrong');
  if (refused.length) {
    return demoValidationError(
      event,
      refused.map((field) => ({
        field,
        detail: `The ${field.replace(/_/g, ' ')} is not accepted.`,
      })),
    );
  }
  if ('roles' in body && (!Array.isArray(body.roles) || !body.roles.length)) {
    return demoValidationError(event, [
      { field: 'roles', detail: 'Choose at least one role.' },
    ]);
  }

  const fields: Record<string, unknown> = {};
  for (const field of [...TEXT_FIELDS, 'roles', 'is_active']) {
    if (field in body) fields[field] = body[field];
  }
  if ('first_name' in body || 'last_name' in body) {
    fields.name = [
      body.first_name ?? member.first_name,
      body.last_name ?? member.last_name,
    ]
      .filter(Boolean)
      .join(' ');
  }
  writeDemoMember(event, uid, fields);
  return { data: { ...member, ...fields } };
}
