<script setup lang="ts">
/**
 * What an app with sign-in mounts once, in its layout: LogoutDialog,
 * PasswordConfirmationDialog (`username` goes to it), SessionTimeoutDialog,
 * ConfirmDialogHost and ToastManager. Each opens from its own composable;
 * the session warning opens itself.
 */
const { username = undefined } = defineProps<{
  username?: string;
}>();
</script>

<template>
  <LogoutDialog />
  <PasswordConfirmationDialog :username="username" />
  <SessionTimeoutDialog />
  <ConfirmDialogHost />
  <ToastManager />
</template>
