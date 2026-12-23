import Storage from 'expo-sqlite/kv-store';

import type { ReceiptItem, Size } from './parseReceipt';

/** What the user taught us about a receipt label. Kept on the phone. */
type Correction = { name: string; food: boolean; size?: Size | null };

const key = (label: string) => `correction:${label}`;

export function remember(item: ReceiptItem) {
  const correction: Correction = { name: item.name, food: item.food };
  // A weight measured at the till changes with every purchase.
  if (!item.weighed) correction.size = item.size;
  Storage.setItemSync(key(item.label), JSON.stringify(correction));
}

export function applyCorrections(items: ReceiptItem[]): ReceiptItem[] {
  return items.map((item) => {
    const saved = Storage.getItemSync(key(item.label));
    if (!saved) return item;
    const { name, food, size } = JSON.parse(saved) as Correction;
    return { ...item, name, food, size: item.weighed ? item.size : (size ?? item.size) };
  });
}
