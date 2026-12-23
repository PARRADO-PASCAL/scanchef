import { displayName, ingredientOf } from './ingredients.ts';
import type { ReceiptItem, Size, Unit } from './parseReceipt.ts';

export type StockLine = {
  id: string;
  name: string;
  /** Total content per unit, over the items whose content is known. */
  totals: Size[];
  /** How many articles have no known content. */
  unknown: number;
};

type List = { id?: string; items: ReceiptItem[] };

/**
 * Every ingredient available: all the saved lists, plus the current one. A current list that
 * was already saved replaces its saved version, so it is not counted twice.
 */
export function stockOf(purchases: (List & { id: string })[], current: (List & { savedId?: string }) | null): StockLine[] {
  const lists: List[] = current
    ? [...purchases.filter((purchase) => purchase.id !== current.savedId), current]
    : purchases;
  const found = new Map<string, { totals: Map<Unit, number>; unknown: number }>();
  for (const { quantity, size, cooking, name } of lists.flatMap((list) => list.items)) {
    const id = cooking ? ingredientOf(name) : null;
    if (!id) continue;
    const line = found.get(id) ?? { totals: new Map<Unit, number>(), unknown: 0 };
    if (size) line.totals.set(size.unit, (line.totals.get(size.unit) ?? 0) + quantity * size.amount);
    else line.unknown += quantity;
    found.set(id, line);
  }
  return [...found]
    .map(([id, { totals, unknown }]) => ({
      id,
      name: displayName(id),
      totals: [...totals].map(([unit, amount]) => ({ unit, amount: Math.round(amount * 1000) / 1000 })),
      unknown,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}
