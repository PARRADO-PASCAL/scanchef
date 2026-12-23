import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { CookedPanel } from './CookedPanel';
import { requirement, type Recipe } from './recipes';
import type { Cooking, StockLine, Used } from './stock';
import { Button, colors } from './ui';

type Props = {
  recipe: Recipe;
  bought: ReadonlySet<string>;
  atHome: ReadonlySet<string>;
  onToggleAtHome: (need: string) => void;
  favourite: boolean;
  onToggleFavourite: () => void;
  stock: StockLine[];
  /** The times this recipe was made. */
  history: Cooking[];
  onCooked: (times: number, used: Used[]) => void;
  onUndoCooked: (id: string) => void;
  onClose: () => void;
};

export function RecipeScreen(props: Props) {
  const { recipe, bought, atHome, favourite, onToggleAtHome, onToggleFavourite, onClose } = props;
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
              <Text style={styles.muted}>Touche un ingrédient manquant si tu en as déjà chez toi.</Text>
              {recipe.ingredients.map((line, index) => {
                const need = requirement(line);
                const isBought = need !== null && bought.has(need);
                const isHome = need !== null && !isBought && atHome.has(need);
                const missing = need !== null && !isBought && !isHome;
                return (
                  <Pressable
                    key={index}
                    accessibilityRole="button"
                    disabled={need === null || isBought}
                    style={styles.ingredient}
                    onPress={() => need && onToggleAtHome(need)}
                  >
                    <Text style={[styles.text, styles.grow]}>{line.text}</Text>
                    <Text style={missing ? styles.missing : need ? styles.have : styles.muted}>
                      {missing ? 'manque' : isBought ? 'acheté' : isHome ? 'chez toi' : 'placard'}
                    </Text>
                  </Pressable>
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

            <CookedPanel
              recipe={recipe}
              stock={props.stock}
              history={props.history}
              onCooked={props.onCooked}
              onUndo={props.onUndoCooked}
            />

            {url && (
              <Text style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL(url).catch(() => {})}>
                {attribution(recipe)}
              </Text>
            )}
            <Button secondary label="Retour" onPress={onClose} />
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

function attribution({ id, chef }: Recipe) {
  if (id.startsWith('WIKI-')) return 'Recette du livre de cuisine de Wikibooks et ses contributeurs, licence CC BY-SA 4.0';
  return `Recette${chef ? ` de ${chef}` : ''}, METRO France (metro.fr), licence CC BY 4.0`;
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
  missing: { fontSize: 14, fontWeight: '600', color: colors.alert },
  have: { fontSize: 14, fontWeight: '600', color: colors.green },
  steps: { gap: 8 },
  link: { fontSize: 14, color: colors.green, textDecorationLine: 'underline' },
});
