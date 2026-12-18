import { afterEach, describe, it, expect, vi } from 'vitest';
import { extractApiError, fetchDownload, responseStatus } from '#imports';
import { api, requests } from '../api';
import { fetchError } from '../fetch';

/** fetchDownload(): a file fetched in the session and saved under its name */

const FILE = 'GET /api/v1/attachments/a1/download';

/** The download links the page clicked, with the file each one saved */
function watchDownloads() {
  const saved: { name: string; blob: Blob }[] = [];
  const blobs = new Map<string, Blob>();
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    const url = `blob:http://localhost/${blobs.size}`;
    blobs.set(url, blob as Blob);
    return url;
  });
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    saved.push({ name: this.download, blob: blobs.get(this.href)! });
  });
  return saved;
}

function refuse(status: number, body: string, headers: Record<string, string>) {
  return () => {
    throw fetchError(
      status,
      new Blob([body], { type: headers['Content-Type'] }),
      headers,
    );
  };
}

async function failure(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('fetchDownload() did not fail');
}

describe('fetchDownload', () => {
  afterEach(() => vi.restoreAllMocks());

  it('requests the file as a blob and saves it under the given name', async () => {
    const pdf = new Blob(['%PDF-1.7'], { type: 'application/pdf' });
    const saved = watchDownloads();
    api({ [FILE]: () => pdf });

    await fetchDownload('/api/v1/attachments/a1/download', 'Werkblad.pdf');

    expect(requests(FILE)).toEqual([{ responseType: 'blob' }]);
    expect(saved).toEqual([{ name: 'Werkblad.pdf', blob: pdf }]);
  });

  it('throws a JSON error that came as a blob with its message, language and status', async () => {
    const saved = watchDownloads();
    api({
      [FILE]: refuse(
        403,
        JSON.stringify({ message: 'Je hebt geen toegang tot dit bestand.' }),
        {
          'Content-Type': 'application/json',
          'Content-Language': 'nl',
        },
      ),
    });

    const error = await failure(
      fetchDownload('/api/v1/attachments/a1/download', 'Werkblad.pdf'),
    );

    expect(extractApiError(error)).toEqual({
      message: 'Je hebt geen toegang tot dit bestand.',
      errors: undefined,
      language: 'nl',
    });
    expect(responseStatus(error)).toBe(403);
    expect(saved).toEqual([]);
  });

  it('throws an empty error with its status for an HTML error page', async () => {
    const saved = watchDownloads();
    api({
      [FILE]: refuse(502, '<!DOCTYPE html><h1>Bad Gateway</h1>', {
        'Content-Type': 'text/html',
      }),
    });

    const error = await failure(
      fetchDownload('/api/v1/attachments/a1/download', 'Werkblad.pdf'),
    );

    expect(extractApiError(error)).toEqual({});
    expect(responseStatus(error)).toBe(502);
    expect(saved).toEqual([]);
  });
});
