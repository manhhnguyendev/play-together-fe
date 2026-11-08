import * as ImagePicker from 'expo-image-picker';

/**
 * What the picker hands back. `uri` doubles as the on-screen preview while the upload is in flight;
 * the file itself only reaches the server through `uploadImage`, never as an inline blob.
 */
export interface PickedImage {
  uri: string;
  name?: string;
  mimeType: string;
}

type PickedAsset = { uri: string; name?: string; mimeType?: string };

const toPickedImage = (asset: PickedAsset): PickedImage => ({
  uri: asset.uri,
  ...(asset.name ? { name: asset.name } : {}),
  mimeType: asset.mimeType ?? 'image/jpeg',
});

export async function pickAvatar(): Promise<PickedImage | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.8,
  });
  if (result.canceled || !result.assets[0]) return null;
  return toPickedImage(result.assets[0]);
}

export async function pickGalleryImages(): Promise<PickedImage[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    quality: 0.8,
  });
  if (result.canceled) return [];
  return result.assets.map(toPickedImage);
}
