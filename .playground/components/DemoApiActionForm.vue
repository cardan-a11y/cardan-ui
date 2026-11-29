<script setup lang="ts">
/**
 * useApiAction() around two saves: a form with ErrorMessage, and a switch
 * that saves on change and rolls back when the save fails
 */
const name = ref('Grace');
const newsletter = ref(true);

const profile = useApiAction();
const subscription = useApiAction();

function patch(body: Record<string, unknown>) {
  return $fetch('/api/demo/profile', { method: 'PATCH', body });
}

async function save() {
  await profile.run(() => patch({ name: name.value }), {
    success: 'Your name was saved.',
  });
}

async function saveNewsletter(value?: boolean) {
  const result = await subscription.run(() => patch({ newsletter: value }), {
    success: value ? 'You get the newsletter.' : 'No more newsletter.',
    errorToast: true,
    onError: () => {
      newsletter.value = !value;
    },
  });
  // Refused while the last change still saves: the switch shows what is saved
  if (!result.ok && !('error' in result)) newsletter.value = !value;
}
</script>

<template>
  <div class="demo-api-action">
    <h3>A form that saves</h3>

    <Form @submit="save">
      <Input
        v-model="name"
        name="name"
        label="Name"
        instruction="Save the name Ada for a validation error, Server for a server error"
        required
      />

      <ErrorMessage :data="profile.errorData.value" />

      <Button
        type="submit"
        label="Save"
        icon="material-symbols:save-outline-rounded"
        :loading="profile.loading.value"
      />
    </Form>

    <hr class="demo-divider" />

    <h3>A switch that saves on change</h3>
    <p class="demo-hint">
      Turning it off fails: the switch turns back on and a red toast says why.
    </p>
    <Switch
      v-model="newsletter"
      label="Newsletter"
      @update:model-value="saveNewsletter"
    />
  </div>
</template>

<style>
.demo-api-action {
  display: grid;
  gap: 1rem;
  max-width: 400px;

  h3 {
    margin-block: 0;
  }
}
</style>
