import type { RouteLocationNormalized } from 'vue-router';
import { defineNuxtRouteMiddleware } from '#imports';

// Per navigation, by the object first asked for (`redirectedFrom` after a redirect; not `fullPath`,
// which two can share): error-origin.test.ts, "ends a navigation that middleware redirected", pins it.
type Navigation =
  | RouteLocationNormalized
  | NonNullable<RouteLocationNormalized['redirectedFrom']>;
/** With the address each one is heading to */
const navigations = new Map<Navigation, string>();

const navigationOf = (to: RouteLocationNormalized): Navigation =>
  to.redirectedFrom ?? to;

/** Whether route middleware of a navigation is running */
export function inMiddleware() {
  return navigations.size > 0;
}

/** Whether a running navigation asked for `fullPath` or was redirected to it */
export function isRequested(fullPath: string) {
  return [...navigations].some(
    ([asked, heading]) => asked.fullPath === fullPath || heading === fullPath,
  );
}

/** Ends a navigation the middleware started; the plugin calls it after each. */
export function endMiddleware(to?: RouteLocationNormalized) {
  if (to) navigations.delete(navigationOf(to));
  else navigations.clear();
}

export default defineNuxtRouteMiddleware((to) => {
  if (import.meta.client) navigations.set(navigationOf(to), to.fullPath);
});
