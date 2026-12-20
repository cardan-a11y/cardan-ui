type JsonApiError = {
  code?: unknown;
  meta?: unknown;
  detail?: string;
  title?: string;
  source?: { parameter?: string; pointer?: string };
};

type ErrorBody = {
  message?: unknown;
  errors?: Record<string, string[]> | (JsonApiError | string)[];
  error?: unknown;
};

type ErrorSource = {
  response?: { _data?: unknown; headers?: Headers };
  headers?: Headers;
  _data?: unknown;
  data?: unknown;
  cause?: unknown;
};

/**
 * The error of a failed request to a Cardan API, for ErrorMessage, in
 * Laravel's shape `{ message, errors: { field: [...] }, language }`. JSON:API
 * envelopes and Statamic's failed form post are folded into it; messages that
 * name no field become the message, or `errors['']` next to field errors.
 * `language` is the `Content-Language`, else English.
 *
 * The first JSON:API error's `code` and `meta` come along as they are, for a
 * page that acts on why the API refused (`code === 'slot_unavailable'`, the
 * uid in `meta`); ErrorMessage does not show them. Absent when that error has
 * none, and in Laravel's shape.
 *
 * Takes what the fetch layer threw: an `ofetch` error, the error of
 * `useAsyncData` or `useFetch`, or a response or body of its own. Without a
 * message it is empty, or `{ offline: true }` when the browser was offline as
 * the request failed.
 */
export function extractApiError(error: unknown): ApiErrorData {
  let source = error as ErrorSource | null;
  const cause = source?.cause as ErrorSource | undefined;
  if (cause?.response) source = cause;

  const body = (source?.response?._data ?? source?._data ?? source?.data) as
    ErrorBody | null | undefined;
  if (!body || typeof body !== 'object') {
    const offline = globalThis.navigator?.onLine === false;
    return offline ? { offline } : {};
  }

  const message = typeof body.message === 'string' ? body.message : undefined;
  const headers = source?.response?.headers ?? source?.headers;
  const language = headers?.get?.('Content-Language') || 'en';

  if (!Array.isArray(body.errors)) {
    const errors =
      body.errors && Object.keys(body.errors).length ? body.errors : undefined;
    if (!message && !errors) return {};

    return { message, errors, language };
  }

  const first = body.errors.find(
    (item): item is JsonApiError => !!item && typeof item === 'object',
  );
  const refusal: Pick<ApiErrorData, 'code' | 'meta'> = {};
  if (typeof first?.code === 'string' && first.code) refusal.code = first.code;
  if (
    first?.meta &&
    typeof first.meta === 'object' &&
    !Array.isArray(first.meta)
  )
    refusal.meta = first.meta as Record<string, unknown>;

  const general: string[] = [];
  const fields: Record<string, string[]> = {};

  if (body.error && typeof body.error === 'object') {
    for (const [field, detail] of Object.entries(body.error)) {
      if (typeof detail === 'string') fields[field] = [detail];
    }
  }
  const fieldMessages = new Set(Object.values(fields).flat());

  for (const item of body.errors) {
    if (typeof item === 'string') {
      if (!fieldMessages.has(item)) general.push(item);
      continue;
    }

    const detail = item.detail ?? item.title;
    if (!detail) continue;

    const field = item.source?.parameter;
    if (field) (fields[field] ??= []).push(detail);
    else general.push(detail);
  }

  if (!Object.keys(fields).length) {
    const joined = general.join(' ') || message;
    return joined ? { message: joined, language, ...refusal } : { ...refusal };
  }

  const errors = general.length ? { '': general, ...fields } : fields;
  return { errors, language, ...refusal };
}

/**
 * The messages of an API error, as ErrorMessage shows them: every field's
 * messages once, or else the message (Laravel's next to `errors` only sums them up).
 */
export function apiErrorMessages(data?: ApiErrorData | null): string[] {
  if (data?.errors) return [...new Set(Object.values(data.errors).flat())];
  return data?.message ? [data.message] : [];
}

type StatusSource = {
  name?: string;
  status?: number;
  statusCode?: number;
  response?: { status?: number };
  cause?: unknown;
};

/**
 * The HTTP status a failed request was answered with: on `response` for an
 * `ofetch` error, or on the error itself once unwrapped (`statusCode`, then
 * `status`). `undefined` when no answer came; the error of `useFetch` or
 * `useAsyncData` says 500 then.
 */
export function responseStatus(error: unknown): number | undefined {
  const source = error as StatusSource | null;
  return source?.response?.status ?? source?.statusCode ?? source?.status;
}

/**
 * Whether a `$fetch` request got no answer: offline, a refused connection, a
 * timeout. A request its caller aborted is no network error.
 */
export function isNetworkError(error: unknown): boolean {
  const source = error as StatusSource | null;
  if (source?.name !== 'FetchError' || source.response) return false;

  return (source.cause as StatusSource | undefined)?.name !== 'AbortError';
}

/**
 * Whether the same request may succeed later: no answer, a timeout (408), too
 * many requests (429) or a server error (5xx). Any other 4xx fails again.
 */
export function isRetryableError(error: unknown): boolean {
  if (isNetworkError(error)) return true;

  const status = responseStatus(error);
  return !!status && (status >= 500 || status === 408 || status === 429);
}
