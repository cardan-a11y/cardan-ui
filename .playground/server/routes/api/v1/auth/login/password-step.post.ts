export default defineEventHandler((event) => {
  const state = readSignIn(event);
  return answerSignIn(
    event,
    state.email ? { ...state, step: 'password' } : state,
  );
});
