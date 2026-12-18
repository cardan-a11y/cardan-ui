function fill(
  endpoint: string | false,
  placeholder: string,
  value?: string | null,
): string | undefined {
  if (!endpoint) return undefined;
  if (!endpoint.includes(placeholder)) return endpoint;
  if (!value) return undefined;
  return endpoint.replaceAll(placeholder, encodeURIComponent(value));
}

/**
 * An endpoint of `cardanAuth.endpoints` with `{organization}` filled in,
 * encoded; `undefined` for an endpoint `false`, or for one with the
 * placeholder and no organisation. The organisation always comes from the
 * caller, never from the session.
 */
export function organizationPath(
  endpoint: string | false,
  organization?: string | null,
): string | undefined {
  return fill(endpoint, '{organization}', organization);
}

/** One member's address: `endpoints.users` with the organisation, then `/{uid}` */
export function memberPath(
  users: string | false,
  organization: string | null | undefined,
  uid: string | null | undefined,
): string | undefined {
  const list = organizationPath(users, organization);
  return list && uid ? `${list}/${encodeURIComponent(uid)}` : undefined;
}

/** A public invitation endpoint with `{invitation}` filled in, as `organizationPath()` does */
export function invitationPath(
  endpoint: string | false,
  invitation?: string | null,
): string | undefined {
  return fill(endpoint, '{invitation}', invitation);
}

/** The roles OrganizationUserEditForm and OrganizationUserDetails offer without a `roles` prop */
export const DEFAULT_MEMBER_ROLES = ['student', 'manager'];

/** A member's roles: `roles`, or the single `role` of an older answer */
export function rolesOfMember(member: OrganizationMember): string[] {
  return member.roles ?? (member.role ? [member.role] : []);
}

/**
 * Whether a manager who may give `roles` may change this member: none of
 * their roles is outside it. Else OrganizationUserEditForm shows the roles
 * read-only and OrganizationUserDetails offers no delete (an owner seen by a
 * manager, whose change or removal the API refuses with 403).
 */
export function canEditMemberRoles(
  member: OrganizationMember,
  roles: readonly string[],
): boolean {
  return rolesOfMember(member).every((role) => roles.includes(role));
}
