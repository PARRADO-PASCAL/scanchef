import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { amountOf, planUse, usedFrom, type UseRow } from './consume';
import { formatSize, type Size, type Unit } from './parseReceipt';
import type { Recipe } from './recipes';
import { productKey, type Cooking, type StockLine, type StockUnit, type Used } from './stock';
import { Button, colors } from './ui';
import type { Unsized } from './unsized';

type Props = {
  recipe: Recipe;
  stock: StockLine[];
  history: Cooking[];
  onCooked: (times: number, used: Used[]) => void;
  onUndo: (id: string) => void;
  /** Saved products whose content is unknown. */
  unsized: Unsized[];
  onSetSize: (product: Unsized, size: Size) => void;
};

const show = (value: number) => String(value).replace('.', ',');
const parse = (text: string) => {
  const value = Number(text.trim().replace(',', '.'));
  return Number.isFinite(value) && value > 0 ? value : null;
};
const UNIT_LABEL: Record<StockUnit, string> = { g: 'g', ml: 'ml', piece: 'pièce(s)', article: 'article(s)' };
const amountLabel = (amount: number, unit: StockUnit) =>
  unit === 'article' ? `${show(amount)} article(s) sans poids` : formatSize({ amount, unit });
const keyOf = ({ id, product, unit }: UseRow) => `${id} ${product} ${unit}`;

/** "I made this recipe": asks how many times, then what to take out of the stock. */
export function CookedPanel({ recipe, stock, history, onCooked, onUndo, unsized, onSetSize }: Props) {
  const [open, setOpen] = useState(false);
  const [times, setTimes] = useState('1');
  // Amounts typed by the user, which replace the proposed ones.
  const [typed, setTyped] = useState<Record<string, string>>({});
  const count = parse(times);
  const rows = open ? planUse(recipe, stock, count ?? 0) : [];
  const textOf = (row: UseRow) => typed[keyOf(row)] ?? (row.amount === null ? '' : show(row.amount));
  const last = history[history.length - 1];
  // Ingredients of the recipe that the saved lists do not hold: said, rather than silently left out.
  const absent = recipe.ingredients.filter((line) => line.id && !stock.some(({ id }) => id === line.id));

  function changeTimes(next: string) {
    setTimes(next);
    setTyped({});
  }

  function confirm() {
    if (!count) return;
    const chosen = rows.map((row) => {
      const amount = parse(textOf(row));
      return { ...row, amount: amount === null ? null : Math.min(amount, row.available) };
    });
    onCooked(count, usedFrom(chosen));
    setOpen(false);
  }

  return (
    <View style={styles.panel}>
      {!open && (
        <Button
          label="J'ai réalisé cette recette"
          onPress={() => {
            changeTimes('1');
            setOpen(true);
          }}
        />
      )}
      {!open && last && (
        <View style={styles.panel}>
          <Text style={styles.muted}>
            Dernière fois le {new Date(last.date).toLocaleDateString('fr-FR')}, × {show(last.times)}
          </Text>
          <Button secondary label="Annuler cette réalisation" onPress={() => onUndo(last.id)} />
        </View>
      )}
      {open && (
        <>
          <Text style={styles.heading}>Combien de fois as-tu fait la recette ?</Text>
          <Text style={styles.muted}>
            1 = les quantités de la recette, 2 = quantités doublées (par exemple 24 crêpes au lieu de 12).
          </Text>
          <View style={styles.row}>
            {['1', '2', '3'].map((value) => (
              <Button key={value} secondary={times !== value} label={`× ${value}`} onPress={() => changeTimes(value)} />
            ))}
            <TextInput
              accessibilityLabel="Nombre de fois"
              style={styles.input}
              value={times}
              onChangeText={changeTimes}
              keyboardType="decimal-pad"
              selectTextOnFocus
            />
          </View>

          <Text style={styles.heading}>À retirer de tes courses</Text>
          {rows.length === 0 && (
            <Text style={styles.muted}>Aucun ingrédient de cette recette n'est dans tes courses.</Text>
          )}
          {rows.length > 0 && (
            <Text style={styles.muted}>
              Vérifie les quantités. Un champ vide ne retire rien.
            </Text>
          )}
          {rows.map((row) => (
            <View key={keyOf(row)} style={styles.entry}>
              <View style={styles.row}>
              <View style={styles.grow}>
                <Text style={styles.text}>{row.name}</Text>
                <Text style={styles.muted}>Recette : {row.lines.join(' + ')}</Text>
                <Text style={styles.muted}>En stock : {amountLabel(row.available, row.unit)}</Text>
              </View>
              <TextInput
                accessibilityLabel={`Quantité de ${row.name} à retirer`}
                style={styles.input}
                value={textOf(row)}
                onChangeText={(value) => setTyped({ ...typed, [keyOf(row)]: value })}
                keyboardType="decimal-pad"
                placeholder="0"
                selectTextOnFocus
              />
              <Text style={styles.unit}>{UNIT_LABEL[row.unit]}</Text>
              </View>
              {row.unit === 'article' &&
                unsized
                  .filter(({ id, name }) => id === row.id && productKey(name) === row.product)
                  .map((product) => (
                    <SizeField
                      key={product.label}
                      name={product.name}
                      // The unit the recipe asks for, grams when it does not say.
                      unit={row.lines.map(amountOf).find((need) => need)?.unit ?? 'g'}
                      onSave={(size) => onSetSize(product, size)}
                    />
                  ))}
              {row.unit !== 'article' && row.amount === null && (
                <Text style={styles.warning}>
                  La recette ne le donne pas en {UNIT_LABEL[row.unit]} : saisis toi-même la quantité utilisée.
                </Text>
              )}
            </View>
          ))}
          {absent.length > 0 && (
            <Text style={styles.muted}>
              Pas dans tes courses enregistrées, rien à retirer : {absent.map((line) => line.text).join(', ')}.
            </Text>
          )}
          <Button label="Valider" onPress={confirm} disabled={!count} />
          <Button secondary label="Annuler" onPress={() => setOpen(false)} />
        </>
      )}
    </View>
  );
}

/** Asks what one article holds, so that the recipe's quantity can be taken out of it. */
function SizeField({ name, unit, onSave }: { name: string; unit: Unit; onSave: (size: Size) => void }) {
  const [text, setText] = useState('');
  const amount = parse(text);
  return (
    <View style={styles.ask}>
      <Text style={styles.warning}>
        « {name} » n'a pas de poids connu. Combien contient un article ? L'appli pourra alors retirer la quantité
        de la recette.
      </Text>
      <View style={styles.row}>
        <TextInput
          accessibilityLabel={`Contenu d'un article de ${name}`}
          style={[styles.input, styles.wide]}
          value={text}
          onChangeText={setText}
          keyboardType="decimal-pad"
          placeholder={unit === 'piece' ? 'ex. 6' : 'ex. 200'}
          placeholderTextColor={colors.muted}
        />
        <Text style={styles.unit}>{UNIT_LABEL[unit]}</Text>
        <Button secondary label="OK" disabled={!amount} onPress={() => amount && onSave({ amount, unit })} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 8 },
  heading: { fontSize: 18, fontWeight: '700', color: colors.ink },
  text: { fontSize: 16, color: colors.ink },
  muted: { fontSize: 14, color: colors.muted },
  grow: { flex: 1 },
  wide: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ask: { gap: 8, padding: 12, borderRadius: 12, backgroundColor: colors.blush },
  warning: { fontSize: 14, color: colors.alert },
  entry: {
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  input: {
    width: 80,
    height: 44,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    backgroundColor: colors.card,
    fontSize: 16,
    color: colors.ink,
  },
  unit: { fontSize: 14, color: colors.muted, minWidth: 64 },
});
