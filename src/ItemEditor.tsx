import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { cookingIngredientOf, ingredientOf } from './ingredients';
import { createItem, formatSize, sizesOnPackage, type ReceiptItem, type Size, type Unit } from './parseReceipt';
import { describe, pickPhoto, readRows } from './readPhoto';
import { Button, colors } from './ui';

type Props = {
  item: ReceiptItem;
  onSave: (item: ReceiptItem) => void;
  onRemove?: () => void;
  /** A product the user adds by hand, because the photo did not give it. */
  isNew?: boolean;
  onClose: () => void;
};

const UNITS: { unit: Unit; label: string }[] = [
  { unit: 'g', label: 'g' },
  { unit: 'ml', label: 'ml' },
  { unit: 'piece', label: 'pièces' },
];

export function ItemEditor({ item, onSave, onRemove, isNew, onClose }: Props) {
  const [printed, setPrinted] = useState('');
  const [name, setName] = useState(item.name);
  const [quantity, setQuantity] = useState(String(item.quantity));
  const [amount, setAmount] = useState(item.size ? String(item.size.amount) : '');
  const [unit, setUnit] = useState<Unit>(item.size?.unit ?? 'g');
  const [cooking, setCooking] = useState(item.cooking);
  const [found, setFound] = useState<Size[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  function rename(text: string) {
    setName(text);
    if (cookingIngredientOf(text)) setCooking(true);
  }

  function use(size: Size) {
    setAmount(String(size.amount));
    setUnit(size.unit);
  }

  async function readPackage(source: 'camera' | 'library') {
    setMessage(null);
    setBusy(true);
    try {
      const uri = await pickPhoto(source);
      if (!uri) return;
      const sizes = sizesOnPackage(await readRows(uri));
      setFound(sizes);
      if (sizes.length === 0) {
        setMessage("Aucun poids lu. Cadre la mention « poids net », ou saisis-le à la main.");
      } else {
        use(sizes[0]);
        if (sizes.length > 1) setMessage('Plusieurs valeurs lues : touche la bonne.');
      }
    } catch (error) {
      setMessage(`Lecture impossible : ${describe(error)}`);
    } finally {
      setBusy(false);
    }
  }

  function save() {
    const count = Number(quantity.replace(',', '.'));
    const value = Number(amount.replace(',', '.'));
    if (!name.trim()) return setMessage('Donne un nom au produit.');
    if (!(count > 0)) return setMessage('La quantité doit être un nombre positif.');
    if (amount.trim() && !(value > 0)) return setMessage('Le poids doit être un nombre positif.');
    onSave({
      ...item,
      // What the app will look for on the next receipts.
      label: isNew ? createItem(printed.trim() || name.trim(), 0).label : item.label,
      name: name.trim(),
      quantity: count,
      size: amount.trim() ? { amount: value, unit } : null,
      cooking,
    });
  }

  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider>
        <SafeAreaView style={styles.screen}>
          <KeyboardAvoidingView behavior="padding" style={styles.screen}>
            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
              {!isNew && <Text style={styles.label}>Sur le ticket : {item.label}</Text>}

              <Text style={styles.label}>Produit</Text>
              <TextInput style={styles.input} value={name} onChangeText={rename} />
              {cooking && !ingredientOf(name) && (
                <Text style={styles.message}>
                  Aucune recette ne connaît ce produit. Écris l'ingrédient simplement, par exemple « tomate ».
                </Text>
              )}

              {isNew && (
                <>
                  <Text style={styles.label}>Texte écrit sur le ticket (facultatif)</Text>
                  <TextInput style={styles.input} value={printed} onChangeText={setPrinted} autoCapitalize="characters" />
                  <Text style={styles.label}>
                    Recopie-le pour que l'appli reconnaisse ce produit sur tes prochains tickets.
                  </Text>
                </>
              )}

              <Text style={styles.label}>Quantité achetée</Text>
              <TextInput
                style={styles.input}
                value={quantity}
                onChangeText={setQuantity}
                keyboardType="decimal-pad"
              />

              <Text style={styles.label}>Contenu d'un article</Text>
              <View style={styles.row}>
                <TextInput
                  style={[styles.input, styles.grow]}
                  value={amount}
                  onChangeText={setAmount}
                  keyboardType="decimal-pad"
                  placeholder="Inconnu"
                  placeholderTextColor={colors.muted}
                />
                {UNITS.map((u) => (
                  <Chip key={u.unit} label={u.label} on={unit === u.unit} onPress={() => setUnit(u.unit)} />
                ))}
              </View>
              <Text style={styles.label}>Ou lis-le sur l'emballage</Text>
              <View style={styles.row}>
                <Button secondary label="Photographier" onPress={() => readPackage('camera')} disabled={busy} />
                <Button secondary label="Choisir" onPress={() => readPackage('library')} disabled={busy} />
              </View>
              {busy && <ActivityIndicator />}
              {found.length > 1 && (
                <View style={[styles.row, styles.wrap]}>
                  {found.map((size) => (
                    <Chip
                      key={formatSize(size)}
                      label={formatSize(size)}
                      on={amount === String(size.amount) && unit === size.unit}
                      onPress={() => use(size)}
                    />
                  ))}
                </View>
              )}
              {message && <Text style={styles.message}>{message}</Text>}

              <View style={[styles.row, styles.between]}>
                <Text style={styles.text}>Utiliser dans les recettes</Text>
                <Switch value={cooking} onValueChange={setCooking} trackColor={{ true: colors.green }} />
              </View>

              <Button label="Enregistrer" onPress={save} disabled={busy} />
              <View style={styles.row}>
                <Button secondary label="Annuler" onPress={onClose} />
                {onRemove && <Button secondary label="Retirer de la liste" onPress={onRemove} />}
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[styles.chip, on && styles.chipOn]}
    >
      <Text style={[styles.text, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  content: { padding: 16, gap: 12 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  wrap: { flexWrap: 'wrap' },
  between: { justifyContent: 'space-between', paddingVertical: 8 },
  grow: { flex: 1, minWidth: 0 },
  label: { fontSize: 14, color: colors.muted },
  text: { fontSize: 16, color: colors.ink },
  message: { fontSize: 15, color: colors.alert },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    backgroundColor: colors.card,
    padding: 12,
    fontSize: 16,
    color: colors.ink,
  },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  chipOn: { backgroundColor: colors.green, borderColor: colors.green },
  chipTextOn: { color: '#fff' },
});
