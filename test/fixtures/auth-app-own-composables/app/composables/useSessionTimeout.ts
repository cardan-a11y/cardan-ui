// cardan-academy-nuxt's own, without the layer's `end()`
export function useSessionTimeout() {
  return { state: ref<'active' | 'warning' | 'expired'>('active') };
}
