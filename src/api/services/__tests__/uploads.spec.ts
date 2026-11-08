import { buildUploadForm, fileNameFor, nativePartFor } from '../uploads';
import type { PickedImage } from '../../../features/profile/pickImages';

const picked = (over: Partial<PickedImage> = {}): PickedImage => ({
  uri: 'file:///var/mobile/IMG_0201.jpg',
  mimeType: 'image/jpeg',
  ...over,
});

describe('fileNameFor', () => {
  it('keeps a real filename the picker supplied', () => {
    expect(fileNameFor(picked({ name: 'profile-pic.png' }))).toBe('profile-pic.png');
  });

  it('derives an extension from the mime type when the picker gave none', () => {
    expect(fileNameFor(picked({ mimeType: 'image/png' }))).toMatch(/^image-\d+\.png$/);
    expect(fileNameFor(picked({ mimeType: 'image/webp' }))).toMatch(/^image-\d+\.webp$/);
  });

  it('falls back to jpeg for a mime type it does not know', () => {
    expect(fileNameFor(picked({ mimeType: 'image/heic' }))).toMatch(/^image-\d+\.jpg$/);
  });
});

describe('nativePartFor', () => {
  it('references the picked file by URI with its real type', () => {
    const part = nativePartFor(picked({ name: 'IMG_0201.jpg' }));
    expect(part).toEqual({
      uri: 'file:///var/mobile/IMG_0201.jpg',
      name: 'IMG_0201.jpg',
      type: 'image/jpeg',
    });
  });

  it('never inlines the bytes, which is what the API rejects', () => {
    expect(nativePartFor(picked()).uri.startsWith('data:')).toBe(false);
  });
});

describe('buildUploadForm', () => {
  it('sends exactly one part, under the field name the API reads', () => {
    const form = buildUploadForm(picked(), nativePartFor(picked()));
    expect([...form.keys()]).toEqual(['file']);
  });
});
