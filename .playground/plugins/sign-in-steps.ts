const STEPS = {
  signInState: '/api/v1/auth/login/state',
  signInEmail: '/api/v1/auth/login/email',
  signInFirstTime: '/api/v1/auth/login/first-time',
  signInPasswordStep: '/api/v1/auth/login/password-step',
  signInRestart: '/api/v1/auth/login/restart',
};

const ONE_STEP = Object.fromEntries(
  Object.keys(STEPS).map((key) => [key, false]),
);

// The demo of the sign-in in steps: `?steps=on` or `off` on a link switches it, a cookie keeps it
export default defineNuxtPlugin(() => {
  const inSteps = useCookie<boolean>('demo-sign-in-steps', {
    default: () => false,
  });

  const apply = () =>
    updateAppConfig({
      cardanAuth: { endpoints: inSteps.value ? STEPS : ONE_STEP },
    });
  apply();

  addRouteMiddleware(
    'demo-sign-in-steps',
    (to) => {
      if (to.query.steps !== 'on' && to.query.steps !== 'off') return;
      inSteps.value = to.query.steps === 'on';
      apply();
    },
    { global: true },
  );
});
