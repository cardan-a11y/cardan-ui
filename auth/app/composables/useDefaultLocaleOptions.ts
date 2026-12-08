/**
 * The choices for an organisation's `default_locale`: none, then each
 * language the app offers, in its own name. OrganizationOnboardingDialog and
 * OrganizationSettingsForm share them.
 */
export function useDefaultLocaleOptions() {
  const { t, locales } = useI18n();

  return computed(() => [
    { value: '', label: t('onboarding.default-locale-none') },
    ...locales.value.map((option) => ({
      value: option.code,
      label: option.name ?? option.code,
      lang: option.language ?? option.code,
    })),
  ]);
}
