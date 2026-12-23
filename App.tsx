import TextRecognition from '@react-native-ml-kit/text-recognition';
import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { toReceiptRows } from './src/receiptRows';

const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };

export default function App() {
  const [photo, setPhoto] = useState<string | null>(null);
  const [rows, setRows] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const read = useCallback(async (uri: string) => {
    setPhoto(uri);
    setRows(null);
    setMessage(null);
    setBusy(true);
    try {
      const result = await TextRecognition.recognize(uri);
      setRows(toReceiptRows(result.blocks.flatMap((block) => block.lines)));
    } catch (error) {
      setMessage(`Lecture impossible : ${describe(error)}`);
    } finally {
      setBusy(false);
    }
  }, []);

  // Android may kill the app while the camera is open; recover the photo on restart.
  useEffect(() => {
    ImagePicker.getPendingResultAsync()
      .then((pending) => {
        if (pending && 'assets' in pending && pending.assets?.[0]) read(pending.assets[0].uri);
      })
      .catch((error) => setMessage(`Photo perdue : ${describe(error)}`));
  }, [read]);

  async function pick(source: 'camera' | 'library') {
    try {
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setMessage("Autorise l'appareil photo dans les réglages, ou choisis une photo existante.");
          return;
        }
      }
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(PICKER_OPTIONS)
          : await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS);
      if (!result.canceled) await read(result.assets[0].uri);
    } catch (error) {
      setMessage(`Photo impossible : ${describe(error)}`);
    }
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.screen}>
        <StatusBar style="dark" />
        <Text style={styles.title}>Lecture de ticket</Text>
        <View style={styles.actions}>
          <Button label="Photographier" onPress={() => pick('camera')} disabled={busy} />
          <Button label="Choisir une photo" onPress={() => pick('library')} disabled={busy} />
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          {message && <Text style={styles.message}>{message}</Text>}
          {!photo && !message && (
            <Text style={styles.hint}>
              Pose le ticket à plat, bien éclairé, et cadre-le en entier.
            </Text>
          )}
          {photo && <Image source={{ uri: photo }} style={styles.photo} resizeMode="contain" />}
          {busy && <ActivityIndicator size="large" />}
          {rows?.length === 0 && <Text style={styles.hint}>Aucun texte trouvé sur cette photo.</Text>}
          {rows && rows.length > 0 && (
            <>
              <Text style={styles.count}>{rows.length} lignes lues</Text>
              <Text style={styles.rows} selectable>
                {rows.join('\n')}
              </Text>
              <Button
                label="Partager le texte"
                onPress={() => {
                  Share.share({ message: rows.join('\n') }).catch((error) =>
                    setMessage(`Partage impossible : ${describe(error)}`)
                  );
                }}
              />
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function describe(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function Button(props: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={props.onPress}
      disabled={props.disabled}
      style={({ pressed }) => [styles.button, (pressed || props.disabled) && styles.dimmed]}
    >
      <Text style={styles.buttonText}>{props.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  title: { fontSize: 24, fontWeight: '700', color: '#1b1b1b', padding: 16 },
  actions: { flexDirection: 'row', gap: 12, paddingHorizontal: 16 },
  content: { padding: 16, gap: 16 },
  button: {
    flexGrow: 1,
    backgroundColor: '#1f6f43',
    borderRadius: 8,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  dimmed: { opacity: 0.6 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  hint: { fontSize: 16, color: '#555' },
  message: { fontSize: 16, color: '#a3261b' },
  photo: { width: '100%', height: 260, backgroundColor: '#f1f1f1' },
  count: { fontSize: 16, fontWeight: '600', color: '#1b1b1b' },
  rows: { fontFamily: 'monospace', fontSize: 13, lineHeight: 20, color: '#1b1b1b' },
});
