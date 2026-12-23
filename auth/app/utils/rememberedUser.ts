import { tabStorage } from './tabStorage';
import { isSameUser } from './auth';

/** The sessionStorage key that says someone was signed in in this tab */
export const REMEMBERED_USER_STORAGE = 'cardan-auth:signed-in-user';

type RememberedUser = { uid?: unknown; id?: unknown };

/** Keeps that this user was signed in: their `uid`, else their `id`, and nothing else about them */
export function rememberUser(identity: unknown) {
  const { uid, id } = ((identity as { data?: RememberedUser }).data ??
    {}) as RememberedUser;

  tabStorage((store) =>
    store.setItem(
      REMEMBERED_USER_STORAGE,
      JSON.stringify(uid ? { uid } : { id }),
    ),
  );
}

export function forgetRememberedUser() {
  tabStorage((store) => store.removeItem(REMEMBERED_USER_STORAGE));
}

/** Whether the tab remembers a user who is not this one, or, for a guest (no `identity`), any user */
export function remembersOtherUser(identity?: unknown): boolean {
  const data = tabStorage((store) => {
    const kept = store.getItem(REMEMBERED_USER_STORAGE);
    return kept && (JSON.parse(kept) as RememberedUser);
  });
  if (!data) return false;

  return !identity || !isSameUser({ data }, identity);
}
