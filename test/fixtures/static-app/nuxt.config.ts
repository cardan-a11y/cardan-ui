// The static SPA of test/browser/static/. A plain object: the playground's
// typecheck includes this file without this app's auto-imports
export default {
  extends: ['../../..'],
  ssr: false,
  icon: { provider: 'none' },
  // The import map is an inline script (README, "A static SPA under a strict CSP")
  experimental: { entryImportMap: false },
  compatibilityDate: '2026-04-03',
};
