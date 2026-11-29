// The static SPA of test/browser/static/
export default defineNuxtConfig({
  extends: ['../../..'],
  ssr: false,
  icon: { provider: 'none' },
  // The import map is an inline script (README, "A static SPA under a strict CSP")
  experimental: { entryImportMap: false },
  compatibilityDate: '2026-04-03',
});
