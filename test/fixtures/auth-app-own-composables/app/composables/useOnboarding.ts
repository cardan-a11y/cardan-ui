// cardan-academy-nuxt's own until it adopts 2.7, without the layer's `forgetOrganizationSkip()`
export function useOnboarding() {
  return { needsUserOnboarding: ref(false) };
}
