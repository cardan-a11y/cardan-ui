export default defineAppConfig({
  cardanAuth: {
    // The Academy's profile fields, so the menu save and ProfileForm's language
    // and theme fields show in the demo
    localeFields: ['preferred_locale'],
    themeField: 'settings.theme',
    changePasswordPage: '/auth/account#auth-password',
    authPages: ['/auth/invitation'],
  },
});
