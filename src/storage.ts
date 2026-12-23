import Storage from 'expo-sqlite/kv-store';

import type { ParsedReceipt } from './parseReceipt';

/** Everything stays on the phone. */
const FAVOURITES = 'favourites';
const LAST_RECEIPT = 'last-receipt';

export type Reading = ParsedReceipt & { rows: string[] };

export function loadFavourites(): string[] {
  return JSON.parse(Storage.getItemSync(FAVOURITES) ?? '[]') as string[];
}

export function saveFavourites(ids: string[]) {
  Storage.setItemSync(FAVOURITES, JSON.stringify(ids));
}

export function loadReceipt(): Reading | null {
  return JSON.parse(Storage.getItemSync(LAST_RECEIPT) ?? 'null') as Reading | null;
}

export function saveReceipt(reading: Reading) {
  Storage.setItemSync(LAST_RECEIPT, JSON.stringify(reading));
}
