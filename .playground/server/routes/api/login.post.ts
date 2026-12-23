export default defineEventHandler(async (event) => {
  const { email, password } = await readBody<{
    email?: string;
    password?: string;
  }>(event);

  if (password === 'wrong') {
    // The body Laravel sends for a failed validation, not H3's error format
    setResponseStatus(event, 422);
    return {
      message: 'These credentials do not match our records.',
      errors: {
        email: ['These credentials do not match our records.'],
      },
    };
  }

  // The API forgets the steps once the password is accepted
  forgetSignIn(event);
  chooseDemoUser(event, email);
  return { two_factor: true };
});
