import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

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

/** One tab per course, sharing the width so that all stay in sight. */
export function CategoryTabs(props: {
  categories: { name: string; count: number }[];
  selected: string | null;
  onSelect: (category: string | null) => void;
}) {
  const tabs = [
    { name: null as string | null, emoji: '🍴', label: 'Toutes', count: null as number | null },
    ...props.categories.map(({ name, count }) => ({ name, emoji: categoryEmoji(name), label: name, count })),
  ];
  return (
    <View style={styles.tabs}>
      {tabs.map(({ name, emoji, label, count }) => {
        const on = props.selected === name;
        return (
          <Pressable
            key={label}
            accessibilityRole="tab"
            accessibilityLabel={count === null ? label : `${label} (${count})`}
            accessibilityState={{ selected: on }}
            style={[styles.tab, on && styles.tabOn]}
            onPress={() => props.onSelect(name)}
          >
            <Text style={styles.icon}>{emoji}</Text>
            <Text style={[styles.tabText, on && styles.tabTextOn]}>{label}</Text>
            <Text style={styles.count}>{count ?? ' '}</Text>
          </Pressable>
        );
      })}
    </View>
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
  tabs: { flexDirection: 'row', borderBottomWidth: 2, borderBottomColor: colors.line },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 6, borderBottomWidth: 4, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: colors.green },
  tabText: { fontSize: 14, fontWeight: '700', color: colors.muted },
  tabTextOn: { color: colors.forest },
  count: { fontSize: 12, color: colors.muted },
});
