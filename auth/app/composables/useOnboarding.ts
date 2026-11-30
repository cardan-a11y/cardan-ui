type ProfileAnswer = { data: ProfileUser };

export const ORGANIZATION_ONBOARDING_SKIPPED_STORAGE =
  'cardan-auth:organization-onboarding-skipped';

// Throws where site data is blocked: the skip then lasts for this page only
function storage<T>(use: (store: Storage) => T): T | undefined {
  try {
    return use(sessionStorage);
  } catch {
    return undefined;
  }
}

/**
 * The onboarding steps, from the user payload's `onboarding`: the user's
 * profile (`endpoints.onboardingUser`), and the organisation's settings for a
 * manager whose organisation nobody has set up yet
 * (`endpoints.onboardingOrganization` and `endpoints.organization`). An
 * endpoint `false` and its step is never asked for. A skipped organisation
 * step is not asked again this session (guarded `sessionStorage`). The
 * completions throw on a failure: the dialogs run them through `useApiAction()`.
 */
export function useOnboarding() {
  const { client, user } = useAuth();
  const { endpoints } = useCardanAuthConfig();

  const data = computed(() => user.value?.data as ProfileUser | undefined);
  const organizationUid = computed(() => data.value?.organization_uid ?? '');

  // `undefined` until read: on the server there is no storage, and a cleared
  // state reads it again
  const skipped = useState<string | null | undefined>(
    'cardan-auth:organization-onboarding-skipped',
    () => undefined,
  );
  if (import.meta.client && skipped.value === undefined) {
    skipped.value =
      storage((store) =>
        store.getItem(ORGANIZATION_ONBOARDING_SKIPPED_STORAGE),
      ) ?? null;
  }

  const needsUserOnboarding = computed(
    () =>
      !!endpoints.onboardingUser &&
      !!data.value?.onboarding?.needs_user_onboarding,
  );

  const needsOrganizationOnboarding = computed(
    () =>
      !!endpoints.onboardingOrganization &&
      !!endpoints.organization &&
      !!organizationUid.value &&
      !!data.value?.onboarding?.needs_organization_onboarding,
  );

  const asksOrganizationOnboarding = computed(
    () =>
      needsOrganizationOnboarding.value &&
      skipped.value !== organizationUid.value,
  );

  /** `endpoints.organization` with the user's organisation in it */
  const organizationEndpoint = computed(() =>
    endpoints.organization && organizationUid.value
      ? endpoints.organization.replace(
          '{organization}',
          encodeURIComponent(organizationUid.value),
        )
      : undefined,
  );

  function skipOrganizationOnboarding() {
    skipped.value = organizationUid.value;
    storage((store) =>
      store.setItem(
        ORGANIZATION_ONBOARDING_SKIPPED_STORAGE,
        organizationUid.value,
      ),
    );
  }

  /** Forgets a skip, for the next person on a shared machine */
  function forgetOrganizationSkip() {
    skipped.value = null;
    storage((store) =>
      store.removeItem(ORGANIZATION_ONBOARDING_SKIPPED_STORAGE),
    );
  }

  async function complete(endpoint: string | false, apply: boolean) {
    if (!endpoint) return undefined;
    const answer = await client<ProfileAnswer>(endpoint, { method: 'POST' });
    if (apply && answer?.data) user.value = answer as never;
    return answer;
  }

  /**
   * Marks the profile step done and answers the user, who becomes the user
   * at once; with `apply: false` the caller does that, once its dialog has
   * closed (the user's language applies on the spot)
   */
  async function completeUserOnboarding({ apply = true } = {}) {
    if (!needsUserOnboarding.value) return undefined;
    return complete(endpoints.onboardingUser, apply);
  }

  /** Marks the organisation step done; the answer becomes the user */
  async function completeOrganizationOnboarding() {
    if (needsOrganizationOnboarding.value) {
      await complete(endpoints.onboardingOrganization, true);
    }
  }

  return {
    needsUserOnboarding,
    needsOrganizationOnboarding,
    asksOrganizationOnboarding,
    organizationEndpoint,
    skipOrganizationOnboarding,
    forgetOrganizationSkip,
    completeUserOnboarding,
    completeOrganizationOnboarding,
  };
}
