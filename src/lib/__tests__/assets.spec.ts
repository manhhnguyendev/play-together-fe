import { assetOrigin, gridAvatarUrl, resolveAssetUrl } from '../assets';

describe('resolveAssetUrl', () => {
  it('joins a stored root-relative path onto the API origin', () => {
    expect(resolveAssetUrl('/uploads/2026-11/6f1d2a1e.jpg')).toBe(
      `${assetOrigin()}/uploads/2026-11/6f1d2a1e.jpg`,
    );
  });

  it('leaves an absolute URL alone, because it already knows where it lives', () => {
    expect(resolveAssetUrl('https://lh3.googleusercontent.com/a=b96-c')).toBe(
      'https://lh3.googleusercontent.com/a=b96-c',
    );
  });

  it('treats a missing value as no picture', () => {
    expect(resolveAssetUrl(null)).toBe('');
    expect(resolveAssetUrl('')).toBe('');
    expect(resolveAssetUrl(undefined)).toBe('');
  });

  it('derives the origin from the API URL without the version prefix', () => {
    // Controls: uploads are published outside `api/v2`, so the prefix must not survive into a picture
    // URL, and the origin must still be a usable absolute base for `expo-image`.
    expect(assetOrigin()).toMatch(/^https?:\/\/[^/]+$/);
    expect(assetOrigin()).not.toMatch(/\/api\/v\d+$/);
  });
});

describe('gridAvatarUrl', () => {
  it('loads the 320px copy the server keeps beside a hosted picture', () => {
    expect(
      gridAvatarUrl('/uploads/2026-11/6f1d2a1e-thumb.webp', '/uploads/2026-11/6f1d2a1e.jpg'),
    ).toBe(`${assetOrigin()}/uploads/2026-11/6f1d2a1e-thumb.webp`);
  });

  it('falls back to the original when there is no copy', () => {
    expect(gridAvatarUrl(null, '/uploads/2026-11/6f1d2a1e.jpg')).toBe(
      `${assetOrigin()}/uploads/2026-11/6f1d2a1e.jpg`,
    );
    expect(gridAvatarUrl(undefined, '/uploads/2026-11/6f1d2a1e.jpg')).toBe(
      `${assetOrigin()}/uploads/2026-11/6f1d2a1e.jpg`,
    );
  });

  it('passes a provider photo through and answers empty when there is no picture at all', () => {
    expect(gridAvatarUrl(null, 'https://lh3.googleusercontent.com/a=b96-c')).toBe(
      'https://lh3.googleusercontent.com/a=b96-c',
    );
    expect(gridAvatarUrl(null, null)).toBe('');
  });
});
