/** The page in place of the login page while the API does not say who the user is */
export const UNREACHABLE_PAGE = '/unreachable';

/**
 * The layer's sign-in pages, for `isAuthPage()`: the frame an app shows
 * without navigation.
 */
export const AUTH_PAGES: readonly string[] = [
  '/login',
  '/forgot-password',
  '/reset-password',
  '/reset-password/',
  '/two-factor-authentication',
  '/mfa-setup',
  UNREACHABLE_PAGE,
];

/**
 * Whether a path, with or without its query and hash, is a sign-in page: one
 * of `AUTH_PAGES` or of the app's `cardanAuth.authPages`, where an entry that
 * ends in `/` is a prefix (`/invitations/` matches `/invitations/abc`). Letter
 * case and a trailing slash are ignored, as vue-router does: `/Login/` is `/login`.
 */
export function isAuthPage(path: string): boolean {
  return matchesPage(path, AUTH_PAGES) || isAppAuthPage(path);
}

/** Whether a path is one of the app's own `cardanAuth.authPages`, not the layer's */
export function isAppAuthPage(path: string): boolean {
  return matchesPage(path, useCardanAuthConfig().authPages);
}

/**
 * What `?redirect=` may hold to come back to `fullPath`: from a sign-in page,
 * whose address can hold a token, only the destination it already had.
 */
export function returnPath(fullPath: string): string | undefined {
  if (!isAuthPage(fullPath)) return fullPath;

  const { searchParams } = new URL(fullPath, 'http://localhost');
  return searchParams.get('redirect') ?? undefined;
}

function matchesPage(path: string, pages: readonly string[]): boolean {
  const pathname = path.split(/[?#]/, 1)[0]!.toLowerCase();
  const trimmed =
    pathname.length > 1 && pathname.endsWith('/')
      ? pathname.slice(0, -1)
      : pathname;

  return pages
    .map((page) => page.toLowerCase())
    .some((page) =>
      page.endsWith('/') ? pathname.startsWith(page) : trimmed === page,
    );
}

/** Where `/unreachable` leads once the API answers: the page in its `?redirect=`, else `onLogin` */
export function unreachableReturnTarget(requested: unknown): string {
  return appPath(requested) ?? (useSanctumConfig().redirect.onLogin || '/');
}

/** A `?redirect=` as a path of this app; `undefined` for anything the browser would take elsewhere */
export function appPath(requested: unknown): string | undefined {
  if (typeof requested !== 'string' || !requested.startsWith('/')) return;

  const base = 'http://localhost';
  let url: URL;
  let decoded: string;
  try {
    url = new URL(requested, base);
    decoded = decodeURIComponent(url.pathname);
  } catch {
    return;
  }

  if (url.origin !== base || /^\/\s*[/\\]/.test(decoded)) return;
  return url.pathname + url.search + url.hash;
}
