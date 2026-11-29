// cardan-academy-nuxt's own
export function isNetworkError(error: unknown) {
  return error === 'network';
}

export function isRetryableError(error: unknown) {
  return error === 'retry';
}
