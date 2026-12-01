/** Holds `dateTimeZone` at the server's zone until its HTML has hydrated */
export default defineNuxtPlugin({
  name: 'cardan-ui:time-zone',
  setup(nuxtApp) {
    if (!nuxtApp.payload.serverRendered) return;

    dateTimeZone.value = serverTimeZone;
    nuxtApp.hooks.hookOnce('app:suspense:resolve', () => {
      dateTimeZone.value = undefined;
    });
  },
});
