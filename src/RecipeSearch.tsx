import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { categoryEmoji } from './look';
import { colors } from './ui';

/** Searches recipes by name, such as "gâteau". */
export function SearchField(props: { value: string; onChange: (value: string) => void; onSubmit: () => void }) {
  return (
    <View style={styles.field}>
      <Text style={styles.icon}>🔎</Text>
      <TextInput
        accessibilityLabel="Chercher une recette"
        placeholder="Chercher une recette (ex. gâteau)"
        placeholderTextColor={colors.muted}
        style={styles.input}
        value={props.value}
        onChangeText={props.onChange}
        onSubmitEditing={props.onSubmit}
        returnKeyType="search"
      />
      {props.value !== '' && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Effacer la recherche"
          style={styles.clear}
          onPress={() => props.onChange('')}
        >
          <Text style={styles.clearText}>✕</Text>
        </Pressable>
      )}
    </View>
  );
}

/** A row of categories to scroll sideways; one at a time. */
export function CategoryBar(props: {
  categories: { name: string; count: number }[];
  selected: string | null;
  onSelect: (category: string | null) => void;
}) {
  const chips: { name: string | null; label: string }[] = [
    { name: null, label: 'Toutes catégories' },
    ...props.categories.map(({ name, count }) => ({ name, label: `${categoryEmoji(name)} ${name} (${count})` })),
  ];
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.chips}
    >
      {chips.map(({ name, label }) => {
        const on = props.selected === name;
        return (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[styles.chip, on && styles.chipOn]}
            onPress={() => props.onSelect(name)}
          >
            <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
  },
  icon: { fontSize: 18 },
  input: { flex: 1, minHeight: 48, fontSize: 16, color: colors.ink },
  clear: { width: 32, height: 44, alignItems: 'center', justifyContent: 'center' },
  clearText: { fontSize: 18, color: colors.muted },
  chips: { gap: 8 },
  chip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 20, backgroundColor: colors.pale },
  chipOn: { backgroundColor: colors.green },
  chipText: { fontSize: 14, fontWeight: '700', color: colors.forest },
  chipTextOn: { color: '#fff' },
});
