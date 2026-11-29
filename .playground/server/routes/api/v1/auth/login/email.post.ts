// An address with `first` gets the first-time step, `busy` the limit, any other the password
export default defineEventHandler(async (event) => {
  const { email = '' } = await readBody<{ email?: string }>(event);

  if (email.startsWith('busy')) {
    setResponseStatus(event, 429);
    setResponseHeader(event, 'Retry-After', 60);
    return {
      errors: [
        {
          status: '429',
          title: 'Too Many Requests',
          detail: 'Too Many Attempts.',
        },
      ],
    };
  }

  const step = email.startsWith('first') ? 'first_time' : 'password';
  return answerSignIn(event, { step, email, sent_to: null });
});
