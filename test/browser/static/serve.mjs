/**
 * Builds test/fixtures/static-app, a static SPA on the layer, and serves it
 * as a static host does: the second web server of ../playwright.config.ts.
 */
import { serve } from '../../config/serve.mjs';

await serve({
  root: new URL('../../..', import.meta.url),
  name: 'cardan-ui-static',
  port: 3018,
  kit: () => import('nuxt/kit'),
  cwd: 'test/fixtures/static-app',
  envName: 'production',
  static: true,
});
