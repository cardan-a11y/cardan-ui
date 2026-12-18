import { describe, it, expect, vi } from 'vitest';
import {
  apiErrorMessages,
  createError,
  extractApiError,
  isNetworkError,
  isRetryableError,
  responseStatus,
} from '#imports';
import { fetchError } from '../fetch';
import academyCheckout from '../fixtures/api-errors/academy-checkout-validation.json';
import academyQuote from '../fixtures/api-errors/academy-quote-refused.json';
import academyLogin from '../fixtures/api-errors/academy-fortify-login.json';
import auditorAudit from '../fixtures/api-errors/auditor-audit-validation.json';
import statamicForm from '../fixtures/api-errors/statamic-form-failure.json';

type Fixture = {
  status: number;
  headers: Record<string, string>;
  body: unknown;
};

/** What `$fetch` throws for a failed request the backend really answered so */
function failed({ status, body, headers }: Fixture) {
  return extractApiError(fetchError(status, body, headers));
}

describe('extractApiError', () => {
  it("reads Laravel's shape, in English without a Content-Language", () => {
    const data = extractApiError(
      fetchError(422, {
        message: 'The name field is required. (and 1 more error)',
        errors: {
          name: ['The name field is required.'],
          email: ['The email field must be a valid email address.'],
        },
      }),
    );

    expect(data.errors?.email).toEqual([
      'The email field must be a valid email address.',
    ]);
    expect(data.language).toBe('en');
  });

  it('folds a JSON:API envelope, with the language the API answered in', () => {
    const data = extractApiError(
      fetchError(
        422,
        {
          errors: [
            {
              status: '422',
              detail: 'Naam is verplicht.',
              source: { parameter: 'name' },
            },
            { status: '422', detail: 'De offerte is verlopen.' },
          ],
        },
        { 'Content-Language': 'nl' },
      ),
    );

    expect(data).toEqual({
      errors: { '': ['De offerte is verlopen.'], name: ['Naam is verplicht.'] },
      language: 'nl',
    });
  });

  it('takes the title of a JSON:API error that has no detail', () => {
    const data = extractApiError(
      fetchError(503, {
        errors: [{ status: '503', title: 'Service Unavailable' }],
      }),
    );

    expect(data).toEqual({ message: 'Service Unavailable', language: 'en' });
  });

  it('joins JSON:API errors that name no field into the message', () => {
    const data = extractApiError(
      fetchError(422, {
        errors: [
          { status: '422', detail: 'De winkelmand is leeg.' },
          // Nothing to read: neither a detail nor a title
          { status: '422' },
          { status: '422', detail: 'Kies eerst een training.' },
        ],
      }),
    );

    expect(data).toEqual({
      message: 'De winkelmand is leeg. Kies eerst een training.',
      language: 'en',
    });
    expect(
      extractApiError(fetchError(422, { errors: [{ status: '422' }] })),
    ).toEqual({});
  });

  it('takes the request error from the cause of a useAsyncData error', () => {
    const cause = fetchError(403, {
      errors: [{ status: '403', detail: 'Forbidden.' }],
    });
    const data = extractApiError(
      Object.assign(new Error('Wrapped'), { cause }),
    );

    expect(data.message).toBe('Forbidden.');
  });

  it('is empty without a usable body', () => {
    expect(extractApiError(new TypeError('Failed to fetch'))).toEqual({});
    expect(
      extractApiError(fetchError(502, '<html>Bad Gateway</html>')),
    ).toEqual({});
  });

  it('says the browser was offline when the request failed', () => {
    const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    expect(extractApiError(new TypeError('Failed to fetch'))).toEqual({
      offline: true,
    });
    onLine.mockRestore();
  });

  it('does not say offline where navigator has no onLine, as on the server', () => {
    const onLine = vi
      .spyOn(navigator, 'onLine', 'get')
      .mockReturnValue(undefined as unknown as boolean);

    expect(extractApiError(new TypeError('Failed to fetch'))).toEqual({});
    onLine.mockRestore();
  });
});

describe("extractApiError: the first JSON:API error's code and meta", () => {
  it('keeps the code and meta of a refusal next to its message', () => {
    const data = extractApiError(
      fetchError(
        409,
        {
          errors: [
            {
              status: '409',
              code: 'audit_already_requested',
              title: 'Conflict',
              detail: 'Er loopt al een audit.',
              meta: { audit: 'aud_01' },
            },
            { status: '409', code: 'other', detail: 'Nog iets.' },
          ],
        },
        { 'Content-Language': 'nl' },
      ),
    );

    expect(data).toEqual({
      message: 'Er loopt al een audit. Nog iets.',
      language: 'nl',
      code: 'audit_already_requested',
      meta: { audit: 'aud_01' },
    });
  });

  it('keeps a code without meta, also next to field errors', () => {
    const data = extractApiError(
      fetchError(422, {
        errors: [
          {
            status: '422',
            code: 'slot_unavailable',
            detail: 'Dit tijdstip is niet meer vrij.',
            source: { parameter: 'starts_at' },
          },
        ],
      }),
    );

    expect(data).toEqual({
      errors: { starts_at: ['Dit tijdstip is niet meer vrij.'] },
      language: 'en',
      code: 'slot_unavailable',
    });
    expect(data).not.toHaveProperty('meta');
  });

  it('has neither when the first error has none', () => {
    const data = extractApiError(
      fetchError(422, {
        errors: [
          { status: '422', detail: 'De winkelmand is leeg.', meta: [] },
          { status: '422', code: 'later', detail: 'Kies een training.' },
        ],
      }),
    );

    expect(data).toEqual({
      message: 'De winkelmand is leeg. Kies een training.',
      language: 'en',
    });
  });

  it("has neither in Laravel's shape", () => {
    const data = extractApiError(
      fetchError(422, {
        message: 'The name field is required.',
        code: 'validation',
        errors: { name: ['The name field is required.'] },
      }),
    );

    expect(data).not.toHaveProperty('code');
    expect(data).not.toHaveProperty('meta');
  });

  it('reads them from the cause of a useAsyncData error', () => {
    const cause = fetchError(409, {
      errors: [
        {
          status: '409',
          code: 'slot_unavailable',
          detail: 'Bezet.',
          meta: { slot: 's_1' },
        },
      ],
    });
    const data = extractApiError(
      Object.assign(new Error('Wrapped'), { cause }),
    );

    expect(data.code).toBe('slot_unavailable');
    expect(data.meta).toEqual({ slot: 's_1' });
  });

  it('keeps a code without a message, which ErrorMessage shows as a general error', () => {
    expect(
      extractApiError(
        fetchError(409, { errors: [{ status: '409', code: 'locked' }] }),
      ),
    ).toEqual({ code: 'locked' });
  });
});

describe('apiErrorMessages', () => {
  it('lists a message that several fields share once', () => {
    expect(
      apiErrorMessages({
        message: 'The password is too weak. (and 1 more error)',
        errors: {
          password: ['The password is too weak.'],
          password_confirmation: ['The password is too weak.'],
        },
      }),
    ).toEqual(['The password is too weak.']);
  });
});

/** Bodies the Cardan backends send, in test/fixtures/api-errors */
describe('extractApiError on what the backends send', () => {
  it("the Academy's checkout: JSON:API field errors under nested keys, in Dutch", () => {
    expect(failed(academyCheckout)).toEqual({
      errors: {
        'participants.0.email': [
          'Het veld e-mailadres van de deelnemer is verplicht.',
        ],
        'billing.city': ['Het veld plaats is verplicht.'],
        'billing.email': [
          'Het veld e-mailadres voor de factuur moet een geldig e-mailadres zijn.',
        ],
      },
      language: 'nl',
    });
  });

  it("the Academy's refused quote: a line's error under it, the basket's as general", () => {
    const data = failed(academyQuote);

    expect(data).toEqual({
      errors: {
        '': [
          'De winkelmand bevat prijzen in meer dan één munteenheid. Bestel ze apart.',
        ],
        'lines.1': [
          'Er zijn niet genoeg plaatsen meer vrij op deze datum van Toegankelijk ontwerpen. Kies een andere datum of minder deelnemers.',
        ],
      },
      language: 'nl',
      // The first error's, the basket's
      code: 'quote_refused',
      meta: {
        line: null,
        reason: 'currency_mismatch',
        refer_to_request: false,
        type_line_id: null,
      },
    });
    // The basket's error comes first, then the line's
    expect(apiErrorMessages(data)).toEqual(
      academyQuote.body.errors.map((error) => error.detail),
    );
  });

  it("the Academy's Fortify sign-in: Laravel's shape, shown once, in Dutch", () => {
    const data = failed(academyLogin);

    expect(data).toEqual({
      message: 'Deze inloggegevens kloppen niet.',
      errors: { email: ['Deze inloggegevens kloppen niet.'] },
      language: 'nl',
    });
    expect(apiErrorMessages(data)).toEqual([
      'Deze inloggegevens kloppen niet.',
    ]);
  });

  it("the Auditor: Laravel's shape with an array key, without the summary", () => {
    const data = failed(auditorAudit);

    expect(data.language).toBe('en');
    expect(data.errors?.['tool_ids.0']).toEqual([
      'The selected tool ids.0 is invalid.',
    ]);
    expect(apiErrorMessages(data)).toEqual([
      'The title field is required.',
      'The project id field is required.',
      'The selected tool ids.0 is invalid.',
    ]);
  });

  it("Statamic's failed form post: each field's message under it, each shown once", () => {
    const data = failed(statamicForm);

    expect(data).toEqual({
      errors: {
        message: ['The Bericht field is required.'],
        first_name: ['The Voornaam field is required.'],
        last_name: ['The Achternaam field is required.'],
        email: ['The E-mailadres field is required.'],
      },
      language: 'en',
    });
    expect(apiErrorMessages(data)).toEqual(statamicForm.body.errors);
  });

  it('keeps a Statamic message that no field holds as a general one', () => {
    const data = extractApiError(
      fetchError(400, {
        errors: ['The E-mailadres field is required.', 'Too many submissions.'],
        error: { email: 'The E-mailadres field is required.' },
      }),
    );

    expect(data.errors).toEqual({
      '': ['Too many submissions.'],
      email: ['The E-mailadres field is required.'],
    });
  });
});

/**
 * ofetch's `create(defaults, { fetch })`, which Nuxt's type of `$fetch` leaves
 * out: a `$fetch` on a `fetch` of the test's own
 */
const createFetch = $fetch.create as unknown as (
  defaults: Parameters<typeof $fetch.create>[0],
  globalOptions: { fetch: typeof fetch },
) => typeof $fetch;

/** What the real `$fetch` throws when `fetch` itself fails, without a server */
function failedFetch(
  reject: (signal?: AbortSignal | null) => unknown,
): Promise<Error> {
  const $failing = createFetch(
    { retry: false },
    { fetch: (_input, init) => Promise.reject(reject(init?.signal)) },
  );
  return $failing('/api/save', { method: 'POST' }).then(
    () => {
      throw new Error('The request was expected to fail');
    },
    (error: Error) => error,
  );
}

describe('responseStatus, isNetworkError and isRetryableError', () => {
  it('no answer: a network error, retryable, without a status', async () => {
    const error = await failedFetch(() => new TypeError('Failed to fetch'));

    expect(responseStatus(error)).toBeUndefined();
    expect(isNetworkError(error)).toBe(true);
    expect(isRetryableError(error)).toBe(true);
  });

  it("a timeout of `$fetch`'s own is a network error", async () => {
    const $slow = createFetch(
      { retry: false, timeout: 1 },
      {
        fetch: (_input, init) =>
          new Promise((_resolve, reject) =>
            init?.signal?.addEventListener('abort', () =>
              reject(init.signal?.reason),
            ),
          ),
      },
    );
    const error = await $slow('/api/save').catch((caught) => caught);

    expect(isNetworkError(error)).toBe(true);
    expect(isRetryableError(error)).toBe(true);
  });

  it('a request its caller aborted is neither', async () => {
    const error = await failedFetch(
      () => new DOMException('The user aborted a request.', 'AbortError'),
    );

    expect(isNetworkError(error)).toBe(false);
    expect(isRetryableError(error)).toBe(false);
  });

  it.each([400, 401, 403, 404, 419, 422, 423])(
    'a %i answer is not retried',
    (status) => {
      const error = fetchError(status, { message: 'No.' });

      expect(responseStatus(error)).toBe(status);
      expect(isNetworkError(error)).toBe(false);
      expect(isRetryableError(error)).toBe(false);
    },
  );

  it.each([408, 429, 500, 502, 503])(
    'a %i answer may succeed later',
    (status) => {
      const error = fetchError(status, null);

      expect(responseStatus(error)).toBe(status);
      expect(isNetworkError(error)).toBe(false);
      expect(isRetryableError(error)).toBe(true);
    },
  );

  it('reads the status of an error unwrapped by Nuxt', () => {
    expect(responseStatus(createError({ statusCode: 404 }))).toBe(404);
    expect(responseStatus({ status: 503 })).toBe(503);
  });

  it("useFetch's error for no answer says 500, and is retryable", async () => {
    const error = createError(
      await failedFetch(() => new TypeError('Failed to fetch')),
    );

    expect(responseStatus(error)).toBe(500);
    expect(isRetryableError(error)).toBe(true);
  });

  it('an error that is no request failure is neither', () => {
    for (const error of [
      new TypeError('x is undefined'),
      null,
      undefined,
      {},
    ]) {
      expect(responseStatus(error)).toBeUndefined();
      expect(isNetworkError(error)).toBe(false);
      expect(isRetryableError(error)).toBe(false);
    }
  });
});
