import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { applyCorrections, remember } from './src/corrections';
import { ItemEditor } from './src/ItemEditor';
import { createItem, formatSize, parseReceipt, type ParsedReceipt, type ReceiptItem } from './src/parseReceipt';
import { describe, pickPhoto, readRows } from './src/readPhoto';
import { Button, colors } from './src/ui';

type Reading = ParsedReceipt & { rows: string[] };

const euros = (value: number) => `${value.toFixed(2).replace('.', ',')} €`;

export default function App() {
  const [reading, setReading] = useState<Reading | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [showIgnored, setShowIgnored] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const read = useCallback(async (uri: string) => {
    setReading(null);
    setShowIgnored(false);
    setMessage(null);
    setBusy(true);
    try {
      const rows = await readRows(uri);
      const parsed = parseReceipt(rows);
      setReading({ ...parsed, items: applyCorrections(parsed.items), rows });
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
      const uri = await pickPhoto(source);
      if (uri) await read(uri);
    } catch (error) {
      setMessage(`Photo impossible : ${describe(error)}`);
    }
  }

  function save(index: number, item: ReceiptItem) {
    setEditing(null);
    setReading((r) => r && { ...r, items: r.items.map((old, i) => (i === index ? item : old)) });
    try {
      remember(item);
    } catch (error) {
      setMessage(`Correction non mémorisée : ${describe(error)}`);
    }
  }

  function remove(index: number) {
    setEditing(null);
    setReading((r) => r && {
      ...r,
      items: r.items.filter((_, i) => i !== index),
      ignored: [r.items[index].label, ...r.ignored],
    });
  }

  /** Turns an ignored line into a product and opens it for editing. */
  function recover(index: number) {
    if (!reading) return;
    const [item] = applyCorrections([createItem(reading.ignored[index], 0)]);
    setReading({
      ...reading,
      items: [...reading.items, item],
      ignored: reading.ignored.filter((_, i) => i !== index),
    });
    setEditing(reading.items.length);
  }

  const items = reading?.items.map((item, index) => ({ item, index })) ?? [];
  const food = items.filter(({ item }) => item.food);
  const other = items.filter(({ item }) => !item.food);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.screen}>
        <StatusBar style="dark" />
        <Text style={styles.title}>Mes courses</Text>
        <View style={styles.actions}>
          <Button label="Photographier" onPress={() => pick('camera')} disabled={busy} />
          <Button label="Choisir une photo" onPress={() => pick('library')} disabled={busy} />
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          {message && <Text style={styles.message}>{message}</Text>}
          {busy && <ActivityIndicator size="large" />}
          {!reading && !busy && !message && (
            <Text style={styles.hint}>Pose le ticket à plat, bien éclairé, et cadre-le en entier.</Text>
          )}
          {reading && items.length === 0 && (
            <Text style={styles.hint}>Aucun produit reconnu. Regarde les lignes ignorées ci-dessous.</Text>
          )}
          {food.length > 0 && <Section title="Pour la cuisine" entries={food} onPress={setEditing} />}
          {other.length > 0 && <Section title="Autres achats" entries={other} onPress={setEditing} />}
          {reading && <TotalCheck reading={reading} />}
          {reading && reading.ignored.length > 0 && (
            <View>
              <Button
                secondary
                label={`${showIgnored ? 'Masquer' : 'Voir'} les lignes ignorées (${reading.ignored.length})`}
                onPress={() => setShowIgnored(!showIgnored)}
              />
              {showIgnored && (
                <>
                  <Text style={[styles.detail, styles.spaced]}>
                    Touche une ligne pour en faire un produit.
                  </Text>
                  {reading.ignored.map((row, index) => (
                    <Pressable
                      key={`${index}-${row}`}
                      accessibilityRole="button"
                      style={styles.item}
                      onPress={() => recover(index)}
                    >
                      <Text style={styles.detail}>{row}</Text>
                    </Pressable>
                  ))}
                </>
              )}
            </View>
          )}
          {reading && reading.rows.length > 0 && (
            <Button
              secondary
              label="Partager le texte lu"
              onPress={() => {
                Share.share({ message: reading.rows.join('\n') }).catch((error) =>
                  setMessage(`Partage impossible : ${describe(error)}`)
                );
              }}
            />
          )}
        </ScrollView>
        {reading && editing !== null && reading.items[editing] && (
          <ItemEditor
            key={editing}
            item={reading.items[editing]}
            onSave={(item) => save(editing, item)}
            onRemove={() => remove(editing)}
            onClose={() => setEditing(null)}
          />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function Section(props: {
  title: string;
  entries: { item: ReceiptItem; index: number }[];
  onPress: (index: number) => void;
}) {
  return (
    <View>
      <Text style={styles.section}>
        {props.title} ({props.entries.length})
      </Text>
      {props.entries.map(({ item, index }) => (
        <Pressable
          key={index}
          accessibilityRole="button"
          style={styles.item}
          onPress={() => props.onPress(index)}
        >
          <View style={styles.itemText}>
            <Text style={styles.name}>{item.name}</Text>
            <Text style={[styles.detail, !item.size && item.food && styles.missing]}>
              {contentOf(item)}
            </Text>
          </View>
          {item.price > 0 && <Text style={styles.name}>{euros(item.price)}</Text>}
        </Pressable>
      ))}
    </View>
  );
}

function contentOf({ quantity, size, food }: ReceiptItem) {
  const count = quantity === 1 ? '' : `${String(quantity).replace('.', ',')} × `;
  if (size) return count + formatSize(size);
  if (food) return `${count}Poids inconnu, touche pour l'ajouter`;
  return `Quantité : ${String(quantity).replace('.', ',')}`;
}

/** A gap with the printed total means that a line was missed or misread. */
function TotalCheck({ reading }: { reading: Reading }) {
  if (reading.total === null) return null;
  const sum = reading.items.reduce((s, item) => s + item.price, 0) - reading.discounts;
  const matches = Math.abs(sum - reading.total) < 0.015;
  return (
    <Text style={matches ? styles.detail : styles.missing}>
      {matches
        ? `Total vérifié : ${euros(reading.total)}`
        : `Le ticket indique ${euros(reading.total)}, les lignes lues font ${euros(sum)}. Un article a pu être mal lu.`}
    </Text>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  title: { fontSize: 24, fontWeight: '700', color: colors.ink, padding: 16 },
  actions: { flexDirection: 'row', gap: 12, paddingHorizontal: 16 },
  content: { padding: 16, gap: 20 },
  hint: { fontSize: 16, color: colors.muted },
  message: { fontSize: 16, color: colors.alert },
  section: { fontSize: 18, fontWeight: '700', color: colors.ink, paddingBottom: 4 },
  item: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  itemText: { flex: 1, gap: 2 },
  name: { fontSize: 16, color: colors.ink },
  detail: { fontSize: 14, color: colors.muted },
  missing: { fontSize: 14, color: colors.alert },
  spaced: { paddingTop: 12 },
});
