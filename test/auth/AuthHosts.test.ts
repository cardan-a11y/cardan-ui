import { describe, it, expect } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { AuthHosts } from '#components';
import {
  useConfirm,
  useLayerDialog,
  useLogoutDialog,
  usePasswordConfirmation,
  useToast,
} from '#imports';
import { accessibleName } from '../a11y';
import { fortify, signIn, useScenario } from './fortify';
import { academy } from './scenarios';

/**
 * AuthHosts mounts what an app with sign-in needs once: each opens from its
 * own composable, the dialogs also from their `useDialog()` key, and the
 * session warning by itself.
 */
describe('AuthHosts', () => {
  useScenario(academy);

  async function mountHosts(remainingSeconds = 8 * 3600) {
    fortify({
      'GET /api/v1/session': () => ({
        data: {
          signed_in: true,
          kind: 'customer',
          timeout_seconds: 8 * 3600,
          remaining_seconds: remainingSeconds,
          warning_seconds: 120,
          ends_at_limit: true,
        },
      }),
    });
    signIn(academy.user());
    await mountSuspended(AuthHosts, { attachTo: document.body });
  }

  const openDialog = (name: string) =>
    Array.from(document.querySelectorAll('dialog[open]')).find(
      (dialog) => accessibleName(dialog) === name,
    );

  it('opens LogoutDialog from useLogoutDialog() and from its key', async () => {
    await mountHosts();

    await useLogoutDialog().open();
    await flushPromises();
    expect(openDialog('Sign out')).toBeDefined();

    await useLayerDialog('auth:logout').close();
    expect(openDialog('Sign out')).toBeUndefined();

    useLayerDialog('auth:logout').open();
    await flushPromises();
    expect(openDialog('Sign out')).toBeDefined();
  });

  it('opens PasswordConfirmationDialog from usePasswordConfirmation() and from its key', async () => {
    await mountHosts();

    const confirmed = usePasswordConfirmation().requestPasswordConfirmation();
    await flushPromises();
    expect(openDialog('Confirm your password')).toBeDefined();

    await useLayerDialog('auth:password-confirmation').close();
    await expect(confirmed).resolves.toBe(false);
    expect(openDialog('Confirm your password')).toBeUndefined();

    useLayerDialog('auth:password-confirmation').open();
    await flushPromises();
    expect(openDialog('Confirm your password')).toBeDefined();
  });

  it('shows a confirmation from useConfirm() and a toast from useToast()', async () => {
    await mountHosts();

    void useConfirm().confirm({
      label: 'Delete the audit?',
      onConfirm: () => {},
    });
    await flushPromises();
    expect(openDialog('Delete the audit?')).toBeDefined();

    useToast().createToast({ label: 'Saved' });
    await flushPromises();
    expect(
      document.querySelector('#teleports [aria-live]')?.textContent,
    ).toContain('Saved');
  });

  it('opens SessionTimeoutDialog by itself when the session is about to end', async () => {
    await mountHosts(90);
    await flushPromises();

    expect(openDialog('Your session is about to end')).toBeDefined();
  });
});
