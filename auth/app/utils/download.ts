/**
 * Fetches `url` with the session's client and saves the answer as `fileName`
 * (CORS hides the API's `Content-Disposition`, so the caller names the file).
 *
 * A failure is thrown, the client's own error with its status and headers,
 * and nothing is saved; a JSON body that came as a blob is parsed in place, so
 * `extractApiError()` reads its message and language. A body that is no JSON
 * leaves it empty. A loading state and a guard against a second click are the
 * caller's.
 */
export async function fetchDownload(url: string, fileName: string) {
  const client = useSanctumClient();

  try {
    const blob = await client<Blob, 'blob'>(url, { responseType: 'blob' });
    saveLayerBlob(blob, fileName);
  } catch (error) {
    await parseBlobBody(error);
    throw error;
  }
}

async function parseBlobBody(error: unknown) {
  const response = (error as { response?: { _data?: unknown } } | null)
    ?.response;
  if (!(response?._data instanceof Blob)) return;

  try {
    response._data = JSON.parse(await response._data.text());
  } catch {
    response._data = undefined;
  }
}
