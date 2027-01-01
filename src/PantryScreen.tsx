import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ingredientEmoji } from './look';
import { formatSize } from './parseReceipt';
import { correctionOf, type Cooking, type StockLine, type StockUnit } from './stock';
import { Button, card, colors, Tile } from './ui';

const show = (value: number) => String(value).replace('.', ',');
const UNIT_LABEL: Record<StockUnit, string> = { g: 'g', ml: 'ml', piece: 'pièce(s)', article: 'article(s) sans poids' };

const heldBy = ({ totals, unknown }: StockLine): { unit: StockUnit; amount: number }[] =>
  unknown > 0 ? [...totals, { unit: 'article', amount: unknown }] : totals;

const keyOf = ({ id, product }: StockLine) => `${id} ${product}`;

type Props = { stock: StockLine[]; onCorrect: (correction: Cooking) => void };

/** What is left in the cupboards: the saved lists, less what was cooked, corrected by hand. */
export function Pantry({ stock, onCorrect }: Props) {
  const [editing, setEditing] = useState<string | null>(null);
  const [typed, setTyped] = useState<Partial<Record<StockUnit, string>>>({});

  function open(key: string) {
    setTyped({});
    setEditing(editing === key ? null : key);
  }

  function apply(line: StockLine, wanted: Partial<Record<StockUnit, number>>) {
    const correction = correctionOf(line, wanted);
    if (correction) onCorrect(correction);
    setEditing(null);
  }

  function confirm(line: StockLine) {
    const wanted: Partial<Record<StockUnit, number>> = {};
    for (const [unit, text] of Object.entries(typed) as [StockUnit, string][]) {
      const value = Number(text.trim().replace(',', '.'));
      if (text.trim() === '' || !Number.isFinite(value) || value < 0) {
        Alert.alert('Quantité illisible', 'Saisis un nombre, par exemple 250 ou 1,5.');
        return;
      }
      wanted[unit] = value;
    }
    apply(line, wanted);
  }

  function remove(line: StockLine) {
    Alert.alert('Retirer de tes placards ?', line.name, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Retirer',
        style: 'destructive',
        onPress: () => apply(line, Object.fromEntries(heldBy(line).map(({ unit }) => [unit, 0]))),
      },
    ]);
  }

  if (stock.length === 0) {
    return <Text style={styles.empty}>Tes placards sont vides. Scanne un ticket et ajoute ses ingrédients pour les remplir.</Text>;
  }

  return (
    <View style={styles.stack}>
      {stock.map((line) => (
        <View key={keyOf(line)} style={styles.line}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Corriger ${line.name}`}
            style={styles.top}
            onPress={() => open(keyOf(line))}
          >
            <Tile emoji={ingredientEmoji(line.id)} />
            <View style={styles.text}>
              <Text style={styles.name}>{line.name}</Text>
              <Text style={styles.detail}>
                {[...line.totals.map(formatSize), line.unknown > 0 && `${show(line.unknown)} sans poids`]
                  .filter(Boolean)
                  .join(' + ')}
              </Text>
            </View>
            <Text style={styles.pencil}>✏️</Text>
          </Pressable>
          {editing === keyOf(line) && (
            <View style={styles.form}>
              {heldBy(line).map(({ unit, amount }) => (
                <View key={unit} style={styles.entry}>
                  <TextInput
                    accessibilityLabel={`${line.name}, ${UNIT_LABEL[unit]}`}
                    style={styles.input}
                    keyboardType="decimal-pad"
                    selectTextOnFocus
                    value={typed[unit] ?? show(amount)}
                    onChangeText={(text) => setTyped({ ...typed, [unit]: text })}
                  />
                  <Text style={styles.detail}>{UNIT_LABEL[unit]}</Text>
                </View>
              ))}
              <Button label="Valider" onPress={() => confirm(line)} />
              <Button secondary label="Je n'en ai plus" onPress={() => remove(line)} />
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 10 },
  empty: { fontSize: 15, color: colors.muted },
  line: { ...card, padding: 12, gap: 10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  text: { flex: 1, minWidth: 0 },
  name: { fontSize: 16, fontWeight: '700', color: colors.ink },
  detail: { fontSize: 14, color: colors.muted },
  pencil: { fontSize: 18 },
  form: { gap: 8 },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    width: 100,
    height: 44,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    fontSize: 16,
    color: colors.ink,
  },
});
