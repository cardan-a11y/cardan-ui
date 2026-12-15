---
paths:
  - "app/components/{Dialog,MobileMenu,Tooltip,Popover,UserMenu,FocusLoop,ConfirmDialog,ConfirmDialogHost,MenuList,MenuListTooltip}.vue"
  - "app/composables/{useDialog,useConfirm,useBackdropClick,useFocusLeave}.ts"
  - ".playground/pages/{dialog,confirm-dialog,tooltip}.vue"
  - ".playground/pages/dialog/**"
  - "test/components/{Dialog,MobileMenu,Tooltip,Popover,UserMenu,FocusLoop,ConfirmDialog,MenuList}.test.ts"
  - "test/composables/{useDialog,useFocusLeave}.test.ts"
  - "test/browser/{dialog,dialog-sheet,popover,usermenu,menu-list,confirm-dialog,hidden}.spec.ts"
---

# Dialogs, popovers and menus

- **Dialog** is a native `<dialog>`, opened and closed through its exposed `openDialog()` and `closeDialog()` (which resolves once the exit animation has played and the dialog has closed; an open during it opens after it), and `--dialog-max-width` on its class sets its width (800px at the side by default; a centered dialog without it is as wide as its content).
- **MobileMenu** opens and closes the same way, and also closes when the route's path changes (`close-on-navigate`).
- **Tooltip** and **Popover** use the native Popover API and CSS anchor positioning (README has the browser baseline); Popover is a disclosure (a list of links or buttons, no menu roles), as is UserMenu on the same API: when it opens focus moves to its first item, Tab past the last leaves and closes it, Escape returns focus to the trigger; it has no sign-out dialog of its own: AccountMenu signs out through the auth layer's LogoutDialog.
- **MenuList** draws its lines itself, as an `hr.menu-list-divider` in the `li` (a separator in the list), its own 1px `border-block-start` in `--color-grey-light` with no height, not the template's `:where(hr)`, so forced colors draw it (`test/browser/menu-list.spec.ts`): after an item whose `group` differs from the next one's or with `divider: true`, never after the last item. An item with `items` starts its list with an `hr` of its own, also as the first item, unless the item before it ended with a line. The line's margin is MenuList's alone, per variant (`menu-list--<buttonVariant>` on the `ul`: none, `sidebar` 0.75rem), and `--menu-list-divider-space` sets it for a list: Popover sets 0.5rem; no other component styles MenuList's `hr`. It is never a Divider, whose `collapse` would hide a line that is the last child of its `li`.
- **FocusLoop** keeps Tab in a container and, when modal, makes the rest of the page `inert` while it is open (the component that can break a whole page: its tests in `test/components/FocusLoop.test.ts` cover every way it opens and closes).
- **ConfirmDialog** asks before an action, such as a delete: an alertdialog on Dialog whose focus starts on Cancel (Dialog's `focus-cancel`). With `challenge` the user types a digit first, and focus starts as in any Dialog, or in that field with `autofocus`. `confirm` asks its owner to act, who closes it or shows the failure in `error`; every other way out emits `cancel`. From script, `useConfirm().confirm({ label, description, onConfirm: () => deleteAudit(audit) })` opens the one **ConfirmDialogHost** renders, which a project mounts once in its layout. The rule: the action travels with the request, as a function that closes over its item, so nothing shared holds an item or decides which handler runs; a second `confirm()` while one is open resolves `false`.
- `useDialog(key)` holds a dialog's ref under a key, so one component binds it to its Dialog or MobileMenu and any other opens it with `useDialog(key).open()` (one mounted dialog per key; a project lists its keys in the global `DialogKeys` interface to make a typo a type error, and the auth layer's are `auth:*`).
