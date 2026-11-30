// The Academy's profile fields, so the menu save and ProfileForm's language
// and theme fields show in the demo
export default defineAppConfig({
  cardanAuth: {
    localeFields: ['preferred_locale'],
    themeField: 'settings.theme',
  },
});
