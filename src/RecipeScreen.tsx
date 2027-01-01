import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { CookedPanel } from './CookedPanel';
import { categoryEmoji, ingredientEmoji } from './look';
import { requirement, type Recipe } from './recipes';
import type { Cooking, StockLine, Used } from './stock';
import { Button, card, colors, Tile } from './ui';
import type { Unsized } from './unsized';
import type { Size } from './parseReceipt';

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
  unsized: Unsized[];
  onSetSize: (product: Unsized, size: Size) => void;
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
            <View style={styles.cover}>
              <Tile emoji={categoryEmoji(recipe.category)} size={88} />
              <Text style={styles.title}>{recipe.title}</Text>
              <Text style={styles.subtitle}>{summary(recipe)}</Text>
            </View>
            <Button
              icon={favourite ? '💔' : '❤️'}
              secondary
              label={favourite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
              onPress={onToggleFavourite}
            />

            <View style={styles.block}>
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
                    <Text style={styles.emoji}>{ingredientEmoji(line.id)}</Text>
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
                <View key={index} style={styles.step}>
                  <Text style={styles.number}>{index + 1}</Text>
                  <Text style={[styles.text, styles.grow]}>{step}</Text>
                </View>
              ))}
            </View>

            <CookedPanel
              recipe={recipe}
              stock={props.stock}
              history={props.history}
              unsized={props.unsized}
              onSetSize={props.onSetSize}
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

export function summary({ id, category, minutes, servings }: Recipe) {
  const source = id.startsWith('WIKI-') && 'Wikibooks';
  return [category, source, minutes && `${minutes} min`, servings && `${servings} pers.`].filter(Boolean).join(', ');
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  content: { padding: 16, gap: 16 },
  cover: { alignItems: 'center', gap: 8, padding: 20, borderRadius: 24, backgroundColor: colors.forest },
  title: { fontSize: 24, fontWeight: '800', color: '#fff', textAlign: 'center' },
  subtitle: { fontSize: 14, color: '#cfe6da', textAlign: 'center' },
  block: { ...card, padding: 16 },
  emoji: { fontSize: 20 },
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
  steps: { ...card, padding: 16, gap: 14 },
  step: { flexDirection: 'row', gap: 12 },
  number: {
    width: 28,
    height: 28,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: colors.orange,
    color: '#fff',
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 28,
  },
  link: { fontSize: 14, color: colors.green, textDecorationLine: 'underline' },
});
