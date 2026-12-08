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
  if (!endpoint) return undefined;
  if (!endpoint.includes('{organization}')) return endpoint;
  if (!organization) return undefined;
  return endpoint.replaceAll(
    '{organization}',
    encodeURIComponent(organization),
  );
}
