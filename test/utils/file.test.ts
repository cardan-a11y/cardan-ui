import { afterEach, describe, it, expect, vi } from 'vitest';
import { getFileExtension, saveBlob } from '../../app/utils/file';

describe('getFileExtension', () => {
  it('returns the part after the last dot', () => {
    expect(getFileExtension('werkblad.pdf')).toBe('pdf');
    expect(getFileExtension('archief.tar.gz')).toBe('gz');
    expect(getFileExtension('Foto.JPG')).toBe('JPG');
  });

  it('has no extension for a name without a dot', () => {
    expect(getFileExtension('README')).toBeUndefined();
    expect(getFileExtension('')).toBeUndefined();
    expect(getFileExtension(undefined)).toBeUndefined();
  });

  it('reads a leading dot as part of the name', () => {
    expect(getFileExtension('.env')).toBeUndefined();
    expect(getFileExtension('.config.json')).toBe('json');
  });
});

describe('saveBlob', () => {
  afterEach(() => vi.restoreAllMocks());

  it('clicks a download link in the page, then revokes its URL', async () => {
    const blob = new Blob(['a,b'], { type: 'text/csv' });
    const createObjectURL = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:http://localhost/1');
    const revokeObjectURL = vi
      .spyOn(URL, 'revokeObjectURL')
      .mockImplementation(() => {});
    const clicked: { inPage: boolean; href: string; download: string }[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(
      function (this: HTMLAnchorElement) {
        clicked.push({
          inPage: document.body.contains(this),
          href: this.href,
          download: this.download,
        });
      },
    );

    saveBlob(blob, 'audit.csv');

    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(clicked).toEqual([
      { inPage: true, href: 'blob:http://localhost/1', download: 'audit.csv' },
    ]);
    expect(document.querySelector('a[download]')).toBeNull();
    expect(revokeObjectURL).not.toHaveBeenCalled();

    await new Promise((resolve) => setTimeout(resolve));
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:http://localhost/1');
  });
});
