const ROLES = ['student', 'manager'];
const LOCALES = ['nl', 'en'];

// 201 with `meta.refused`, or a 422 on `emails.<n>` when none could be invited
export default defineEventHandler(async (event) => {
  const profile = readDemoProfile(event);
  if (!profile) return { message: 'Unauthenticated.' };

  const body = await readBody<{
    emails?: unknown;
    role?: unknown;
    locale?: unknown;
  }>(event);
  await new Promise((resolve) => setTimeout(resolve, 400));

  const emails = Array.isArray(body?.emails) ? body.emails : [];
  if (!emails.length || emails.length > 50) {
    return demoValidationError(event, [
      { field: 'emails', detail: 'Enter between 1 and 50 addresses.' },
    ]);
  }
  if (!ROLES.includes(String(body.role))) {
    return demoValidationError(event, [
      { field: 'role', detail: 'The selected role is invalid.' },
    ]);
  }
  const locale = body.locale ? String(body.locale) : null;
  if (locale && !LOCALES.includes(locale)) {
    return demoValidationError(event, [
      { field: 'locale', detail: 'The selected locale is invalid.' },
    ]);
  }

  const existing = readDemoInvitations(event);
  const invited: ReturnType<typeof newDemoInvitation>[] = [];
  const refused: { index: number; email: string; detail: string }[] = [];

  emails.forEach((value, index) => {
    const email = String(value).trim().toLowerCase();
    const detail =
      email === REFUSED_EMAIL
        ? 'This address cannot be invited.'
        : DEMO_MEMBERS.some((member) => member.email === email)
          ? 'This person is already a member of the organization.'
          : existing.some(
                (invitation) =>
                  invitation.email === email && invitation.status === 'open',
              )
            ? 'There already is an open invitation for this address.'
            : undefined;
    if (detail) refused.push({ index, email, detail });
    else
      invited.push({
        ...newDemoInvitation(email, String(body.role), locale),
        invited_by_name: profile.name,
      });
  });

  if (!invited.length) {
    return demoValidationError(
      event,
      refused.map(({ index, detail }) => ({
        field: `emails.${index}`,
        detail,
      })),
    );
  }

  writeDemoInvitations(event, [...invited, ...existing]);
  setResponseStatus(event, 201);
  return { data: invited, meta: { refused } };
});
