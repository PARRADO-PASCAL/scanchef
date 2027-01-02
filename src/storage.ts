import Storage from 'expo-sqlite/kv-store';

import { markChanged } from './sync';
import type { ParsedReceipt } from './parseReceipt';
import { withCourse } from './browse';
import { addRecent, stillRecent, type Recent } from './recent';
import type { Recipe } from './recipes';
import { stockOf, type Cooking } from './stock';

/** Everything is kept on the phone first; saving also queues a sync with Google Sheets (see sync.ts). */
const FAVOURITES = 'favourites';
const LAST_RECEIPT = 'last-receipt';
const AT_HOME = 'at-home';
const ONLINE = 'online-favourites';
const PURCHASES = 'purchases';
const COOKED = 'cooked';
const PANTRY = 'pantry';
const RECENT = 'online-recent';

/** The list being built. savedId only comes from earlier versions, which kept a saved list here. */
export type Reading = ParsedReceipt & { rows: string[]; savedId?: string };

/** A shopping list the user chose to keep: what was bought, and when. */
export type Purchase = ParsedReceipt & { id: string; date: string };

export function loadFavourites(): string[] {
  return JSON.parse(Storage.getItemSync(FAVOURITES) ?? '[]') as string[];
}

export function saveFavourites(ids: string[]) {
  Storage.setItemSync(FAVOURITES, JSON.stringify(ids));
  markChanged(FAVOURITES);
}

/** Ingredients the user already has besides the shopping. */
export function loadAtHome(): string[] {
  return JSON.parse(Storage.getItemSync(AT_HOME) ?? '[]') as string[];
}

export function saveAtHome(needs: string[]) {
  Storage.setItemSync(AT_HOME, JSON.stringify(needs));
  markChanged(AT_HOME);
}

/** Favourites found online are kept whole, to stay readable without a connection. */
export function loadOnlineFavourites(): Recipe[] {
  // Earlier versions gave other categories.
  return (JSON.parse(Storage.getItemSync(ONLINE) ?? '[]') as Recipe[]).map(withCourse);
}

export function saveOnlineFavourites(recipes: Recipe[]) {
  Storage.setItemSync(ONLINE, JSON.stringify(recipes));
  markChanged(ONLINE);
}

const readRecent = () => JSON.parse(Storage.getItemSync(RECENT) ?? '[]') as Recent[];

/** What online searches found lately. It stays on the phone: no sync. */
export function loadRecent(): Recipe[] {
  return stillRecent(readRecent(), Date.now()).map(({ recipe }) => withCourse(recipe));
}

export function keepRecent(found: Recipe[]) {
  Storage.setItemSync(RECENT, JSON.stringify(addRecent(readRecent(), found, Date.now())));
}

export function loadReceipt(): Reading | null {
  return JSON.parse(Storage.getItemSync(LAST_RECEIPT) ?? 'null') as Reading | null;
}

export function saveReceipt(reading: Reading) {
  Storage.setItemSync(LAST_RECEIPT, JSON.stringify(reading));
}

export function clearReceipt() {
  Storage.removeItemSync(LAST_RECEIPT);
}

export function loadPurchases(): Purchase[] {
  return JSON.parse(Storage.getItemSync(PURCHASES) ?? '[]') as Purchase[];
}

export function savePurchases(purchases: Purchase[]) {
  Storage.setItemSync(PURCHASES, JSON.stringify(purchases));
  markChanged(PURCHASES);
  refreshPantry();
}

export function loadCooked(): Cooking[] {
  return JSON.parse(Storage.getItemSync(COOKED) ?? '[]') as Cooking[];
}

export function saveCooked(cooked: Cooking[]) {
  Storage.setItemSync(COOKED, JSON.stringify(cooked));
  markChanged(COOKED);
  refreshPantry();
}

/**
 * Keeps a copy of what is in the cupboards, for the sheet. It is always computed again from
 * the lists and what was cooked, which stay the reference.
 */
export function refreshPantry() {
  const next = JSON.stringify(stockOf(loadPurchases(), loadCooked()));
  if (next === (Storage.getItemSync(PANTRY) ?? '[]')) return;
  Storage.setItemSync(PANTRY, next);
  markChanged(PANTRY);
}
