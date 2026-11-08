import { Platform } from 'react-native';
import { http } from '../client';
import type { PickedImage } from '../../features/profile/pickImages';

export interface UploadResult {
  url: string;
  key: string;
  contentType: string;
  size: number;
}

/** A picked photo plus a native crop can be large; allow more than the default 20s JSON timeout. */
const UPLOAD_TIMEOUT_MS = 60_000;

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
};

export function fileNameFor(picked: PickedImage): string {
  const supplied = picked.name?.trim();
  if (supplied && /\.[a-z0-9]{2,4}$/i.test(supplied)) return supplied;
  return `image-${Date.now()}.${EXTENSIONS[picked.mimeType] ?? 'jpg'}`;
}

/**
 * The file reference React Native's networking layer turns into a real multipart part. `fetch()` on
 * device cannot read a `file://` URL, so the URI is handed to the form data untouched — this is the
 * shape the native XHR adapter expects.
 */
export function nativePartFor(picked: PickedImage): { uri: string; name: string; type: string } {
  return { uri: picked.uri, name: fileNameFor(picked), type: picked.mimeType };
}

/**
 * The multipart body, kept as a separate function so it can be inspected without a network.
 *
 * On web the picker yields a `blob:` URL, which has to be read into a Blob because
 * `XMLHttpRequest` there accepts only http(s).
 */
export function buildUploadForm(
  picked: PickedImage,
  part: Blob | { uri: string; name: string; type: string },
): FormData {
  const form = new FormData();
  if ('uri' in part) {
    form.append('file', part as unknown as Blob);
  } else {
    form.append('file', part, fileNameFor(picked));
  }
  return form;
}

/**
 * Sends one picked image to `POST /uploads` and returns the stored path.
 *
 * This replaces the old behaviour of inlining the file as a `data:` URI inside a JSON field: the API
 * validates image URLs, rejected the blob, and the screen reported that as a generic failure.
 */
export async function uploadImage(picked: PickedImage): Promise<string> {
  const part =
    Platform.OS === 'web'
      ? await (await fetch(picked.uri)).blob()
      : nativePartFor(picked);

  const { data } = await http.post<UploadResult>('/uploads', buildUploadForm(picked, part), {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: UPLOAD_TIMEOUT_MS,
  });
  return data.url;
}
