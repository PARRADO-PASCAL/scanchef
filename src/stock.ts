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

/** 'article' counts the articles whose content is unknown. */
export type StockUnit = Unit | 'article';
export type Used = { id: string; unit: StockUnit; amount: number };
/** A recipe the user made, and what it took out of the stock. */
export type Cooking = { id: string; date: string; recipeId: string; times: number; used: Used[] };

type List = { items: ReceiptItem[]; date?: string };

/**
 * Every ingredient available: the saved lists added together, less what was cooked.
 * Both are replayed in date order, so a recipe never takes from shopping done after it.
 */
export function stockOf(lists: List[], cooked: Cooking[] = []): StockLine[] {
  const found = new Map<string, Map<StockUnit, number>>();
  const change = (id: string, unit: StockUnit, amount: number) => {
    const line = found.get(id) ?? new Map<StockUnit, number>();
    line.set(unit, Math.max(0, Math.round(((line.get(unit) ?? 0) + amount) * 1000) / 1000));
    found.set(id, line);
  };
  const events = [
    ...lists.map((list) => ({ date: list.date ?? '', list, cooking: undefined })),
    ...cooked.map((cooking) => ({ date: cooking.date, list: undefined, cooking })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  for (const { list, cooking: meal } of events) {
    for (const { quantity, size, cooking, name } of list?.items ?? []) {
      const id = cooking ? ingredientOf(name) : null;
      if (id) change(id, size?.unit ?? 'article', quantity * (size?.amount ?? 1));
    }
    for (const { id, unit, amount } of meal?.used ?? []) change(id, unit, -amount);
  }
  return [...found]
    .map(([id, amounts]) => ({
      id,
      name: displayName(id),
      totals: [...amounts].flatMap(([unit, amount]) => (unit !== 'article' && amount > 0 ? [{ unit, amount }] : [])),
      unknown: amounts.get('article') ?? 0,
    }))
    .filter(({ totals, unknown }) => totals.length > 0 || unknown > 0)
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

/** The recipe id of a hand correction, kept with the cooked recipes so that both are replayed together. */
export const CORRECTION = 'correction';

/** What brings a line to the quantities typed by hand, or null when nothing changes. */
export function correctionOf(
  line: StockLine,
  wanted: Partial<Record<StockUnit, number>>,
  now = new Date()
): Cooking | null {
  const held: { unit: StockUnit; amount: number }[] = [...line.totals];
  if (line.unknown > 0) held.push({ unit: 'article', amount: line.unknown });
  const used = held.flatMap(({ unit, amount }) => {
    const target = wanted[unit];
    const taken = target === undefined ? 0 : Math.round((amount - target) * 1000) / 1000;
    return taken === 0 ? [] : [{ id: line.id, unit, amount: taken }];
  });
  if (used.length === 0) return null;
  return { id: String(now.getTime()), date: now.toISOString(), recipeId: CORRECTION, times: 1, used };
}
