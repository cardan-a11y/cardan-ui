type ProfileAnswer = { data: AuthUser };

const isProfileAnswer = (value: unknown): value is ProfileAnswer =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as { data?: unknown }).data === 'object' &&
  (value as { data?: unknown }).data !== null;

/** `{ settings: { theme: 'dark' } }` from `settings.theme` and `'dark'` */
function nested(path: string, value: unknown): Record<string, unknown> {
  return path
    .split('.')
    .reduceRight<unknown>((inner, key) => ({ [key]: inner }), value) as Record<
    string,
    unknown
  >;
}

/**
 * Saves a change to the signed-in user's profile: `save(changes)` sends
 * `changes` as JSON to `cardanAuth.endpoints.profile` with `profileMethod`
 * through `useApiAction()` (its options pass on), and puts an answer of
 * `{ data }` into `useAuth().user`. Nothing without a user or with the
 * endpoint `false`. Saves run one after another; only the last one's answer
 * becomes the user, so a quick second choice is not undone by the first.
 * `fieldFor()` names the profile field of the language (`localeFields[0]`)
 * or the theme (`themeField`), `undefined` when unset. AccountMenu saves its
 * selects through it.
 */
export function useProfileSave() {
  const { client, user } = useAuth();
  const config = useCardanAuthConfig();
  const { run, loading, errorData } = useApiAction();

  let queue: Promise<unknown> = Promise.resolve();
  let latest = 0;
  const pending = ref(0);

  function fieldFor(kind: 'locale' | 'theme'): string | undefined {
    if (kind === 'locale') return config.localeFields[0] || undefined;
    return config.themeField || undefined;
  }

  async function send(
    changes: Record<string, unknown>,
    options: ApiActionOptions<ProfileAnswer>,
    ticket: number,
  ): Promise<ApiActionResult<ProfileAnswer>> {
    const endpoint = config.endpoints.profile;
    if (!endpoint || !user.value) return { ok: false };

    const result = await run(
      () =>
        client<ProfileAnswer>(endpoint, {
          method: config.profileMethod,
          body: changes,
        }),
      options,
    );
    if (result.ok && ticket === latest && isProfileAnswer(result.data)) {
      user.value = result.data;
    }
    return result;
  }

  function save(
    changes: Record<string, unknown>,
    options: ApiActionOptions<ProfileAnswer> = {},
  ): Promise<ApiActionResult<ProfileAnswer>> {
    if (!config.endpoints.profile || !user.value) {
      return Promise.resolve({ ok: false });
    }

    const ticket = ++latest;
    pending.value++;
    const result = queue
      .then(() => send(changes, options, ticket))
      .finally(() => pending.value--);
    queue = result.catch(() => undefined);
    return result;
  }

  /** `save()` of one field at a dotted path: `saveField('settings.theme', 'dark')` */
  function saveField(
    path: string,
    value: unknown,
    options: ApiActionOptions<ProfileAnswer> = {},
  ) {
    return save(nested(path, value), options);
  }

  return {
    save,
    saveField,
    fieldFor,
    /** Saves sent or waiting their turn */
    pending: readonly(pending),
    loading,
    errorData,
  };
}
