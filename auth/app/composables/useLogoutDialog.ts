/**
 * Opens the sign-out confirmation. Mount `<LogoutDialog />` once, in your
 * layout, and open it from anywhere with `useLogoutDialog().open()`, also
 * from a menu item: close the menu first (UserMenu's `hideMenu()`).
 */
export function useLogoutDialog() {
  const nuxtApp = useNuxtApp();
  const { signOut } = useAuth();

  const {
    dialogRef: logoutDialogRef,
    open: openDialog,
    close: closeDialog,
  } = useLayerDialog('auth:logout');

  /**
   * Opens the dialog one task later, once a closing menu has handed focus
   * back to its trigger: the dialog returns focus where it was when it
   * opened. Resolves once it is open; without a mounted dialog it does
   * nothing (development warns).
   */
  function open(): Promise<void> {
    return new Promise((resolve) => {
      setTimeout(() => {
        openDialog();
        resolve();
      });
    });
  }

  /**
   * Signs out with `useAuth().signOut()`, also of an ended session, and closes
   * the dialog on `sanctum:logout`, before the app leaves the page; throws when
   * the API refuses.
   */
  async function handleLogout() {
    const unhook = nuxtApp.hook('sanctum:logout', closeDialog);
    try {
      await signOut();
    } finally {
      unhook();
    }

    await closeDialog();
  }

  return {
    logoutDialogRef,
    open,
    handleLogout,
  };
}
