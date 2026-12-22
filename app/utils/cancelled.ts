const cancelled = new WeakSet<object>();

/**
 * Marks an error as the user's own cancel of a step the request asked for,
 * such as the password. ConfirmDialogHost, `useErrorMessage()` and
 * `useApiAction()` show nothing for it.
 */
export function markCancelled(error: unknown) {
  if (error && typeof error === 'object') cancelled.add(error);
}

/** Whether a request failed because the user cancelled, which is no failure to show */
export function isCancelled(error: unknown): boolean {
  return !!error && typeof error === 'object' && cancelled.has(error);
}
