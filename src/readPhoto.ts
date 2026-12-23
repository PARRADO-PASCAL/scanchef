import TextRecognition from '@react-native-ml-kit/text-recognition';
import * as ImagePicker from 'expo-image-picker';

import { toReceiptRows } from './receiptRows';

const OPTIONS: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };

/** Returns the photo's address, or null when the user cancels. */
export async function pickPhoto(source: 'camera' | 'library'): Promise<string | null> {
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new Error("autorise l'appareil photo dans les réglages, ou choisis une photo existante");
    }
  }
  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(OPTIONS)
      : await ImagePicker.launchImageLibraryAsync(OPTIONS);
  return result.canceled ? null : result.assets[0].uri;
}

export async function readRows(uri: string): Promise<string[]> {
  const { blocks } = await TextRecognition.recognize(uri);
  return toReceiptRows(blocks.flatMap((block) => block.lines));
}

export function describe(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}
