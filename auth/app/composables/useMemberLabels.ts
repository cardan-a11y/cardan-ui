const PLAIN_ROLES = new Set(['member', 'student']);

/**
 * The labels the organisation components share: a role's (the `roleLabel`
 * override's, else the layer's `organization.roles.<role>`, else the value
 * itself), a role chip's colour (neutral for a plain member, purple for a
 * role with more rights) and a language's own name, from the app's i18n locales.
 */
export function useMemberLabels(
  roleLabel: () => ((role: string) => string | undefined) | undefined,
) {
  const { t, te, locales } = useI18n();

  function roleText(role: string): string {
    const own = roleLabel()?.(role);
    if (own) return own;
    const key = `organization.roles.${role}`;
    return te(key) ? t(key) : role;
  }

  function roleColor(role: string): BaseColor {
    return PLAIN_ROLES.has(role) ? 'default' : 'purple';
  }

  function languageName(code: string): string {
    return locales.value.find((locale) => locale.code === code)?.name ?? code;
  }

  return { roleText, roleColor, languageName };
}
