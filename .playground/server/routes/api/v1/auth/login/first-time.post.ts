export default defineEventHandler((event) => {
  const state = readSignIn(event);
  if (state.step !== 'first_time') return answerSignIn(event, state, 409);

  return answerSignIn(event, { ...state, sent_to: maskEmail(state.email!) });
});
