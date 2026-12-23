import { Linking, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { STAPLES } from './ingredients';
import type { Recipe } from './recipes';
import { Button, colors } from './ui';

type Props = {
  recipe: Recipe;
  bought: ReadonlySet<string>;
  favourite: boolean;
  onToggleFavourite: () => void;
  onClose: () => void;
};

export function RecipeScreen({ recipe, bought, favourite, onToggleFavourite, onClose }: Props) {
  const { url } = recipe;
  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider>
        <SafeAreaView style={styles.screen}>
          <ScrollView contentContainerStyle={styles.content}>
            <Text style={styles.title}>{recipe.title}</Text>
            <Text style={styles.muted}>{summary(recipe)}</Text>
            <Button
              secondary={favourite}
              label={favourite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
              onPress={onToggleFavourite}
            />

            <View>
              <Text style={styles.heading}>Ingrédients</Text>
              {recipe.ingredients.map(({ text, id }, index) => {
                const have = id !== null && bought.has(id);
                const note = have ? 'acheté' : id && STAPLES.has(id) ? 'placard' : '';
                return (
                  <View key={index} style={styles.ingredient}>
                    <Text style={[styles.text, styles.grow, have && styles.have]}>{text}</Text>
                    {note !== '' && <Text style={have ? styles.haveNote : styles.muted}>{note}</Text>}
                  </View>
                );
              })}
            </View>

            <View style={styles.steps}>
              <Text style={styles.heading}>Préparation</Text>
              {recipe.steps.map((step, index) => (
                <Text key={index} style={styles.text}>
                  {index + 1}. {step}
                </Text>
              ))}
            </View>

            {url && (
              <Text style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL(url).catch(() => {})}>
                Recette{recipe.chef ? ` de ${recipe.chef}` : ''}, METRO France (metro.fr), licence CC BY 4.0
              </Text>
            )}
            <Button secondary label="Retour" onPress={onClose} />
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

export function summary({ category, minutes, servings }: Recipe) {
  return [category, minutes && `${minutes} min`, servings && `${servings} pers.`].filter(Boolean).join(', ');
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 16, gap: 16 },
  title: { fontSize: 24, fontWeight: '700', color: colors.ink },
  heading: { fontSize: 18, fontWeight: '700', color: colors.ink, paddingBottom: 4 },
  text: { fontSize: 16, lineHeight: 23, color: colors.ink },
  muted: { fontSize: 14, color: colors.muted },
  grow: { flex: 1 },
  ingredient: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  have: { fontWeight: '600' },
  haveNote: { fontSize: 14, fontWeight: '600', color: colors.green },
  steps: { gap: 8 },
  link: { fontSize: 14, color: colors.green, textDecorationLine: 'underline' },
});
