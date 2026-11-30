/** The save of the playground's useApiAction() demo: "Ada" is taken, "Server" fails */
export default defineEventHandler(async (event) => {
  const { name, newsletter } = await readBody<{
    name?: string;
    newsletter?: boolean;
  }>(event);
  await new Promise((resolve) => setTimeout(resolve, 600));

  if (name?.trim() === 'Server' || newsletter === false) {
    setResponseStatus(event, 500);
    return '<!doctype html><title>Server Error</title>';
  }

  if (name?.trim() === 'Ada') {
    setResponseStatus(event, 422);
    return {
      message: 'This name is taken. Choose another one.',
      errors: { name: ['This name is taken. Choose another one.'] },
    };
  }

  return { data: { name, newsletter } };
});
