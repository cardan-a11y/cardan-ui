// The static SPA of test/browser/static/
export default defineNuxtConfig({
  extends: ['../../..'],
  ssr: false,
  icon: { provider: 'none' },
  compatibilityDate: '2026-04-03',
});
