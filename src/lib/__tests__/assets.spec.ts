import { assetOrigin, resolveAssetUrl } from '../assets';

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
