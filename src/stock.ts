import { ingredientOf } from './ingredients.ts';
import type { ReceiptItem, Size, Unit } from './parseReceipt.ts';

export type StockLine = {
  /** The ingredient, which recipes are matched on. */
  id: string;
  /** The product within the ingredient: pesto rosso and pesto verde are two. */
  product: string;
  name: string;
  /** Total content per unit, over the items whose content is known. */
  totals: Size[];
  /** How many articles have no known content. */
  unknown: number;
};

/** 'article' counts the articles whose content is unknown. */
export type StockUnit = Unit | 'article';
/** product is missing from what earlier versions recorded: it then applies to the ingredient as a whole. */
export type Used = { id: string; product?: string; unit: StockUnit; amount: number };
/** A recipe the user made, and what it took out of the stock. */
export type Cooking = { id: string; date: string; recipeId: string; times: number; used: Used[] };

type List = { items: ReceiptItem[]; date?: string };

/** The same product written with other capitals, accents or plurals gives the same key. */
export const productKey = (name: string) =>
  name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.replace(/(?<=..)[sx]$/, ''))
    .join(' ');

const round = (value: number) => Math.round(value * 1000) / 1000;

/**
 * Every product available: the saved lists added together, less what was cooked.
 * Both are replayed in date order, so a recipe never takes from shopping done after it.
 */
export function stockOf(lists: List[], cooked: Cooking[] = []): StockLine[] {
  type Found = { id: string; product: string; name: string; amounts: Map<StockUnit, number> };
  const found = new Map<string, Found>();
  const lineOf = (id: string, product: string, name: string) => {
    const key = `${id} ${product}`;
    const line = found.get(key) ?? { id, product, name, amounts: new Map<StockUnit, number>() };
    found.set(key, line);
    return line;
  };
  const change = (line: Found, unit: StockUnit, amount: number) =>
    line.amounts.set(unit, Math.max(0, round((line.amounts.get(unit) ?? 0) + amount)));

  const events = [
    ...lists.map((list) => ({ date: list.date ?? '', list, cooking: undefined })),
    ...cooked.map((cooking) => ({ date: cooking.date, list: undefined, cooking })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  for (const { list, cooking: meal } of events) {
    for (const { quantity, size, cooking, name } of list?.items ?? []) {
      const id = cooking ? ingredientOf(name) : null;
      if (id) change(lineOf(id, productKey(name), name), size?.unit ?? 'article', quantity * (size?.amount ?? 1));
    }
    for (const { id, product, unit, amount } of meal?.used ?? []) {
      const lines = [...found.values()].filter(
        (line) => line.id === id && (product === undefined || line.product === product)
      );
      // Without a product, take from one after the other until the amount is covered.
      let left = amount;
      for (const line of lines) {
        const taken = left > 0 ? Math.min(left, line.amounts.get(unit) ?? 0) : left;
        change(line, unit, -taken);
        left = round(left - taken);
        if (left === 0) break;
      }
    }
  }
  return [...found.values()]
    .map(({ id, product, name, amounts }) => ({
      id,
      product,
      name,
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
    return taken === 0 ? [] : [{ id: line.id, product: line.product, unit, amount: taken }];
  });
  if (used.length === 0) return null;
  return { id: String(now.getTime()), date: now.toISOString(), recipeId: CORRECTION, times: 1, used };
}
