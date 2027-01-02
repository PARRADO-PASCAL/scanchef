import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  SectionList,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import recipeData from './data/recipes.json';
import { AccountScreen } from './src/AccountScreen';
import { categoriesOf, inCategory, matchesName, withCourse } from './src/browse';
import { applyCorrections, forget, lookup, remember } from './src/corrections';
import { ingredientOf } from './src/ingredients';
import { ItemEditor } from './src/ItemEditor';
import { itemFromRow, rescueLearned } from './src/learn';
import { categoryEmoji, ingredientEmoji } from './src/look';
import { mergeLines } from './src/merge';
import { searchByName, searchOnline } from './src/online';
import { Pantry } from './src/PantryScreen';
import { PhotoCard } from './src/PhotoCard';
import { createItem, formatSize, parseReceipt, type ReceiptItem, type Size } from './src/parseReceipt';
import { describe, pickPhotos, readRows } from './src/readPhoto';
import {
  compare,
  filterByMissing,
  suggest,
  type MissingFilter,
  type Recipe,
  type Suggestion,
} from './src/recipes';
import { RecipeScreen, summary } from './src/RecipeScreen';
import { CategoryTabs, SearchField } from './src/RecipeSearch';
import {
  clearReceipt,
  keepRecent,
  loadAtHome,
  loadCooked,
  loadFavourites,
  loadOnlineFavourites,
  loadPurchases,
  loadRecent,
  refreshPantry,
  loadReceipt,
  saveAtHome,
  saveCooked,
  saveFavourites,
  saveOnlineFavourites,
  savePurchases,
  saveReceipt,
  type Purchase,
  type Reading,
} from './src/storage';
import { stockOf, type Cooking, type Used } from './src/stock';
import { onSyncedData, syncNow } from './src/sync';
import { Button, card, colors, Tile } from './src/ui';
import { restate, unsizedProducts, withSize, type Unsized } from './src/unsized';

const RECIPES = (recipeData as Recipe[]).map(withCourse);

/** Without a filter, only the closest incomplete recipes are listed. */
const INCOMPLETE_SHOWN = 40;

const FILTERS: { value: MissingFilter; label: string; title: string }[] = [
  { value: null, label: 'Toutes', title: '' },
  { value: 0, label: 'Réalisables', title: 'Réalisables maintenant' },
  { value: 1, label: 'Manque 1', title: 'Il manque un ingrédient' },
  { value: 2, label: 'Manque 2', title: 'Il manque deux ingrédients' },
];

type Tab = 'shopping' | 'pantry' | 'recipes' | 'account';
type RecipeView = 'search' | 'favourites';
const TABS: { tab: Tab; label: string; icon: string }[] = [
  { tab: 'shopping', label: 'Courses', icon: '🧾' },
  { tab: 'pantry', label: 'Placards', icon: '🫙' },
  { tab: 'recipes', label: 'Recettes', icon: '🍳' },
  { tab: 'account', label: 'Compte', icon: '👤' },
];

const euros = (value: number) => `${value.toFixed(2).replace('.', ',')} €`;

export default function App() {
  const [tab, setTab] = useState<Tab>('shopping');
  const [recipeView, setRecipeView] = useState<RecipeView>('search');
  const [reading, setReading] = useState<Reading | null>(null);
  // The latest list, for photos that finish reading after the screen has moved on.
  const latest = useRef<Reading | null>(null);
  const latestSearch = useRef(0);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [favourites, setFavourites] = useState<string[]>([]);
  const [online, setOnline] = useState<Recipe[] | null>(null);
  const [kept, setKept] = useState<Recipe[]>([]);
  const [recent, setRecent] = useState<Recipe[]>([]);
  const [searching, setSearching] = useState(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [home, setHome] = useState<string[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [opened, setOpened] = useState<Recipe | null>(null);
  const [showAside, setShowAside] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const [cooked, setCooked] = useState<Cooking[]>([]);

  const stock = useMemo(() => stockOf(purchases, cooked), [purchases, cooked]);
  const unsized = useMemo(() => unsizedProducts(purchases), [purchases]);
  const bought = useMemo(() => new Set(stock.map((line) => line.id)), [stock]);
  const atHome = useMemo(() => new Set(home), [home]);
  const have = useMemo(() => new Set([...bought, ...home]), [bought, home]);
  // Not truncated here: a filter must see every recipe.
  const { ready, incomplete } = useMemo(() => suggest(RECIPES, have, Infinity), [have]);
  const [filter, setFilter] = useState<MissingFilter>(null);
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

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  // What the web answered for the words typed.
  const [named, setNamed] = useState<{ query: string; recipes: Recipe[] } | null>(null);
  const typed = query.trim();
  const namedFound = useMemo(
    () => (named && named.query === typed ? named.recipes : null),
    [named, typed]
  );
  // By name, every recipe is looked at, even those with nothing in the cupboards.
  const byName = useMemo(() => {
    const found = namedFound ?? [];
    // What earlier searches found answers while the word is still being typed.
    const earlier = recent.filter((recipe) => matchesName(recipe, typed) && !found.some(({ id }) => id === recipe.id));
    const online = [...found, ...earlier];
    const local = [...RECIPES, ...kept.filter(({ id }) => !online.some((recipe) => recipe.id === id))];
    const closest = (list: Recipe[]) =>
      list.map((recipe) => compare(recipe, have)).sort((a, b) => a.missing.length - b.missing.length || b.owned - a.owned);
    return { web: closest(online), local: closest(local.filter((recipe) => matchesName(recipe, typed))) };
  }, [namedFound, recent, kept, have, typed]);
  const lists = typed ? [byName.web, byName.local] : [fromWeb, ready, incomplete];
  // Favourites have their own tabs: a choice made there does not filter the search.
  const [savedCategory, setSavedCategory] = useState<string | null>(null);
  const savedCategories = categoriesOf([saved]);
  const savedChosen = savedCategories.some(({ name }) => name === savedCategory) ? savedCategory : null;
  const shownSaved = inCategory(saved, savedChosen);
  const categories = categoriesOf(lists);
  // A category that the new results do not have would hide everything.
  const chosen = categories.some(({ name }) => name === category) ? category : null;

  function showSearch() {
    setTab('recipes');
    setRecipeView('search');
    setQuery('');
  }

  function keepFound(recipes: Recipe[]) {
    store(() => {
      keepRecent(recipes);
      setRecent(loadRecent());
    });
  }

  async function searchName() {
    if (!typed) return;
    const run = ++latestSearch.current;
    setSearching(true);
    setOnlineError(null);
    try {
      const recipes = await searchByName(typed);
      keepFound(recipes);
      if (run === latestSearch.current) setNamed({ query: typed, recipes });
    } catch (error) {
      if (run === latestSearch.current) setOnlineError(`Recherche impossible : ${describe(error)}`);
    } finally {
      if (run === latestSearch.current) setSearching(false);
    }
  }

  async function search(ingredients: Iterable<string>) {
    // Only the latest search may answer: saving a list starts one by itself.
    const run = ++latestSearch.current;
    setSearching(true);
    setOnlineError(null);
    try {
      const found = await searchOnline(ingredients);
      keepFound(found);
      if (run === latestSearch.current) setOnline(found);
    } catch (error) {
      if (run === latestSearch.current) setOnlineError(`Recherche impossible : ${describe(error)}`);
    } finally {
      if (run === latestSearch.current) setSearching(false);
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
    latest.current = next;
    setReading(next);
    store(() => saveReceipt(next));
  }, []);

  /** Reads photos one after the other and adds what they say to the current list. */
  const read = useCallback(
    async (uris: string[]) => {
      setShowAside(false);
      setOnline(null);
      setOnlineError(null);
      setMessage(null);
      setNotice(null);
      setBusy(true);
      let lines = latest.current;
      let duplicates = 0;
      const failures: string[] = [];
      for (const uri of uris) {
        try {
          const rows = await readRows(uri);
          const parsed = rescueLearned(parseReceipt(rows), lookup);
          const merged = mergeLines(lines, { ...parsed, items: applyCorrections(parsed.items), rows });
          lines = merged.lines;
          duplicates += merged.duplicates;
        } catch (error) {
          failures.push(describe(error));
        }
      }
      if (lines && lines !== latest.current) update(lines);
      const notes = [
        failures.length > 0 && `Lecture impossible : ${failures[0]}`,
        duplicates > 0 &&
          `${duplicates} ligne${duplicates > 1 ? 's' : ''} déjà lue${duplicates > 1 ? 's' : ''} sur une photo précédente, comptée${duplicates > 1 ? 's' : ''} une seule fois. Corrige la quantité si c'est une erreur.`,
      ].filter(Boolean);
      if (notes.length > 0) setMessage(notes.join(' '));
      setBusy(false);
    },
    [update]
  );

  // Brings back on screen what a sync took from the sheet (another phone changed it).
  useEffect(() => {
    syncNow();
    return onSyncedData((keys) => {
      store(() => {
        if (keys.includes('favourites')) setFavourites(loadFavourites());
        if (keys.includes('at-home')) setHome(loadAtHome());
        if (keys.includes('online-favourites')) setKept(loadOnlineFavourites().map(withCourse));
        if (keys.includes('purchases')) setPurchases(loadPurchases());
        if (keys.includes('cooked')) setCooked(loadCooked());
      });
    });
  }, []);

  useEffect(() => {
    store(() => {
      setFavourites(loadFavourites());
      setHome(loadAtHome());
      setKept(loadOnlineFavourites().map(withCourse));
      setRecent(loadRecent());
      setPurchases(loadPurchases());
      setCooked(loadCooked());
      refreshPantry();
      // Earlier versions left a saved list on screen: it is already among the purchases.
      const pending = loadReceipt();
      if (pending?.savedId) clearReceipt();
      latest.current = pending?.savedId ? null : pending;
      setReading(latest.current);
    });
    // Android may kill the app while the camera is open; recover the photo on restart.
    ImagePicker.getPendingResultAsync()
      .then((pending) => {
        if (pending && 'assets' in pending && pending.assets?.length) {
          read(pending.assets.map((asset) => asset.uri));
        }
      })
      .catch((error) => setMessage(`Photo perdue : ${describe(error)}`));
  }, [read]);

  async function pick(source: 'camera' | 'library') {
    try {
      const uris = await pickPhotos(source, true);
      if (uris.length > 0) await read(uris);
    } catch (error) {
      setMessage(`Photo impossible : ${describe(error)}`);
    }
  }

  /** Asks before throwing away a list that was not saved. */
  function confirmDiscard(title: string, action: () => void) {
    if (!reading || reading.items.length === 0) return action();
    Alert.alert(title, 'La liste en cours n\'est pas encore dans tes placards.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Continuer', style: 'destructive', onPress: action },
    ]);
  }

  /** Empties the current list from the screen and from the phone's storage. */
  function closeList() {
    latest.current = null;
    setReading(null);
    setEditing(null);
    setShowAside(false);
    setOnline(null);
    setMessage(null);
    setNotice(null);
    store(clearReceipt);
  }

  function startOver() {
    confirmDiscard('Nouvelle liste', closeList);
  }

  function setQuantity(index: number, quantity: number) {
    if (!reading) return;
    update({ ...reading, items: reading.items.map((old, i) => (i === index ? { ...old, quantity } : old)) });
  }

  /**
   * Keeps the list as a purchase, clears it from the screen, then looks for recipes with
   * what is now in the cupboards.
   */
  function saveList() {
    if (!reading || reading.items.length === 0) return;
    const { items, ignored, discounts, total } = reading;
    const purchase: Purchase = {
      id: String(Date.now()),
      date: new Date().toISOString(),
      items,
      ignored,
      discounts,
      total,
    };
    const next = [purchase, ...purchases];
    store(() => {
      savePurchases(next);
      setPurchases(next);
      closeList();
      setNotice(`${items.length} produit${items.length > 1 ? 's ajoutés' : ' ajouté'} dans tes placards.`);
      // The search only takes the first few ingredients: those just bought go first.
      const left = stockOf(next, cooked).map((line) => line.id);
      const fresh = items.flatMap((item) => (item.cooking ? (ingredientOf(item.name) ?? []) : []));
      const wanted = new Set([...fresh.filter((id) => left.includes(id)), ...left, ...home]);
      if (wanted.size === 0) return;
      showSearch();
      search(wanted);
    });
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
    store(() => forget(reading.items[index].label));
    update({
      ...reading,
      items: reading.items.filter((_, i) => i !== index),
      ignored: [reading.items[index].label, ...reading.ignored],
    });
  }

  /** Asks first: a removed line loses its price, quantity and weight. */
  function confirmRemove(index: number, name: string) {
    Alert.alert('Retirer ce produit ?', name, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Retirer', style: 'destructive', onPress: () => remove(index) },
    ]);
  }

  /** Turns an ignored line into a product and opens it for editing. */
  function recover(index: number) {
    if (!reading) return;
    const [item] = applyCorrections([itemFromRow(reading.ignored[index])]);
    update({
      ...reading,
      items: [...reading.items, { ...item, cooking: true }],
      ignored: reading.ignored.filter((_, i) => i !== index),
    });
    setEditing(reading.items.length);
  }

  /** Adds a product the photo did not give, and learns it for the next receipts. */
  function add(item: ReceiptItem) {
    setAdding(false);
    const list = reading ?? { items: [], ignored: [], discounts: 0, total: null, rows: [] };
    update({ ...list, items: [...list.items, item] });
    store(() => remember(item));
  }

  function toggleFavourite(id: string) {
    const next = favourites.includes(id) ? favourites.filter((f) => f !== id) : [...favourites, id];
    setFavourites(next);
    const others = kept.filter((recipe) => recipe.id !== id);
    const found = next.includes(id)
      ? [...(online ?? []), ...(named?.recipes ?? []), ...recent].find((recipe) => recipe.id === id)
      : undefined;
    const nextKept = found ? [...others, found] : others;
    setKept(nextKept);
    store(() => {
      saveFavourites(next);
      saveOnlineFavourites(nextKept);
    });
  }

  function keepCooked(next: Cooking[]) {
    store(() => {
      saveCooked(next);
      setCooked(next);
    });
  }

  function cook(recipeId: string, times: number, used: Used[]) {
    const now = new Date();
    keepCooked([...cooked, { id: String(now.getTime()), date: now.toISOString(), recipeId, times, used }]);
  }

  /** Gives the content of a saved product, in every list that holds it. */
  function setSize(product: Unsized, size: Size) {
    const nextPurchases = purchases.map((purchase) => ({ ...purchase, items: withSize(purchase.items, product, size) }));
    const nextCooked = restate(cooked, purchases, product, size);
    const sample = nextPurchases.flatMap(({ items }) => items).find(({ label }) => label === product.label);
    store(() => {
      savePurchases(nextPurchases);
      setPurchases(nextPurchases);
      saveCooked(nextCooked);
      setCooked(nextCooked);
      // Or saving the open list again would bring the unknown content back.
      if (reading) update({ ...reading, items: withSize(reading.items, product, size) });
      // For the next receipts.
      if (sample) remember(sample);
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
      <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
        <StatusBar style="light" />
        <View style={styles.hero}>
          <Image source={require('./assets/logo.png')} style={styles.logo} />
          <View>
            <Text style={styles.brand}>ScanChef</Text>
            <Text style={styles.tagline}>Du ticket à l'assiette</Text>
          </View>
        </View>
        <View style={styles.body}>
        {message && <Text style={[styles.message, styles.banner]}>{message}</Text>}

        {tab === 'shopping' && (
          <ScrollView contentContainerStyle={styles.content}>
            <PhotoCard adding={reading !== null} disabled={busy} onPick={pick} />
            {busy && <ActivityIndicator size="large" />}
            {notice && <Text style={styles.owned}>{notice}</Text>}
            {!reading && !busy && (
              <View style={styles.welcome}>
                <Text style={styles.welcomeTitle}>Pour une bonne lecture</Text>
                {[
                  ['🧾', 'Pose le ticket à plat, bien éclairé, et cadre-le en entier.'],
                  ['✂️', "Long ticket ? Prends plusieurs photos : les lignes communes ne comptent qu'une fois."],
                  ['🍳', 'Vérifie la liste, ajoute-la dans tes placards et découvre les recettes.'],
                ].map(([emoji, text]) => (
                  <View key={emoji} style={styles.stepRow}>
                    <Tile emoji={emoji} />
                    <Text style={styles.hintText}>{text}</Text>
                  </View>
                ))}
              </View>
            )}
            {reading && cooking.length === 0 && (
              <Text style={styles.hint}>
                Aucun ingrédient reconnu. Regarde ce qui a été écarté ci-dessous.
              </Text>
            )}
            {cooking.length > 0 && (
              <View style={styles.stack}>
                <Text style={styles.section}>Pour cuisiner ({cooking.length})</Text>
                {cooking.map(({ item, index }) => (
                  <Pressable
                    // The label too, so that a field never keeps the text of the removed line above it.
                    key={`${index}-${item.label}`}
                    accessibilityRole="button"
                    style={styles.line}
                    onPress={() => setEditing(index)}
                  >
                    <View style={styles.itemTop}>
                      <Tile emoji={ingredientEmoji(ingredientOf(item.name))} />
                      <View style={styles.itemText}>
                        <Text style={styles.name}>{item.name}</Text>
                        <Text style={[styles.detail, !item.size && styles.missing]}>{contentOf(item)}</Text>
                        {!ingredientOf(item.name) && (
                          <Text style={styles.missing}>Inconnu des recettes, touche pour préciser le nom</Text>
                        )}
                      </View>
                      {item.price > 0 && <Text style={styles.name}>{euros(item.price)}</Text>}
                    </View>
                    <View style={styles.itemBottom}>
                      <QuantityField value={item.quantity} onChange={(next) => setQuantity(index, next)} />
                      <View style={styles.itemActions}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Modifier ${item.name}`}
                          style={styles.edit}
                          onPress={() => setEditing(index)}
                        >
                          <Text style={styles.tabEmoji}>✏️</Text>
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Retirer ${item.name}`}
                          style={styles.remove}
                          onPress={() => confirmRemove(index, item.name)}
                        >
                          <Text style={styles.tabEmoji}>🗑️</Text>
                        </Pressable>
                      </View>
                    </View>
                  </Pressable>
                ))}
              </View>
            )}
            <Button secondary label="Ajouter un produit manquant" onPress={() => setAdding(true)} disabled={busy} />
            {purchases.length > 0 && bought.size > 0 && (
              <Button
                label="Voir les recettes"
                onPress={() => {
                  showSearch();
                  search(have);
                }}
              />
            )}
            {reading && <TotalCheck reading={reading} />}
            {reading && reading.items.length > 0 && (
              <Button
                label="Ajouter des ingrédients dans mes placards"
                onPress={saveList}
                disabled={busy}
              />
            )}
            {reading && asideCount > 0 && (
              <Button
                secondary
                label={`${showAside ? 'Masquer' : 'Voir'} ce qui est écarté (${asideCount})`}
                onPress={() => setShowAside(!showAside)}
              />
            )}
            {reading && showAside && (
              <View style={styles.stack}>
                {aside.map(({ item, index }) => (
                  <View key={index} style={styles.item}>
                    <View style={styles.itemText}>
                      <Text style={styles.name}>{item.name}</Text>
                    </View>
                    <AddButton label={item.name} onPress={() => save(index, { ...item, cooking: true })} />
                  </View>
                ))}
                {reading.ignored.map((row, index) => (
                  <View key={`${index}-${row}`} style={styles.item}>
                    <View style={styles.itemText}>
                      <Text style={styles.detail}>{row}</Text>
                    </View>
                    <AddButton label={row} onPress={() => recover(index)} />
                  </View>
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
            {reading && <Button secondary label="Nouvelle liste" onPress={startOver} disabled={busy} />}
          </ScrollView>
        )}
        {tab === 'pantry' && (
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.section}>Dans mes placards ({stock.length})</Text>
            <Pantry stock={stock} onCorrect={(correction) => keepCooked([...cooked, correction])} />
          </ScrollView>
        )}
        {tab === 'account' && (
          <ScrollView contentContainerStyle={styles.content}>
            <Text style={styles.section}>Mon compte</Text>
            <AccountScreen />
          </ScrollView>
        )}
        {tab === 'recipes' && (
          <>
            <RecipeViews selected={recipeView} favourites={saved.length} onSelect={setRecipeView} />
            {recipeView === 'favourites' ? (
              <RecipeList
                key="favourites"
                header={
                  saved.length > 0 ? (
                    <View style={styles.header}>
                      <CategoryTabs categories={savedCategories} selected={savedChosen} onSelect={setSavedCategory} />
                    </View>
                  ) : null
                }
                sections={shownSaved.length > 0 ? [{ data: shownSaved }] : []}
                empty="Aucun favori. Ouvre une recette et touche « Ajouter aux favoris »."
                onOpen={setOpened}
              />
            ) : (
              <RecipeList
                key="search"
                header={
                  <View style={styles.header}>
                    <SearchField
                      value={query}
                      onChange={(next) => {
                        setQuery(next);
                        setOnlineError(null);
                      }}
                      onSubmit={searchName}
                    />
                    {notice && !typed && <Text style={styles.owned}>{notice}</Text>}
                    {categories.length > 0 && (
                      <CategoryTabs categories={categories} selected={chosen} onSelect={setCategory} />
                    )}
                    {(typed !== '' || have.size > 0) && (
                      <>
                        <FilterBar
                          selected={filter}
                          lists={lists.map((list) => inCategory(list, chosen))}
                          onSelect={setFilter}
                        />
                        <Button
                          label={typed ? `Chercher « ${typed} » en ligne` : 'Chercher en ligne'}
                          onPress={() => (typed ? searchName() : search(have))}
                          disabled={searching}
                        />
                        <Text style={styles.detail}>
                          Wikibooks reçoit seulement des noms d'ingrédients ou les mots cherchés, jamais ton ticket.
                        </Text>
                      </>
                    )}
                    {searching && <ActivityIndicator />}
                    {onlineError && <Text style={styles.message}>{onlineError}</Text>}
                    {(typed ? namedFound : online)?.length === 0 && (
                      <Text style={styles.detail}>Aucune recette trouvée en ligne.</Text>
                    )}
                  </View>
                }
                sections={
                  typed
                    ? namedSections(filter, inCategory(byName.web, chosen), inCategory(byName.local, chosen))
                    : have.size === 0
                      ? []
                      : filter === null
                        ? allSections(
                            inCategory(fromWeb, chosen),
                            inCategory(ready, chosen),
                            inCategory(incomplete, chosen)
                          )
                        : filteredSections(filter, inCategory(fromWeb, chosen), [
                            ...inCategory(ready, chosen),
                            ...inCategory(incomplete, chosen),
                          ])
                }
                empty={
                  typed
                    ? 'Aucune recette de ce nom dans l\'appli. Essaie en ligne.'
                    : have.size === 0
                      ? 'Cherche une recette par son nom, ou ajoute des ingrédients dans tes placards pour voir ce que tu peux cuisiner.'
                      : "Aucune recette n'utilise les ingrédients de tes listes."
                }
                onOpen={setOpened}
              />
            )}
          </>
        )}

        </View>
        <SafeAreaView edges={['bottom']} style={styles.tabs}>
          {TABS.map((t) => (
            <Pressable
              key={t.tab}
              accessibilityRole="tab"
              accessibilityLabel={t.label}
              accessibilityState={{ selected: tab === t.tab }}
              style={styles.tab}
              onPress={() => setTab(t.tab)}
            >
              <View style={[styles.tabIcon, tab === t.tab && styles.tabIconOn]}>
                <Text style={styles.tabEmoji}>{t.icon}</Text>
              </View>
              <Text style={[styles.tabText, tab === t.tab && styles.tabTextOn]}>{t.label}</Text>
            </Pressable>
          ))}
        </SafeAreaView>

        {reading && editing !== null && reading.items[editing] && (
          <ItemEditor
            key={editing}
            item={reading.items[editing]}
            onSave={(item) => save(editing, item)}
            onRemove={() => remove(editing)}
            onClose={() => setEditing(null)}
          />
        )}
        {adding && (
          <ItemEditor item={createItem('', 0)} isNew onSave={add} onClose={() => setAdding(false)} />
        )}
        {opened && (
          <RecipeScreen
            recipe={opened}
            bought={bought}
            atHome={atHome}
            onToggleAtHome={toggleAtHome}
            favourite={favourites.includes(opened.id)}
            onToggleFavourite={() => toggleFavourite(opened.id)}
            stock={stock}
            history={cooked.filter(({ recipeId }) => recipeId === opened.id)}
            unsized={unsized}
            onSetSize={setSize}
            onCooked={(times, used) => cook(opened.id, times, used)}
            onUndoCooked={(id) => keepCooked(cooked.filter((meal) => meal.id !== id))}
            onClose={() => setOpened(null)}
          />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function AddButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Ajouter ${label}`}
      style={styles.link}
      onPress={onPress}
    >
      <Text style={styles.linkText}>Ajouter</Text>
    </Pressable>
  );
}

function filteredSections(filter: MissingFilter, fromWeb: Suggestion[], local: Suggestion[]) {
  const web = filterByMissing(fromWeb, filter);
  const found = filterByMissing(local, filter);
  const title = FILTERS.find(({ value }) => value === filter)?.title;
  return [
    ...(web.length > 0 ? [{ title: `Trouvées en ligne (${web.length})`, data: web }] : []),
    {
      title: `${title} (${found.length})`,
      note: found.length === 0 ? 'Aucune recette dans ce cas pour le moment.' : undefined,
      data: found,
    },
  ];
}

function allSections(fromWeb: Suggestion[], ready: Suggestion[], incomplete: Suggestion[]) {
  return [
    ...(fromWeb.length > 0 ? [{ title: `Trouvées en ligne (${fromWeb.length})`, data: fromWeb }] : []),
    ...(ready.length + incomplete.length === 0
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
          { title: 'Il manque des ingrédients', data: incomplete.slice(0, INCOMPLETE_SHOWN) },
        ]),
  ];
}

/** The results of a search by name: the app's recipes, then those from the web. */
function namedSections(filter: MissingFilter, web: Suggestion[], local: Suggestion[]) {
  const section = (title: string, list: Suggestion[]) => {
    const data = filterByMissing(list, filter);
    return data.length > 0 ? [{ title: `${title} (${data.length})`, data }] : [];
  };
  return [...section("Dans l'appli", local), ...section('Trouvées en ligne', web)];
}

/** The two halves of the recipes tab: looking for recipes, and the ones kept. */
function RecipeViews(props: { selected: RecipeView; favourites: number; onSelect: (view: RecipeView) => void }) {
  const views: { view: RecipeView; label: string }[] = [
    { view: 'search', label: '🔎 Recherche' },
    { view: 'favourites', label: `❤️ Mes favoris (${props.favourites})` },
  ];
  return (
    <View style={styles.views}>
      {views.map(({ view, label }) => {
        const on = props.selected === view;
        return (
          <Pressable
            key={view}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[styles.view, on && styles.viewOn]}
            onPress={() => props.onSelect(view)}
          >
            <Text style={[styles.viewText, on && styles.viewTextOn]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** One choice at a time; each chip says how many recipes it shows. */
function FilterBar(props: {
  selected: MissingFilter;
  lists: Suggestion[][];
  onSelect: (filter: MissingFilter) => void;
}) {
  return (
    <View style={styles.filters}>
      {FILTERS.map(({ value, label }) => {
        const on = props.selected === value;
        const count = props.lists.reduce((sum, list) => sum + filterByMissing(list, value).length, 0);
        return (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[styles.filter, on && styles.filterOn]}
            onPress={() => props.onSelect(value)}
          >
            <Text style={[styles.filterText, on && styles.filterTextOn]}>
              {value === null ? label : `${label} (${count})`}
            </Text>
          </Pressable>
        );
      })}
    </View>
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
      keyboardShouldPersistTaps="handled"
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
        <Pressable
          accessibilityRole="button"
          style={[styles.item, styles.recipe]}
          onPress={() => props.onOpen(recipe)}
        >
          <Tile emoji={categoryEmoji(recipe.category)} size={56} />
          <View style={styles.itemText}>
            <Text style={styles.recipeTitle}>{recipe.title}</Text>
            <Text style={styles.detail}>{summary(recipe)}</Text>
            {missing.length === 0 ? (
              <Text style={[styles.badge, styles.badgeReady]}>✓ Tu as tous les ingrédients</Text>
            ) : (
              <Text style={[styles.badge, styles.badgeMissing]}>{describeMissing(missing)}</Text>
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

const showNumber = (value: number) => String(value).replace('.', ',');

/** The number bought, with - and + for the usual case and a field for any other value. */
function QuantityField({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const [text, setText] = useState(showNumber(value));
  useEffect(() => setText(showNumber(value)), [value]);

  function commit() {
    const next = Number(text.replace(',', '.'));
    if (Number.isFinite(next) && next > 0) {
      if (next !== value) onChange(next);
      else setText(showNumber(value));
    } else {
      setText(showNumber(value));
    }
  }

  function step(by: number) {
    const next = Math.round((value + by) * 1000) / 1000;
    if (next > 0) onChange(next);
  }

  return (
    <View style={styles.quantity}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Une de moins"
        style={styles.step}
        onPress={() => step(-1)}
      >
        <Text style={styles.stepText}>−</Text>
      </Pressable>
      <TextInput
        accessibilityLabel="Quantité achetée"
        style={styles.quantityInput}
        value={text}
        onChangeText={setText}
        onBlur={commit}
        onSubmitEditing={commit}
        keyboardType="decimal-pad"
        selectTextOnFocus
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Une de plus"
        style={styles.step}
        onPress={() => step(1)}
      >
        <Text style={styles.stepText}>+</Text>
      </Pressable>
    </View>
  );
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
  screen: { flex: 1, backgroundColor: colors.forest },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  logo: { width: 44, height: 44 },
  brand: { fontSize: 22, fontWeight: '800', color: '#fff', letterSpacing: 0.3 },
  tagline: { fontSize: 13, color: '#cfe6da' },
  body: { flex: 1, backgroundColor: colors.cream, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  tabs: { flexDirection: 'row', backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.line },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8, gap: 2 },
  tabIcon: { paddingHorizontal: 18, paddingVertical: 3, borderRadius: 16 },
  tabIconOn: { backgroundColor: colors.pale },
  tabEmoji: { fontSize: 20 },
  tabText: { fontSize: 13, color: colors.muted },
  tabTextOn: { fontWeight: '700', color: colors.forest },
  content: { padding: 16, gap: 16 },
  list: { paddingHorizontal: 16, paddingBottom: 16, gap: 10 },
  header: { paddingTop: 16, gap: 8 },
  stack: { gap: 8 },
  welcome: { ...card, padding: 16, gap: 14 },
  welcomeTitle: { fontSize: 17, fontWeight: '800', color: colors.ink },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  hintText: { flex: 1, fontSize: 15, lineHeight: 21, color: colors.muted },
  hint: { fontSize: 16, lineHeight: 23, color: colors.muted, paddingVertical: 8 },
  message: { fontSize: 16, color: colors.alert },
  banner: { padding: 16, backgroundColor: colors.blush },
  section: { fontSize: 19, fontWeight: '800', color: colors.ink, paddingBottom: 4 },
  item: { ...card, flexDirection: 'row', alignItems: 'center', gap: 12 },
  recipe: { alignItems: 'flex-start' },
  line: { ...card, gap: 6 },
  itemTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  itemBottom: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemActions: { flexDirection: 'row', gap: 8, marginLeft: 'auto' },
  edit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: colors.pale,
  },
  remove: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: colors.blush,
  },
  recipeTitle: { fontSize: 17, fontWeight: '700', color: colors.ink },
  itemText: { flex: 1, gap: 3 },
  name: { fontSize: 16, color: colors.ink },
  detail: { fontSize: 14, color: colors.muted },
  owned: { fontSize: 14, fontWeight: '600', color: colors.green },
  missing: { fontSize: 14, color: colors.alert },
  views: {
    flexDirection: 'row',
    gap: 4,
    margin: 16,
    marginBottom: 0,
    padding: 4,
    borderRadius: 16,
    backgroundColor: colors.line,
  },
  view: { flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 12 },
  viewOn: { backgroundColor: colors.card },
  viewText: { fontSize: 15, fontWeight: '700', color: colors.muted },
  viewTextOn: { color: colors.forest },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filter: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  filterOn: { backgroundColor: colors.green, borderColor: colors.green },
  filterText: { fontSize: 14, fontWeight: '700', color: colors.forest },
  filterTextOn: { color: '#fff' },
  badge: {
    alignSelf: 'flex-start',
    marginTop: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    overflow: 'hidden',
    fontSize: 13,
    fontWeight: '600',
  },
  badgeReady: { backgroundColor: colors.pale, color: colors.forest },
  badgeMissing: { backgroundColor: colors.blush, color: colors.alert },
  link: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  linkText: { fontSize: 14, fontWeight: '700', color: colors.green },
  quantity: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 6 },
  step: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: colors.pale,
  },
  stepText: { fontSize: 22, fontWeight: '700', color: colors.forest },
  quantityInput: {
    width: 56,
    height: 44,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    fontSize: 16,
    color: colors.ink,
  },
});
