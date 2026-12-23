import Storage from 'expo-sqlite/kv-store';

import { withCorrection, type Correction } from './learn';
import type { ReceiptItem } from './parseReceipt';

/** What the user taught us about receipt labels. Kept on the phone. */
const key = (label: string) => `correction:${label}`;

export function lookup(label: string): Correction | null {
  const saved = Storage.getItemSync(key(label));
  return saved ? (JSON.parse(saved) as Correction) : null;
}

export function remember(item: ReceiptItem) {
  const correction: Correction = { name: item.name, cooking: item.cooking };
  // A weight measured at the till changes with every purchase.
  if (!item.weighed) correction.size = item.size;
  Storage.setItemSync(key(item.label), JSON.stringify(correction));
}

/** A product the user removes must not come back by itself on the next receipt. */
export function forget(label: string) {
  Storage.removeItemSync(key(label));
}

export function applyCorrections(items: ReceiptItem[]): ReceiptItem[] {
  return items.map((item) => withCorrection(item, lookup(item.label)));
}
