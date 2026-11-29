export default defineEventHandler((event) =>
  answerSignIn(event, { step: 'email', email: null, sent_to: null }),
);
