export default defineEventHandler((event) =>
  answerSignIn(event, readSignIn(event)),
);
