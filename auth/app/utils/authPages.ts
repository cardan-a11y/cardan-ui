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

/** A path as vue-router matches it: without query and hash, in any letter case */
const pathnameOf = (path: string) => path.split(/[?#]/, 1)[0]!.toLowerCase();

const withoutTrailingSlash = (pathname: string) =>
  pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname;

/** Whether two paths open the same page: compared as vue-router does, like `isAuthPage()` */
export function isSamePath(one: string, other: string): boolean {
  const [a, b] = [one, other].map((path) =>
    withoutTrailingSlash(pathnameOf(path)),
  );
  return a === b;
}

/** Whether a path is one of `pages`, where an entry that ends in `/` is a prefix */
export function matchesPage(path: string, pages: readonly string[]): boolean {
  return pages.some((page) =>
    page.endsWith('/')
      ? pathnameOf(path).startsWith(page.toLowerCase())
      : isSamePath(path, page),
  );
}

/** Where a sign-in goes without a page of its own to go to */
export function startPage(): string {
  return useSanctumConfig().redirect.onLogin || '/';
}

/** Where `/unreachable` leads once the API answers: the page in its `?redirect=`, else the start page */
export function unreachableReturnTarget(requested: unknown): string {
  return appPath(requested) ?? startPage();
}

/** `/unreachable`, leading on to `target` once the API answers */
export function unreachableLocation(target: string): string {
  return `${UNREACHABLE_PAGE}?${new URLSearchParams({ redirect: target })}`;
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
