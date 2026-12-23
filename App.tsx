import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  SectionList,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import recipeData from './data/recipes.json';
import { applyCorrections, remember } from './src/corrections';
import { ingredientOf } from './src/ingredients';
import { ItemEditor } from './src/ItemEditor';
import { searchOnline } from './src/online';
import { createItem, formatSize, parseReceipt, type ReceiptItem } from './src/parseReceipt';
import { describe, pickPhoto, readRows } from './src/readPhoto';
import { compare, suggest, type Recipe, type Suggestion } from './src/recipes';
import { RecipeScreen, summary } from './src/RecipeScreen';
import {
  loadAtHome,
  loadFavourites,
  loadOnlineFavourites,
  loadReceipt,
  saveAtHome,
  saveFavourites,
  saveOnlineFavourites,
  saveReceipt,
  type Reading,
} from './src/storage';
import { Button, colors } from './src/ui';

const RECIPES = recipeData as Recipe[];

type Tab = 'shopping' | 'recipes' | 'favourites';
const TABS: { tab: Tab; label: string }[] = [
  { tab: 'shopping', label: 'Courses' },
  { tab: 'recipes', label: 'Recettes' },
  { tab: 'favourites', label: 'Favoris' },
];

const euros = (value: number) => `${value.toFixed(2).replace('.', ',')} €`;

export default function App() {
  const [tab, setTab] = useState<Tab>('shopping');
  const [reading, setReading] = useState<Reading | null>(null);
  const [favourites, setFavourites] = useState<string[]>([]);
  const [online, setOnline] = useState<Recipe[] | null>(null);
  const [kept, setKept] = useState<Recipe[]>([]);
  const [searching, setSearching] = useState(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [home, setHome] = useState<string[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [opened, setOpened] = useState<Recipe | null>(null);
  const [showAside, setShowAside] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const bought = useMemo(
    () =>
      new Set(
        (reading?.items ?? []).flatMap((item) => (item.cooking && ingredientOf(item.name)) || [])
      ),
    [reading]
  );
  const atHome = useMemo(() => new Set(home), [home]);
  const have = useMemo(() => new Set([...bought, ...home]), [bought, home]);
  const { ready, incomplete } = useMemo(() => suggest(RECIPES, have), [have]);
  const saved = useMemo(
    () =>
      [...RECIPES, ...kept]
        .filter(({ id }) => favourites.includes(id))
        .map((recipe) => compare(recipe, have)),
    [favourites, kept, have]
  );
  const fromWeb = useMemo(
    () =>
      (online ?? [])
        .map((recipe) => compare(recipe, have))
        .sort((a, b) => a.missing.length - b.missing.length || b.owned - a.owned),
    [online, have]
  );

  async function search() {
    setSearching(true);
    setOnlineError(null);
    try {
      setOnline(await searchOnline(have));
    } catch (error) {
      setOnlineError(`Recherche impossible : ${describe(error)}`);
    } finally {
      setSearching(false);
    }
  }

  /** Runs a write to the phone's storage without losing what is on screen if it fails. */
  function store(write: () => void) {
    try {
      write();
    } catch (error) {
      setMessage(`Enregistrement impossible : ${describe(error)}`);
    }
  }

  const update = useCallback((next: Reading) => {
    setReading(next);
    store(() => saveReceipt(next));
  }, []);

  const read = useCallback(
    async (uri: string) => {
      setShowAside(false);
      setOnline(null);
      setOnlineError(null);
      setMessage(null);
      setBusy(true);
      try {
        const rows = await readRows(uri);
        const parsed = parseReceipt(rows);
        update({ ...parsed, items: applyCorrections(parsed.items), rows });
      } catch (error) {
        setMessage(`Lecture impossible : ${describe(error)}`);
      } finally {
        setBusy(false);
      }
    },
    [update]
  );

  useEffect(() => {
    store(() => {
      setFavourites(loadFavourites());
      setHome(loadAtHome());
      setKept(loadOnlineFavourites());
      setReading(loadReceipt());
    });
    // Android may kill the app while the camera is open; recover the photo on restart.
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
    if (!reading) return;
    setEditing(null);
    update({ ...reading, items: reading.items.map((old, i) => (i === index ? item : old)) });
    store(() => remember(item));
  }

  function remove(index: number) {
    if (!reading) return;
    setEditing(null);
    update({
      ...reading,
      items: reading.items.filter((_, i) => i !== index),
      ignored: [reading.items[index].label, ...reading.ignored],
    });
  }

  /** Turns an ignored line into a product and opens it for editing. */
  function recover(index: number) {
    if (!reading) return;
    const [item] = applyCorrections([createItem(reading.ignored[index], 0)]);
    update({
      ...reading,
      items: [...reading.items, { ...item, cooking: true }],
      ignored: reading.ignored.filter((_, i) => i !== index),
    });
    setEditing(reading.items.length);
  }

  function toggleFavourite(id: string) {
    const next = favourites.includes(id) ? favourites.filter((f) => f !== id) : [...favourites, id];
    setFavourites(next);
    const others = kept.filter((recipe) => recipe.id !== id);
    const found = next.includes(id) ? online?.find((recipe) => recipe.id === id) : undefined;
    const nextKept = found ? [...others, found] : others;
    setKept(nextKept);
    store(() => {
      saveFavourites(next);
      saveOnlineFavourites(nextKept);
    });
  }

  function toggleAtHome(need: string) {
    const next = home.includes(need) ? home.filter((h) => h !== need) : [...home, need];
    setHome(next);
    store(() => saveAtHome(next));
  }

  const items = reading?.items.map((item, index) => ({ item, index })) ?? [];
  const cooking = items.filter(({ item }) => item.cooking);
  const aside = items.filter(({ item }) => !item.cooking);
  const asideCount = aside.length + (reading?.ignored.length ?? 0);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.screen}>
        <StatusBar style="dark" />
        <View style={styles.tabs}>
          {TABS.map((t) => (
            <Pressable
              key={t.tab}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === t.tab }}
              style={[styles.tab, tab === t.tab && styles.tabOn]}
              onPress={() => setTab(t.tab)}
            >
              <Text style={[styles.tabText, tab === t.tab && styles.tabTextOn]}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
        {message && <Text style={[styles.message, styles.banner]}>{message}</Text>}

        {tab === 'shopping' && (
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.actions}>
              <Button label="Photographier" onPress={() => pick('camera')} disabled={busy} />
              <Button label="Choisir une photo" onPress={() => pick('library')} disabled={busy} />
            </View>
            {busy && <ActivityIndicator size="large" />}
            {!reading && !busy && (
              <Text style={styles.hint}>
                Pose le ticket à plat, bien éclairé, et cadre-le en entier.
              </Text>
            )}
            {reading && cooking.length === 0 && (
              <Text style={styles.hint}>
                Aucun ingrédient reconnu. Regarde ce qui a été écarté ci-dessous.
              </Text>
            )}
            {cooking.length > 0 && (
              <View>
                <Text style={styles.section}>Pour cuisiner ({cooking.length})</Text>
                {cooking.map(({ item, index }) => (
                  <Pressable
                    key={index}
                    accessibilityRole="button"
                    style={styles.item}
                    onPress={() => setEditing(index)}
                  >
                    <View style={styles.itemText}>
                      <Text style={styles.name}>{item.name}</Text>
                      <Text style={[styles.detail, !item.size && styles.missing]}>{contentOf(item)}</Text>
                      {!ingredientOf(item.name) && (
                        <Text style={styles.missing}>Inconnu des recettes, touche pour préciser le nom</Text>
                      )}
                    </View>
                    {item.price > 0 && <Text style={styles.name}>{euros(item.price)}</Text>}
                  </Pressable>
                ))}
              </View>
            )}
            {bought.size > 0 && (
              <Button label="Voir les recettes" onPress={() => setTab('recipes')} />
            )}
            {reading && <TotalCheck reading={reading} />}
            {reading && asideCount > 0 && (
              <Button
                secondary
                label={`${showAside ? 'Masquer' : 'Voir'} ce qui est écarté (${asideCount})`}
                onPress={() => setShowAside(!showAside)}
              />
            )}
            {reading && showAside && (
              <View>
                <Text style={styles.detail}>Touche une ligne pour l'ajouter à la liste.</Text>
                {aside.map(({ item, index }) => (
                  <Pressable
                    key={index}
                    accessibilityRole="button"
                    style={styles.item}
                    onPress={() => save(index, { ...item, cooking: true })}
                  >
                    <Text style={styles.name}>{item.name}</Text>
                  </Pressable>
                ))}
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
        )}
        {tab === 'recipes' && (
          <RecipeList
            header={
              have.size > 0 ? (
                <View style={styles.header}>
                  <Button label="Chercher en ligne" onPress={search} disabled={searching} />
                  <Text style={styles.detail}>
                    Wikibooks reçoit seulement des noms d'ingrédients, jamais ton ticket.
                  </Text>
                  {searching && <ActivityIndicator />}
                  {onlineError && <Text style={styles.message}>{onlineError}</Text>}
                  {online?.length === 0 && <Text style={styles.detail}>Aucune recette trouvée en ligne.</Text>}
                </View>
              ) : null
            }
            sections={[
              ...(fromWeb.length > 0 ? [{ title: `Trouvées en ligne (${fromWeb.length})`, data: fromWeb }] : []),
              ...(
              ready.length + incomplete.length === 0
                ? []
                : [
                    {
                      title: `Réalisables maintenant (${ready.length})`,
                      note:
                        ready.length === 0
                          ? 'Aucune pour le moment. Ouvre une recette ci-dessous et touche les ingrédients que tu as déjà chez toi.'
                          : 'Sel, huile, farine et autres basiques sont supposés être dans ton placard. Vérifie les quantités.',
                      data: ready,
                    },
                    { title: 'Il manque des ingrédients', data: incomplete },
                  ]
              ),
            ]}
            empty="Scanne un ticket pour voir les recettes qui utilisent tes achats."
            onOpen={setOpened}
          />
        )}
        {tab === 'favourites' && (
          <RecipeList
            sections={saved.length > 0 ? [{ data: saved }] : []}
            empty="Aucun favori. Ouvre une recette et touche « Ajouter aux favoris »."
            onOpen={setOpened}
          />
        )}

        {reading && editing !== null && reading.items[editing] && (
          <ItemEditor
            key={editing}
            item={reading.items[editing]}
            onSave={(item) => save(editing, item)}
            onRemove={() => remove(editing)}
            onClose={() => setEditing(null)}
          />
        )}
        {opened && (
          <RecipeScreen
            recipe={opened}
            bought={bought}
            atHome={atHome}
            onToggleAtHome={toggleAtHome}
            favourite={favourites.includes(opened.id)}
            onToggleFavourite={() => toggleFavourite(opened.id)}
            onClose={() => setOpened(null)}
          />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function RecipeList(props: {
  header?: React.ReactElement | null;
  sections: { title?: string; note?: string; data: Suggestion[] }[];
  empty: string;
  onOpen: (recipe: Recipe) => void;
}) {
  return (
    <SectionList
      sections={props.sections}
      stickySectionHeadersEnabled={false}
      ListHeaderComponent={props.header ?? undefined}
      keyExtractor={({ recipe }) => recipe.id}
      contentContainerStyle={styles.list}
      ListEmptyComponent={<Text style={styles.hint}>{props.empty}</Text>}
      renderSectionHeader={({ section }) =>
        section.title ? (
          <View style={styles.header}>
            <Text style={styles.section}>{section.title}</Text>
            {section.note && <Text style={styles.detail}>{section.note}</Text>}
          </View>
        ) : null
      }
      renderItem={({ item: { recipe, missing } }) => (
        <Pressable accessibilityRole="button" style={styles.item} onPress={() => props.onOpen(recipe)}>
          <View style={styles.itemText}>
            <Text style={styles.name}>{recipe.title}</Text>
            <Text style={styles.detail}>{summary(recipe)}</Text>
            {missing.length === 0 ? (
              <Text style={styles.owned}>Tu as tous les ingrédients</Text>
            ) : (
              <Text style={styles.missing}>{describeMissing(missing)}</Text>
            )}
          </View>
        </Pressable>
      )}
    />
  );
}

function describeMissing(missing: string[]) {
  const shown = missing.slice(0, 5).join(', ');
  const more = missing.length - 5;
  return `Il manque : ${shown}${more > 0 ? ` et ${more} autre${more > 1 ? 's' : ''}` : ''}`;
}

function contentOf({ quantity, size }: ReceiptItem) {
  const count = quantity === 1 ? '' : `${String(quantity).replace('.', ',')} × `;
  return size ? count + formatSize(size) : `${count}Poids inconnu, touche pour l'ajouter`;
}

/** A gap with the printed total means that a line was missed or misread. */
function TotalCheck({ reading }: { reading: Reading }) {
  if (reading.total === null) return null;
  const sum = reading.items.reduce((s, item) => s + item.price, 0) - reading.discounts;
  if (Math.abs(sum - reading.total) < 0.015) return null;
  return (
    <Text style={styles.missing}>
      Le ticket indique {euros(reading.total)}, les lignes lues font {euros(sum)}. Un article a pu être mal
      lu.
    </Text>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.line },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 14, borderBottomWidth: 3, borderBottomColor: '#fff' },
  tabOn: { borderBottomColor: colors.green },
  tabText: { fontSize: 16, color: colors.muted },
  tabTextOn: { fontWeight: '700', color: colors.green },
  actions: { flexDirection: 'row', gap: 12 },
  content: { padding: 16, gap: 20 },
  list: { paddingHorizontal: 16, paddingVertical: 8 },
  header: { paddingTop: 16, gap: 6 },
  hint: { fontSize: 16, color: colors.muted, paddingVertical: 8 },
  message: { fontSize: 16, color: colors.alert },
  banner: { padding: 16 },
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
  owned: { fontSize: 14, fontWeight: '600', color: colors.green },
  missing: { fontSize: 14, color: colors.alert },
});
