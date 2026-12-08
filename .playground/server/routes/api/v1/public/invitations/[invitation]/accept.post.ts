const NAME_FIELDS = ['first_name', 'last_name'];

// Accepts an invitation; a first or last name of `wrong` is refused with a 422
export default defineEventHandler(async (event) => {
  const found = await readDemoInvitationLink(event);
  await new Promise((resolve) => setTimeout(resolve, 400));
  if (!found) return demoInvalidLink(event);

  const { link, body } = found;
  if (link.requires_account_details) {
    const refused = NAME_FIELDS.filter((field) => body[field] === 'wrong');
    if (refused.length) {
      return demoValidationError(
        event,
        refused.map((field) => ({
          field,
          detail: `The ${field.replace(/_/g, ' ')} is not accepted.`,
        })),
      );
    }
  }

  return {
    data: {
      outcome: link.requires_account_details
        ? 'account_created'
        : 'already_member',
      email: link.email,
      organization_name: 'Demo Organization',
      message: 'The invitation was accepted.',
      login_url: '/login',
    },
  };
});
