/** `sessionStorage`, or `undefined` where it throws: on the server and where site data is blocked */
export function tabStorage<T>(use: (store: Storage) => T): T | undefined {
  try {
    return use(sessionStorage);
  } catch {
    return undefined;
  }
}
