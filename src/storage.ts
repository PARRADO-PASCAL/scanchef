import Storage from 'expo-sqlite/kv-store';

import type { ParsedReceipt } from './parseReceipt';

/** Everything stays on the phone. */
const FAVOURITES = 'favourites';
const LAST_RECEIPT = 'last-receipt';
const AT_HOME = 'at-home';

export type Reading = ParsedReceipt & { rows: string[] };

export function loadFavourites(): string[] {
  return JSON.parse(Storage.getItemSync(FAVOURITES) ?? '[]') as string[];
}

export function saveFavourites(ids: string[]) {
  Storage.setItemSync(FAVOURITES, JSON.stringify(ids));
}

/** Ingredients the user already has besides the shopping. */
export function loadAtHome(): string[] {
  return JSON.parse(Storage.getItemSync(AT_HOME) ?? '[]') as string[];
}

export function saveAtHome(needs: string[]) {
  Storage.setItemSync(AT_HOME, JSON.stringify(needs));
}

export function loadReceipt(): Reading | null {
  return JSON.parse(Storage.getItemSync(LAST_RECEIPT) ?? 'null') as Reading | null;
}

export function saveReceipt(reading: Reading) {
  Storage.setItemSync(LAST_RECEIPT, JSON.stringify(reading));
}
