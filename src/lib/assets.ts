import { API_ROOT } from '../api/endpoints';

/**
 * Origin of the API without the versioned prefix. The upload endpoint publishes files at
 * `/uploads/...` outside `api/v2`, so this is what a stored root-relative path is joined onto.
 *
 * Derived from `EXPO_PUBLIC_API_URL` rather than a second env var on purpose: there is then exactly
 * one place to change when the API moves — and on a physical device that value is already the LAN IP,
 * which is precisely the thing that drifts.
 */
export const assetOrigin = (): string => API_ROOT.replace(/\/api\/v\d+\/?$/, '');

/**
 * Turns whatever the API stored into something `expo-image` can load.
 *
 * Absolute URLs are returned untouched: a Google profile picture, or an object URL once a third-party
 * bucket replaces local storage, already knows where it lives. Root-relative paths — the shape local
 * uploads are stored in — are prefixed with the API origin.
 */
export function resolveAssetUrl(url: string | null | undefined): string {
  if (!url) return '';
  return url.startsWith('/') ? `${assetOrigin()}${url}` : url;
}

/**
 * A face in a row, a card, a chat header: the app never draws one wider than 124pt, so the 320px copy
 * the server keeps beside a picture it hosts is the one worth putting on the wire. An external photo
 * (Google) has no copy of ours, and a picture that never needed one has none either, so the original is
 * the fallback rather than an empty circle.
 */
export function gridAvatarUrl(
  thumbnail: string | null | undefined,
  full: string | null | undefined,
): string {
  return resolveAssetUrl(thumbnail || full);
}
